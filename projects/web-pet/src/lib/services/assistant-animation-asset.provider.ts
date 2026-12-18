import { InjectionToken, Provider } from '@angular/core';
import { AssistantAssetConfig, AssistantEmotionAsset } from '../models/assistant-config.model';
import pack from '../assistant-asset-pack.json';
import { ASSISTANT_EMOTION_ASSETS, ASSISTANT_DEFAULT_PRELOAD_EMOTIONS } from '../assistant-assets';
import { AssistantEmotion } from '../models/assistant-emotion.type';

export interface AssistantAnimationAssetProvider {
  getAsset(emotion: AssistantEmotion): Readonly<AssistantEmotionAsset> | undefined;
  getPreloadAssets(): readonly Readonly<AssistantEmotionAsset>[];
}

export class DefaultAssistantAnimationAssetProvider implements AssistantAnimationAssetProvider {
  private readonly assets = new Map<AssistantEmotion, Readonly<AssistantEmotionAsset>>();

  constructor(config: AssistantAssetConfig = {}) {
    const base = config.assetBaseUrl ?? 'assets/';
    const prefix = base === '' || base.endsWith('/') ? base : base + '/';
    const resolve = (path: string) => prefix + path.replace(/^assets\//, '');
    for (const emotion of Object.keys(ASSISTANT_EMOTION_ASSETS) as AssistantEmotion[]) {
      const override = config.assets?.[emotion];
      const metadata = typeof override === 'string' ? { src: override } : override;
      this.assets.set(
        emotion,
        Object.freeze({
          emotion,
          src: metadata?.src ?? resolve(ASSISTANT_EMOTION_ASSETS[emotion]),
          staticSrc:
            metadata?.staticSrc ??
            (metadata?.src == null
              ? resolve(pack.emotions[emotion === 'hidden' ? 'sleeping' : emotion].staticSrc)
              : undefined),
          preload: metadata?.preload ?? ASSISTANT_DEFAULT_PRELOAD_EMOTIONS.includes(emotion)
        })
      );
    }
  }

  getAsset(emotion: AssistantEmotion): Readonly<AssistantEmotionAsset> | undefined {
    return this.assets.get(emotion);
  }

  getPreloadAssets(): readonly Readonly<AssistantEmotionAsset>[] {
    return Object.freeze(Array.from(this.assets.values()).filter((asset) => asset.preload));
  }
}

export const ASSISTANT_ANIMATION_ASSET_PROVIDER =
  new InjectionToken<AssistantAnimationAssetProvider>('Assistant animation assets', {
    providedIn: 'root',
    factory: () => new DefaultAssistantAnimationAssetProvider()
  });

export function provideAssistantAssets(config: AssistantAssetConfig): Provider[] {
  return [
    {
      provide: ASSISTANT_ANIMATION_ASSET_PROVIDER,
      useFactory: () => new DefaultAssistantAnimationAssetProvider(config)
    }
  ];
}
