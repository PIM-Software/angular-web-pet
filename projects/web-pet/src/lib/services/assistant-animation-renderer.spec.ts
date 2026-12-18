import { DomSanitizer } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DefaultAssistantAnimationAssetProvider,
  ASSISTANT_ANIMATION_RENDERER_FACTORY
} from '../index';

describe('ImageAssistantAnimationRenderer', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });
  it('resolves SVG and accessible text through the asset provider', () => {
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider()
    );
    renderer.render('idle');
    expect(host.querySelector('img')?.getAttribute('src')).toBe('assets/emotions/web-pet-idle.svg');
    expect(host.querySelector('img')?.getAttribute('alt')).toBe('Web Pet reposo');
    expect(host.querySelector('img')?.draggable).toBe(false);
    renderer.destroy();
  });

  it.each([
    'assets/demo/renderer-animated.gif',
    'assets/demo/renderer-static.webp',
    'assets/demo/host-thinking.svg'
  ])('renders provider source %s without branching on format', (src) => {
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider({ assets: { talking: src } })
    );
    renderer.render('talking');
    expect(host.querySelector('img')?.getAttribute('src')).toBe(src);
    expect(host.querySelector('img')?.getAttribute('alt')).toBe('Web Pet hablando');
    renderer.destroy();
  });

  it('updates the owned image instead of accumulating nodes', () => {
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider()
    );
    renderer.render('idle');
    const image = host.querySelector('img');
    renderer.render('thinking');
    expect(host.querySelectorAll('img')).toHaveLength(1);
    expect(host.querySelector('img')).toBe(image);
    expect(image?.getAttribute('src')).toBe('assets/emotions/web-pet-thinking.svg');
    renderer.destroy();
  });

  it('does not rewrite src for a repeated emotion and restart a native animation', () => {
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider({
        assets: { talking: 'assets/demo/renderer-animated.gif' }
      })
    );
    renderer.render('talking');
    const image = host.querySelector('img');
    expect(image).not.toBeNull();
    const observer = new MutationObserver(() => {});
    observer.observe(image!, { attributes: true, attributeFilter: ['src'] });
    renderer.render('talking');
    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
    renderer.destroy();
  });

  it('releases only its own node and source, and stays destroyed', () => {
    const host = document.createElement('span');
    const sentinel = document.createElement('i');
    host.appendChild(sentinel);
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider()
    );
    renderer.render('idle');
    const image = host.querySelector('img');
    expect(image).not.toBeNull();
    renderer.destroy();
    renderer.destroy();
    renderer.render('talking');
    expect(host.children).toHaveLength(1);
    expect(host.firstElementChild).toBe(sentinel);
    expect(image?.getAttribute('src')).toBeNull();
    expect(image?.parentElement).toBeNull();
  });

  it('preserves Angular URL sanitization after moving src out of the template', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider({ assets: { idle: 'javascript:alert(1)' } })
    );
    renderer.render('idle');
    expect(host.querySelector('img')?.getAttribute('src')).toBe('unsafe:javascript:alert(1)');
    renderer.destroy();
  });
});

describe('ImageAssistantAnimationRenderer safe fallback', () => {
  function create(
    sources: Partial<Record<import('../models/assistant-emotion.type').AssistantEmotion, string>>
  ) {
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(host, {
      getAsset(emotion) {
        const src = sources[emotion];
        return src === undefined ? undefined : { emotion, src };
      },
      getPreloadAssets() {
        return [];
      }
    });
    return { host, renderer };
  }
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it.each([undefined, '', '   '])('uses configured Idle when requested lookup is %s', (missing) => {
    const { host, renderer } = create({ idle: 'host/idle.webp', thinking: missing });
    renderer.render('thinking');
    expect(host.querySelector('img')?.getAttribute('src')).toBe('host/idle.webp');
    expect(host.querySelector('img')?.alt).toBe('Web Pet reposo');
    renderer.destroy();
  });

  it('hides pending/failed images and displays Idle only after its native load event', () => {
    const { host, renderer } = create({ idle: 'host/idle.png', thinking: 'host/missing.svg' });
    renderer.render('thinking');
    const image = host.querySelector('img')!;
    expect(image.style.display).toBe('none');
    expect(host.textContent).toBe('Web');
    image.dispatchEvent(new Event('error'));
    expect(image.getAttribute('src')).toBe('host/idle.png');
    expect(image.alt).toBe('Web Pet reposo');
    expect(image.style.display).toBe('none');
    image.dispatchEvent(new Event('load'));
    expect(image.style.display).toBe('block');
    expect(host.textContent).toBe('');
    renderer.destroy();
  });

  it('removes the failed img if the fallback lookup is missing', () => {
    const { host, renderer } = create({ thinking: 'bad.svg' });
    renderer.render('thinking');
    const image = host.querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    expect(host.querySelector('img')).toBeNull();
    expect(image.getAttribute('src')).toBeNull();
    expect(host.textContent).toBe('Web');
    renderer.destroy();
    expect(host.childElementCount).toBe(0);
  });

  it('removes the img after both requested and Idle loads fail without repeated attempts', () => {
    const { host, renderer } = create({ thinking: 'bad.svg', idle: 'bad-idle.png' });
    renderer.render('thinking');
    const image = host.querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    expect(image.getAttribute('src')).toBe('bad-idle.png');
    image.dispatchEvent(new Event('error'));
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toBe('Web');
    for (let n = 0; n < 10; n++) renderer.render('thinking');
    expect(host.querySelector('img')).toBeNull();
    expect(console.warn).toHaveBeenCalledTimes(2);
    renderer.destroy();
  });

  it('does not retry Idle if it aliases the same failed source', () => {
    const { host, renderer } = create({ thinking: 'shared.png', idle: 'shared.png' });
    renderer.render('thinking');
    const image = host.querySelector('img')!;
    const writes = vi.spyOn(image, 'setAttribute');
    image.dispatchEvent(new Event('error'));
    expect(host.querySelector('img')).toBeNull();
    expect(writes).not.toHaveBeenCalledWith('src', 'shared.png');
    expect(console.warn).toHaveBeenCalledTimes(1);
    renderer.destroy();
  });

  it('handles a directly requested Idle failure without looping', () => {
    const { host, renderer } = create({ idle: 'bad.png' });
    renderer.render('idle');
    const image = host.querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    expect(host.querySelector('img')).toBeNull();
    renderer.render('idle');
    expect(host.querySelector('img')).toBeNull();
    expect(console.warn).toHaveBeenCalledTimes(1);
    renderer.destroy();
  });

  it('does not rewrite a successful Idle fallback or warn again for a known failed source', () => {
    const { host, renderer } = create({ idle: 'good.png', thinking: 'bad.svg' });
    renderer.render('thinking');
    const image = host.querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    image.dispatchEvent(new Event('load'));
    const observer = new MutationObserver(() => {});
    observer.observe(image, { attributes: true, attributeFilter: ['src'] });
    for (let n = 0; n < 10; n++) renderer.render('thinking');
    expect(image.getAttribute('src')).toBe('good.png');
    expect(observer.takeRecords()).toHaveLength(0);
    expect(console.warn).toHaveBeenCalledTimes(1);
    observer.disconnect();
    renderer.destroy();
  });

  it('can recover from terminal fallback when another valid emotion is selected', () => {
    const { host, renderer } = create({ talking: 'good.gif' });
    renderer.render('thinking');
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toBe('Web');
    renderer.render('talking');
    const image = host.querySelector('img')!;
    expect(image.getAttribute('src')).toBe('good.gif');
    image.dispatchEvent(new Event('load'));
    expect(image.style.display).toBe('block');
    expect(host.textContent).toBe('');
    renderer.destroy();
  });

  it('ignores old source callbacks after switching emotions', () => {
    const { host, renderer } = create({
      thinking: 'first.svg',
      talking: 'second.gif',
      idle: 'idle.png'
    });
    renderer.render('thinking');
    const image = host.querySelector('img')!;
    const oldError = image.onerror as ((e: Event) => void) | null;
    const oldLoad = image.onload as ((e: Event) => void) | null;
    expect(oldError).toEqual(expect.any(Function));
    renderer.render('talking');
    oldError?.(new Event('error'));
    oldLoad?.(new Event('load'));
    expect(image.getAttribute('src')).toBe('second.gif');
    expect(image.style.display).toBe('none');
    image.dispatchEvent(new Event('load'));
    expect(image.style.display).toBe('block');
    expect(console.warn).not.toHaveBeenCalled();
    renderer.destroy();
  });

  it('clears handlers and ignores retained callbacks after destruction', () => {
    const { host, renderer } = create({ idle: 'idle.png' });
    const sentinel = document.createElement('i');
    host.appendChild(sentinel);
    renderer.render('idle');
    const image = host.querySelector('img')!;
    const oldError = image.onerror as ((e: Event) => void) | null;
    const oldLoad = image.onload as ((e: Event) => void) | null;
    expect(oldError).toEqual(expect.any(Function));
    renderer.destroy();
    oldError?.(new Event('error'));
    oldLoad?.(new Event('load'));
    renderer.render('thinking');
    renderer.destroy();
    expect(image.onerror).toBeNull();
    expect(image.onload).toBeNull();
    expect(image.getAttribute('src')).toBeNull();
    expect(host.children).toHaveLength(1);
    expect(host.firstElementChild).toBe(sentinel);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('limits development warnings to five per renderer even across missing emotions', () => {
    const { host, renderer } = create({});
    for (let n = 0; n < 10; n++)
      for (const emotion of [
        'idle',
        'hover',
        'thinking',
        'talking',
        'success',
        'error',
        'confused',
        'sleeping',
        'hidden'
      ] as const)
        renderer.render(emotion);
    expect(console.warn).toHaveBeenCalledTimes(5);
    expect(host.querySelector('img')).toBeNull();
    renderer.destroy();
  });
});

describe('ImageAssistantAnimationRenderer sanitized-source deduplication', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });
  it('does not repeat Angular unsafe-URL warnings while an invalid Idle remains suppressed', () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sanitize = vi.spyOn(TestBed.inject(DomSanitizer), 'sanitize');
    const host = document.createElement('span');
    const renderer = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY).create(
      host,
      new DefaultAssistantAnimationAssetProvider({ assets: { idle: 'javascript:alert(1)' } })
    );
    renderer.render('idle');
    host.querySelector('img')!.dispatchEvent(new Event('error'));
    for (let n = 0; n < 20; n++) renderer.render('idle');
    expect(sanitize).toHaveBeenCalledTimes(1);
    expect(warnings).toHaveBeenCalledTimes(2); // Angular's first sanitization warning and one renderer failure.
    expect(host.querySelector('img')).toBeNull();
    renderer.destroy();
  });
});
