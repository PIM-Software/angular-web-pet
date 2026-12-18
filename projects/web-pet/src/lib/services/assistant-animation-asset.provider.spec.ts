import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  provideAssistantAssets,
  DefaultAssistantAnimationAssetProvider
} from '../index';

describe('AssistantAnimationAssetProvider', () => {
  it('relocates packaged defaults without rewriting custom host URLs', () => {
    const provider = new DefaultAssistantAnimationAssetProvider({
      assetBaseUrl: './companion',
      assets: { thinking: 'host/thinking.svg', hover: { preload: false } }
    });
    expect(provider.getAsset('idle')?.src).toBe('./companion/emotions/web-pet-idle.svg');
    expect(provider.getAsset('hover')?.src).toBe('./companion/emotions/web-pet-hover.svg');
    expect(provider.getAsset('thinking')?.src).toBe('host/thinking.svg');
  });
  beforeEach(() => TestBed.configureTestingModule({}));
  afterEach(() => TestBed.resetTestingModule());

  it.each([
    ['idle', 'assets/emotions/web-pet-idle.svg', true],
    ['hover', 'assets/emotions/web-pet-hover.svg', true],
    ['thinking', 'assets/emotions/web-pet-thinking.svg', false],
    ['talking', 'assets/emotions/web-pet-talking.svg', false],
    ['success', 'assets/emotions/web-pet-success.svg', false],
    ['error', 'assets/emotions/web-pet-error.svg', false],
    ['confused', 'assets/emotions/web-pet-confused.svg', false],
    ['sleeping', 'assets/emotions/web-pet-sleeping.svg', false],
    ['hidden', 'assets/emotions/web-pet-sleeping.svg', false]
  ] as const)('resolves complete default metadata for %s', (emotion, src, preload) => {
    expect(TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset(emotion)).toEqual({
      emotion,
      src,
      staticSrc: src.replace('.svg', '-still.svg'),
      preload
    });
  });

  it('keeps legacy string overrides and preserves unrelated defaults', () => {
    TestBed.configureTestingModule({
      providers: provideAssistantAssets({ assets: { thinking: 'host/thinking.svg' } })
    });
    const assets = TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
    expect(assets.getAsset('thinking')).toEqual({
      emotion: 'thinking',
      src: 'host/thinking.svg',
      preload: false
    });
    expect(assets.getAsset('confused')?.src).toBe('assets/emotions/web-pet-confused.svg');
  });

  it('allows metadata-only overrides without losing the default source', () => {
    TestBed.configureTestingModule({
      providers: provideAssistantAssets({ assets: { hover: { preload: false } } })
    });
    expect(TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('hover')).toEqual({
      emotion: 'hover',
      src: 'assets/emotions/web-pet-hover.svg',
      staticSrc: 'assets/emotions/web-pet-hover-still.svg',
      preload: false
    });
  });

  it('discovers configured preload candidates with resolved custom sources', () => {
    TestBed.configureTestingModule({
      providers: provideAssistantAssets({
        assets: {
          thinking: { src: 'host/thinking.svg', preload: false },
          success: { src: 'host/success.svg', preload: true }
        }
      })
    });
    const candidates = TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER).getPreloadAssets();
    expect(candidates.map((asset) => asset.emotion)).toEqual(['idle', 'hover', 'success']);
    expect(candidates.find((asset) => asset.emotion === 'success')?.src).toBe('host/success.svg');
  });

  it('preloads only idle and hover by default, leaving other emotions lazy', () => {
    expect(
      TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER)
        .getPreloadAssets()
        .map((asset) => asset.emotion)
    ).toEqual(['idle', 'hover']);
  });

  it('accepts frozen host input without mutating it', () => {
    const override = Object.freeze({ src: 'host/thinking.svg', preload: false });
    const config = Object.freeze({ assets: Object.freeze({ thinking: override }) });
    TestBed.configureTestingModule({ providers: provideAssistantAssets(config) });
    const assets = TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
    expect(assets.getAsset('thinking')).toEqual({
      emotion: 'thinking',
      src: 'host/thinking.svg',
      preload: false
    });
    expect(config.assets.thinking).toEqual({ src: 'host/thinking.svg', preload: false });
  });

  it('keeps a snapshot if the caller later changes its configuration object', () => {
    const config = { assets: { thinking: { src: 'host/first.svg', preload: false } } };
    TestBed.configureTestingModule({ providers: provideAssistantAssets(config) });
    const assets = TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
    assets.getAsset('thinking');
    config.assets.thinking.src = 'host/second.svg';
    config.assets.thinking.preload = true;
    expect(assets.getAsset('thinking')).toEqual({
      emotion: 'thinking',
      src: 'host/first.svg',
      preload: false
    });
    expect(assets.getPreloadAssets().some((asset) => asset.emotion === 'thinking')).toBe(false);
  });

  it('isolates sibling host configurations and the default parent pack', () => {
    const parent = TestBed.inject(Injector);
    const a = Injector.create({
      parent,
      providers: provideAssistantAssets({ assets: { idle: 'host/a.svg' } })
    });
    const b = Injector.create({
      parent,
      providers: provideAssistantAssets({ assets: { idle: 'host/b.svg' } })
    });
    try {
      expect(a.get(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('idle')?.src).toBe('host/a.svg');
      expect(b.get(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('idle')?.src).toBe('host/b.svg');
      expect(parent.get(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('idle')?.src).toBe(
        'assets/emotions/web-pet-idle.svg'
      );
    } finally {
      a.destroy();
      b.destroy();
    }
  });
});
