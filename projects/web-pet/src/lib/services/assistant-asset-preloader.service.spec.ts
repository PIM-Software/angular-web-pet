import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DefaultAssistantAnimationAssetProvider } from './assistant-animation-asset.provider';
import { AssistantEmotionAsset } from '../models/assistant-config.model';
import { AssistantAssetPreloaderService } from './assistant-asset-preloader.service';

class ControlledImage {
  static instances: ControlledImage[] = [];
  decoding = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private source = '';
  get src(): string {
    return this.source;
  }
  set src(value: string) {
    this.source = value;
  }
  constructor() {
    ControlledImage.instances.push(this);
  }
  removeAttribute(name: string): void {
    if (name === 'src') this.src = '';
  }
}
const candidate = (src: string, preload = true): AssistantEmotionAsset => ({
  emotion: 'idle',
  src,
  preload
});

describe('AssistantAssetPreloaderService', () => {
  it('preloads the still instead of the animation with reduced motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const result = service.preload([
      { emotion: 'idle', src: 'animated.webp', staticSrc: 'still.webp' }
    ]);
    expect(ControlledImage.instances[0].src).toBe('still.webp');
    ControlledImage.instances[0].onload?.();
    expect(await result).toEqual([{ src: 'still.webp', status: 'loaded' }]);
  });

  let service: AssistantAssetPreloaderService;
  beforeEach(() => {
    vi.useFakeTimers();
    ControlledImage.instances = [];
    vi.stubGlobal('Image', ControlledImage);
    service = new AssistantAssetPreloaderService();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('requests only provider candidates and reports completed successes', async () => {
    const assets = new DefaultAssistantAnimationAssetProvider({
      assets: {
        idle: 'host/idle.svg',
        hover: { preload: false },
        success: { src: 'host/success.webp', preload: true }
      }
    });
    const batch = service.preload(assets.getPreloadAssets());
    expect(ControlledImage.instances.map((i) => i.src)).toEqual([
      'host/idle.svg',
      'host/success.webp'
    ]);
    let complete = false;
    void batch.then(() => (complete = true));
    ControlledImage.instances[0].onload?.();
    await Promise.resolve();
    expect(complete).toBe(false);
    ControlledImage.instances[1].onload?.();
    expect(await batch).toEqual([
      { src: 'host/idle.svg', status: 'loaded' },
      { src: 'host/success.webp', status: 'loaded' }
    ]);
  });

  it('deduplicates same-batch, in-flight and completed sources while allowing a new pack', async () => {
    const first = service.preload([candidate('a.png'), candidate('a.png')]);
    const second = service.preload([candidate('a.png'), candidate('b.webp')]);
    expect(ControlledImage.instances.map((i) => i.src)).toEqual(['a.png', 'b.webp']);
    ControlledImage.instances.forEach((i) => i.onload?.());
    expect(await first).toEqual([{ src: 'a.png', status: 'loaded' }]);
    expect(await second).toEqual([
      { src: 'a.png', status: 'loaded' },
      { src: 'b.webp', status: 'loaded' }
    ]);
    const next = service.preload([candidate('b.webp'), candidate('c.gif')]);
    expect(ControlledImage.instances.map((i) => i.src)).toEqual(['a.png', 'b.webp', 'c.gif']);
    ControlledImage.instances[2].onload?.();
    expect(await next).toEqual([
      { src: 'b.webp', status: 'loaded' },
      { src: 'c.gif', status: 'loaded' }
    ]);
  });

  it('reports one failure without rejecting or stopping the rest of a batch', async () => {
    const batch = service.preload([candidate('bad.png'), candidate('good.png')]);
    expect(ControlledImage.instances).toHaveLength(2);
    ControlledImage.instances[0].onerror?.();
    ControlledImage.instances[1].onload?.();
    expect(await batch).toEqual([
      { src: 'bad.png', status: 'failed', reason: 'error' },
      { src: 'good.png', status: 'loaded' }
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('allows a failed URL to retry on a later explicit call', async () => {
    const first = service.preload([candidate('retry.png')]);
    expect(ControlledImage.instances).toHaveLength(1);
    ControlledImage.instances[0].onerror?.();
    await first;
    const retry = service.preload([candidate('retry.png')]);
    expect(ControlledImage.instances).toHaveLength(2);
    ControlledImage.instances[1].onload?.();
    expect(await retry).toEqual([{ src: 'retry.png', status: 'loaded' }]);
  });

  it('settles a silent image at 15 seconds and releases handlers, timer and source', async () => {
    const batch = service.preload([candidate('silent.gif')]);
    expect(ControlledImage.instances).toHaveLength(1);
    const image = ControlledImage.instances[0];
    const lateLoad = image.onload;
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await batch).toEqual([{ src: 'silent.gif', status: 'failed', reason: 'timeout' }]);
    expect(image.onload).toBeNull();
    expect(image.onerror).toBeNull();
    expect(image.src).toBe('');
    expect(vi.getTimerCount()).toBe(0);
    const retry = service.preload([candidate('silent.gif')]);
    lateLoad?.();
    const overlapping = service.preload([candidate('silent.gif')]);
    expect(ControlledImage.instances).toHaveLength(2);
    ControlledImage.instances[1].onload?.();
    expect(await retry).toEqual([{ src: 'silent.gif', status: 'loaded' }]);
    expect(await overlapping).toEqual(await retry);
  });

  it.each(['onload', 'onerror'] as const)(
    'clears handlers and deadline after %s',
    async (event) => {
      const batch = service.preload([candidate('one.png')]);
      expect(ControlledImage.instances).toHaveLength(1);
      const image = ControlledImage.instances[0];
      image[event]?.();
      await batch;
      expect(image.onload).toBeNull();
      expect(image.onerror).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  it('returns skipped results without Image and can load when the API becomes available', async () => {
    vi.stubGlobal('Image', undefined);
    expect(await service.preload([candidate('a.png'), candidate('a.png')])).toEqual([
      { src: 'a.png', status: 'skipped', reason: 'image-unavailable' }
    ]);
    expect(vi.getTimerCount()).toBe(0);
    vi.stubGlobal('Image', ControlledImage);
    const next = service.preload([candidate('a.png')]);
    expect(ControlledImage.instances).toHaveLength(1);
    ControlledImage.instances[0].onload?.();
    expect(await next).toEqual([{ src: 'a.png', status: 'loaded' }]);
  });

  it('returns an empty batch without creating images when no candidates are enabled', async () => {
    expect(await service.preload([])).toEqual([]);
    expect(await service.preload([candidate('disabled.gif', false)])).toEqual([]);
    expect(ControlledImage.instances).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['load', 'error'] as const)(
    'handles a synchronous %s callback without stale cache or deadlines',
    async (event) => {
      let requests = 0;
      class ImmediateImage extends ControlledImage {
        override set src(_value: string) {
          requests++;
          if (event === 'load') this.onload?.();
          else this.onerror?.();
        }
        override get src(): string {
          return '';
        }
      }
      vi.stubGlobal('Image', ImmediateImage);
      const result = await service.preload([candidate('sync.png'), candidate('sync.png')]);
      expect(result).toEqual([
        event === 'load'
          ? { src: 'sync.png', status: 'loaded' }
          : { src: 'sync.png', status: 'failed', reason: 'error' }
      ]);
      await service.preload([candidate('sync.png')]);
      expect(requests).toBe(event === 'load' ? 1 : 2);
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  it.each(['constructor', 'src'] as const)(
    'reports Image %s exceptions without rejecting or leaving a timer',
    async (where) => {
      class ThrowingImage {
        constructor() {
          if (where === 'constructor') throw new Error('unavailable');
        }
        set src(_value: string) {
          throw new Error('blocked');
        }
      }
      vi.stubGlobal('Image', ThrowingImage);
      expect(await service.preload([candidate('blocked.png')])).toEqual([
        { src: 'blocked.png', status: 'failed', reason: 'error' }
      ]);
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  it('returns immutable snapshots so one caller cannot corrupt cached results', async () => {
    const batch = service.preload([candidate('a.png')]);
    expect(ControlledImage.instances).toHaveLength(1);
    ControlledImage.instances[0].onload?.();
    const result = await batch;
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result[0])).toBe(true);
  });
});
