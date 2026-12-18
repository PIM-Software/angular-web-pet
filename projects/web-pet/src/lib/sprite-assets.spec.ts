import { expect, it } from 'vitest';
import { spriteAssetConfig } from './sprite-assets';
import { DefaultAssistantAnimationAssetProvider } from './services/assistant-animation-asset.provider';

it('supports a nested host URL and preloads only Idle and Hover', () => {
  const provider = new DefaultAssistantAnimationAssetProvider(
    spriteAssetConfig('companion/sprites')
  );
  expect(provider.getAsset('thinking')).toMatchObject({
    src: 'companion/sprites/thinking.webp',
    staticSrc: 'companion/sprites/thinking-still.webp',
    preload: false
  });
  expect(provider.getPreloadAssets().map((asset) => asset.emotion)).toEqual(['idle', 'hover']);
});
