import { ASSISTANT_DEFAULT_NAME } from '../models/assistant-config.model';
import { ASSISTANT_EMOTION_LABELS } from '../assistant-assets';
import { inject, InjectionToken, isDevMode, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { AssistantEmotion } from '../models/assistant-emotion.type';
import { AssistantAnimationAssetProvider } from './assistant-animation-asset.provider';

export interface AssistantAnimationRenderer {
  render(emotion: AssistantEmotion): void;
  destroy(): void;
}
export interface AssistantAnimationRendererFactory {
  create(
    host: HTMLElement,
    assets: AssistantAnimationAssetProvider,
    name?: string
  ): AssistantAnimationRenderer;
}
class ImageAssistantAnimationRenderer implements AssistantAnimationRenderer {
  private readonly image: HTMLImageElement;
  private readonly placeholder: HTMLSpanElement;
  private readonly failedSources = new Set<string>();
  private readonly sanitizedSources = new Map<string, string | null>();
  private readonly warnings = new Set<string>();
  private emotion: AssistantEmotion = 'idle';
  private keepSleepStill = false;
  private readonly media = this.host.ownerDocument.defaultView?.matchMedia?.(
    '(prefers-reduced-motion: reduce)'
  );
  private readonly onMotionChange = () => {
    this.transition?.cancel();
    // A preference change must not replay the transition into an ongoing sleep.
    if (this.emotion === 'sleeping') this.keepSleepStill = true;
    this.render(this.emotion);
  };
  private transition?: Animation;
  private revision = 0;
  private destroyed = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly assets: AssistantAnimationAssetProvider,
    private readonly sanitizer: DomSanitizer,
    private readonly name: string
  ) {
    this.media?.addEventListener('change', this.onMotionChange);
    this.image = host.ownerDocument.createElement('img');
    this.image.draggable = false;
    Object.assign(this.image.style, {
      width: '100%',
      height: '100%',
      display: 'none',
      objectFit: 'contain',
      pointerEvents: 'none',
      userSelect: 'none'
    });
    this.placeholder = host.ownerDocument.createElement('span');
    this.placeholder.textContent = Array.from(name.split(/\s/)[0]).slice(0, 3).join('');
    this.placeholder.setAttribute('aria-hidden', 'true');
    Object.assign(this.placeholder.style, {
      width: '100%',
      height: '100%',
      display: 'grid',
      placeItems: 'center',
      boxSizing: 'border-box',
      borderRadius: '50%',
      background: '#effaf8',
      color: '#0f766e',
      border: '1px solid rgba(15, 118, 110, 0.24)',
      fontWeight: '650'
    });
    host.appendChild(this.image);
  }

  render(emotion: AssistantEmotion): void {
    if (this.destroyed) return;
    if (emotion !== this.emotion) this.keepSleepStill = false;
    this.emotion = emotion;
    const src = this.sourceFor(emotion);
    if (src && !this.failedSources.has(src)) this.showSource(src, emotion);
    else this.showIdle();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.media?.removeEventListener('change', this.onMotionChange);
    this.removeImage();
    this.placeholder.remove();
    this.failedSources.clear();
    this.sanitizedSources.clear();
    this.warnings.clear();
  }

  private sourceFor(emotion: AssistantEmotion): string | null {
    const asset = this.assets.getAsset(emotion);
    const useStill = this.media?.matches || (emotion === 'sleeping' && this.keepSleepStill);
    const src = useStill ? (asset?.staticSrc ?? asset?.src) : asset?.src;
    if (!src?.trim()) {
      this.warnOnce(`missing:${emotion}`, `No image configured for ${emotion}.`);
      return null;
    }
    if (!this.sanitizedSources.has(src)) {
      this.sanitizedSources.set(src, this.sanitizer.sanitize(SecurityContext.URL, src));
    }
    return this.sanitizedSources.get(src) ?? null;
  }

  private showIdle(): void {
    const src = this.sourceFor('idle');
    if (src && !this.failedSources.has(src)) {
      this.showSource(src, 'idle');
    } else {
      this.removeImage();
      this.host.appendChild(this.placeholder);
    }
  }

  private showSource(src: string, emotion: AssistantEmotion): void {
    this.image.alt = `${this.name} ${ASSISTANT_EMOTION_LABELS[emotion]}`;
    if (this.image.getAttribute('src') === src) return;
    const revision = ++this.revision;
    this.transition?.cancel();
    // Keep the decoded pose visible while the browser fetches its replacement.
    const replacing = this.image.style.display === 'block';
    if (!replacing) {
      this.host.appendChild(this.placeholder);
      this.host.appendChild(this.image);
    }
    this.image.onload = () => {
      if (this.destroyed || revision !== this.revision) return;
      this.image.style.display = 'block';
      this.placeholder.remove();
      if (replacing && !this.media?.matches) {
        this.transition = this.image.animate?.(
          [
            { opacity: 0.65, transform: 'translateY(2%)' },
            { opacity: 1, transform: 'none' }
          ],
          { duration: 150, easing: 'ease-out' }
        );
      }
    };
    this.image.onerror = () => {
      if (this.destroyed || revision !== this.revision) return;
      this.image.style.display = 'none';
      this.failedSources.add(src);
      this.warnOnce(`error:${src}`, `Image failed for ${emotion}; using a safe fallback.`);
      this.showIdle();
    };
    this.image.setAttribute('src', src);
  }

  private removeImage(): void {
    ++this.revision;
    this.transition?.cancel();
    this.image.style.display = 'none';
    this.image.onload = null;
    this.image.onerror = null;
    this.image.removeAttribute('src');
    this.image.remove();
  }

  private warnOnce(key: string, message: string): void {
    if (!isDevMode() || this.warnings.has(key) || this.warnings.size >= 5) return;
    this.warnings.add(key);
    console.warn(`[Angular Web Pet] ${message}`);
  }
}
export const ASSISTANT_ANIMATION_RENDERER_FACTORY =
  new InjectionToken<AssistantAnimationRendererFactory>('Assistant animation renderer factory', {
    providedIn: 'root',
    factory: () => {
      const sanitizer = inject(DomSanitizer);
      return {
        create: (host, assets, name = ASSISTANT_DEFAULT_NAME) =>
          new ImageAssistantAnimationRenderer(host, assets, sanitizer, name)
      };
    }
  });
