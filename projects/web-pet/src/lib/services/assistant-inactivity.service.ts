import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject, Injectable, NgZone } from '@angular/core';
import {
  ASSISTANT_INACTIVITY_CONFIG,
  normalizeInactivityConfig
} from './assistant-inactivity.config';
import { ASSISTANT_OPTIONS } from './assistant-options';
import { AssistantStateService } from './assistant-state.service';

@Injectable()
export class AssistantInactivityService {
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly assistant = inject(AssistantStateService);
  private readonly wakeOn = inject(ASSISTANT_OPTIONS).wakeOn;
  private readonly config = normalizeInactivityConfig(inject(ASSISTANT_INACTIVITY_CONFIG));
  private idleResetVersion = this.assistant.idleResetVersion();
  private readonly events = ['pointerdown', 'pointermove', 'click', 'keydown', 'wheel'] as const;
  private readonly options = { capture: true, passive: true };
  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;
  private listening = false;
  private disposed = false;

  constructor() {
    effect(() => {
      const version = this.assistant.idleResetVersion();
      if (version !== this.idleResetVersion) {
        this.stop();
        this.idleResetVersion = version;
      }
      if (this.disposed || !this.config.enabled || this.assistant.hidden()) {
        this.stop();
        return;
      }
      this.zone.runOutsideAngular(() => {
        if (!this.listening) {
          for (const type of this.events)
            this.document.addEventListener(type, this.onActivity, this.options);
          this.listening = true;
        }
        if (this.canSleep()) this.armTimer();
        else this.clearTimer();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.disposed = true;
      this.stop();
    });
  }

  private readonly onActivity = (event: Event): void => {
    if (this.disposed || this.assistant.hidden() || !event.isTrusted || !this.isRelevant(event))
      return;
    if (
      this.wakeOn === 'page' &&
      this.assistant.emotion() === 'sleeping' &&
      !this.assistant.transient() &&
      !this.assistant.dragging()
    ) {
      this.zone.run(() => this.assistant.wake());
    }
    this.zone.runOutsideAngular(() => {
      this.clearTimer();
      if (this.canSleep()) this.armTimer();
    });
  };

  private isRelevant(event: Event): boolean {
    if (event.type === 'pointermove') {
      return (
        ('movementX' in event && typeof event.movementX === 'number' && event.movementX !== 0) ||
        ('movementY' in event && typeof event.movementY === 'number' && event.movementY !== 0)
      );
    }
    if (event.type === 'keydown') {
      return (
        'key' in event &&
        typeof event.key === 'string' &&
        !['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)
      );
    }
    return true;
  }

  private canSleep(): boolean {
    const emotion = this.assistant.emotion();
    const transient = this.assistant.transient();
    const dragging = this.assistant.dragging();
    return (
      !this.assistant.hidden() &&
      !transient &&
      !dragging &&
      (emotion === 'idle' || emotion === 'hover')
    );
  }

  private armTimer(): void {
    if (this.timer !== undefined) return;
    const generation = ++this.generation;
    const idleResetVersion = this.assistant.idleResetVersion();
    this.timer = setTimeout(() => {
      if (this.disposed || generation !== this.generation) return;
      this.timer = undefined;
      // Commands/hide can arrive before the observing effect gets its turn.
      this.zone.run(() => {
        if (idleResetVersion === this.assistant.idleResetVersion() && this.canSleep())
          this.assistant.setEmotion('sleeping');
      });
    }, this.config.timeoutMs);
  }

  private clearTimer(): void {
    this.generation++;
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }

  private stop(): void {
    this.clearTimer();
    if (this.listening) {
      for (const type of this.events)
        this.document.removeEventListener(type, this.onActivity, this.options);
      this.listening = false;
    }
  }
}
