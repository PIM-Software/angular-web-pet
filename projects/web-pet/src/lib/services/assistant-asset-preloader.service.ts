import { Injectable } from '@angular/core';
import { AssistantEmotionAsset } from '../models/assistant-config.model';

export type AssistantAssetPreloadResult =
  | { readonly src: string; readonly status: 'loaded' }
  | { readonly src: string; readonly status: 'failed'; readonly reason: 'error' | 'timeout' }
  | { readonly src: string; readonly status: 'skipped'; readonly reason: 'image-unavailable' };

@Injectable({ providedIn: 'root' })
export class AssistantAssetPreloaderService {
  private readonly requests = new Map<string, Promise<AssistantAssetPreloadResult>>();

  async preload(
    assets: readonly Readonly<AssistantEmotionAsset>[] = []
  ): Promise<readonly AssistantAssetPreloadResult[]> {
    const sources = new Set(
      assets
        .filter((asset) => asset.preload !== false)
        .map((asset) =>
          typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
            ? (asset.staticSrc ?? asset.src)
            : asset.src
        )
    );
    return Object.freeze(await Promise.all(Array.from(sources, (src) => this.load(src))));
  }

  private load(src: string): Promise<AssistantAssetPreloadResult> {
    const cached = this.requests.get(src);
    if (cached) return cached;
    if (typeof Image === 'undefined') {
      return Promise.resolve(
        Object.freeze({ src, status: 'skipped', reason: 'image-unavailable' })
      );
    }

    let resolve!: (result: AssistantAssetPreloadResult) => void;
    const pending = new Promise<AssistantAssetPreloadResult>((done) => {
      resolve = done;
    });
    // Register before assigning src: cached images/test doubles may settle synchronously.
    this.requests.set(src, pending);
    let image: HTMLImageElement | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const finish = (result: AssistantAssetPreloadResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (image) {
        image.onload = null;
        image.onerror = null;
        if (result.status === 'failed' && result.reason === 'timeout') image.removeAttribute('src');
      }
      if (result.status !== 'loaded') this.requests.delete(src);
      resolve(Object.freeze(result));
    };

    try {
      image = new Image();
      image.decoding = 'async';
      image.onload = () => finish({ src, status: 'loaded' });
      image.onerror = () => finish({ src, status: 'failed', reason: 'error' });
      timer = setTimeout(() => finish({ src, status: 'failed', reason: 'timeout' }), 15_000);
      image.src = src;
    } catch {
      finish({ src, status: 'failed', reason: 'error' });
    }
    return pending;
  }
}
