import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { DomSanitizer } from '@angular/platform-browser';
import { ASSISTANT_ANIMATION_RENDERER_FACTORY } from './assistant-animation-renderer';
import { DefaultAssistantAnimationAssetProvider } from './assistant-animation-asset.provider';

afterEach(() => {
  TestBed.resetTestingModule();
  vi.unstubAllGlobals();
});

it('switches to a still on reduced motion and removes its preference listener on destroy', () => {
  const media = new EventTarget();
  Object.assign(media, { matches: false });
  vi.stubGlobal('matchMedia', () => media);
  const host = document.createElement('span');
  const assets = new DefaultAssistantAnimationAssetProvider({
    assets: { idle: { src: 'custom/idle.webp', staticSrc: 'custom/idle-still.webp' } }
  });
  const factory = TestBed.inject(ASSISTANT_ANIMATION_RENDERER_FACTORY);
  TestBed.inject(DomSanitizer);
  const renderer = factory.create(host, assets);
  renderer.render('idle');
  expect(host.querySelector('img')?.getAttribute('src')).toBe('custom/idle.webp');
  Object.assign(media, { matches: true });
  media.dispatchEvent(new Event('change'));
  expect(host.querySelector('img')?.getAttribute('src')).toBe('custom/idle-still.webp');
  renderer.destroy();
  media.dispatchEvent(new Event('change'));
  expect(host.childElementCount).toBe(0);
});
