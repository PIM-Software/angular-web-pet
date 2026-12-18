import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';

import { AssistantEmotion } from '../models/assistant-emotion.type';
import { AssistantPosition } from '../models/assistant-config.model';
import { ASSISTANT_OPTIONS } from './assistant-options';
import { AssistantPositionStorageService } from './assistant-position-storage.service';

type ChatEmotion = Extract<AssistantEmotion, 'thinking' | 'talking' | 'confused' | 'error'>;

@Injectable({ providedIn: 'root' })
export class AssistantStateService {
  private readonly storage = inject(AssistantPositionStorageService);
  private readonly savedState = this.storage.readState();
  private readonly wakeOn = inject(ASSISTANT_OPTIONS).wakeOn;
  private readonly chatEmotion = signal<ChatEmotion | undefined>(undefined);
  private readonly selectedEmotion = signal<AssistantEmotion>('idle');
  private readonly lastNonHoverEmotion = signal<AssistantEmotion>('idle');
  private temporaryEmotionTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly hasTransientEmotion = signal(false);
  private readonly idleReset = signal(0);

  readonly position = signal<AssistantPosition>({
    x: this.savedState.x,
    y: this.savedState.y
  });

  readonly collapsed = signal(this.savedState.collapsed);
  readonly hidden = signal(this.savedState.hidden);
  readonly dragging = signal(false);
  readonly transient = this.hasTransientEmotion.asReadonly();
  // Preserve interruptions even when a host enters/exits protection in one turn.
  readonly idleResetVersion = this.idleReset.asReadonly();
  readonly emotion = computed<AssistantEmotion>(() => {
    if (this.hidden()) return 'hidden';
    const selected = this.selectedEmotion();
    if (this.transient() || (selected !== 'idle' && selected !== 'hover')) return selected;
    return this.chatEmotion() ?? selected;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTemporaryEmotion());
    effect(() => {
      this.storage.writeState({
        ...this.position(),
        collapsed: this.collapsed(),
        hidden: this.hidden()
      });
    });
  }

  setEmotion(emotion: AssistantEmotion): void {
    this.clearTemporaryEmotion();

    if (emotion === 'hidden') {
      this.hide();
      return;
    }

    if (emotion === 'idle' || emotion === 'hover') this.setChatEmotion();
    else this.interruptIdle();
    this.selectedEmotion.set(emotion);

    if (emotion !== 'hover') {
      this.lastNonHoverEmotion.set(emotion);
    }
  }

  setChatEmotion(emotion?: ChatEmotion): void {
    if (emotion) this.interruptIdle();
    this.chatEmotion.set(emotion);
  }

  temporaryEmotion(emotion: AssistantEmotion, durationMs = 1800): void {
    this.clearTemporaryEmotion();

    if (emotion === 'hidden') {
      this.hide();
      return;
    }

    if (this.hidden()) {
      return;
    }

    this.interruptIdle();
    this.selectedEmotion.set(emotion);

    if (emotion !== 'hover') {
      this.lastNonHoverEmotion.set(emotion);
    }

    this.hasTransientEmotion.set(true);
    this.temporaryEmotionTimer = setTimeout(() => this.resetSelectedEmotion(), durationMs);
  }

  resetEmotion(): void {
    this.resetSelectedEmotion();
    this.setChatEmotion();
  }

  private resetSelectedEmotion(): void {
    this.clearTemporaryEmotion();
    this.selectedEmotion.set('idle');
    this.lastNonHoverEmotion.set('idle');
  }

  show(): void {
    if (this.hidden()) {
      this.interruptIdle();
      this.resetSelectedEmotion();
      this.hidden.set(false);
    }
  }

  hide(): void {
    if (!this.hidden()) this.interruptIdle();
    this.resetSelectedEmotion();
    this.hidden.set(true);
    this.collapsed.set(true);
  }

  toggleCollapsed(): void {
    if (this.hidden()) {
      this.show();
      return;
    }

    this.collapsed.update((collapsed) => !collapsed);
  }

  minimize(): void {
    this.collapsed.set(true);
  }

  restore(): void {
    this.show();
    this.collapsed.set(false);
  }

  enterHover(): void {
    if (this.hidden() || this.dragging()) {
      return;
    }

    const currentEmotion = this.selectedEmotion();

    if (
      (currentEmotion === 'idle' || (currentEmotion === 'sleeping' && this.wakeOn === 'page')) &&
      this.temporaryEmotionTimer === undefined
    ) {
      this.lastNonHoverEmotion.set('idle');
      this.selectedEmotion.set('hover');
    }
  }

  wake(): void {
    if (!this.hidden() && this.selectedEmotion() === 'sleeping') {
      this.resetSelectedEmotion();
    }
  }

  leaveHover(): void {
    if (this.hidden()) {
      return;
    }

    if (this.selectedEmotion() === 'hover') {
      this.selectedEmotion.set(this.lastNonHoverEmotion());
    }
  }

  setDragging(isDragging: boolean): void {
    if (isDragging && !this.dragging()) this.interruptIdle();
    this.dragging.set(isDragging);

    if (isDragging) {
      this.wake();
    }

    if (isDragging && this.selectedEmotion() === 'hover') {
      this.selectedEmotion.set(this.lastNonHoverEmotion());
    }
  }

  setPosition(position: AssistantPosition): void {
    this.position.set(this.storage.normalizeDroppedPosition(position));
  }

  ensurePositionInViewport(): void {
    const currentPosition = this.position();

    const next = this.storage.restorePosition(currentPosition);
    if (currentPosition.x !== next.x || currentPosition.y !== next.y) {
      this.position.set(next);
    }
  }

  private clearTemporaryEmotion(): void {
    this.hasTransientEmotion.set(false);
    if (this.temporaryEmotionTimer !== undefined) {
      clearTimeout(this.temporaryEmotionTimer);
      this.temporaryEmotionTimer = undefined;
    }
  }

  private interruptIdle(): void {
    this.idleReset.update((version) => version + 1);
  }
}
