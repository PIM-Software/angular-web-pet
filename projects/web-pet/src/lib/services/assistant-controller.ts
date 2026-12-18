import { computed, inject, Injectable } from '@angular/core';
import { AssistantEmotion } from '../models/assistant-emotion.type';
import { AssistantPosition } from '../models/assistant-config.model';
import { AssistantStateService } from './assistant-state.service';

@Injectable({ providedIn: 'root' })
export class AssistantController {
  readonly #state = inject(AssistantStateService);
  readonly emotion = this.#state.emotion;
  readonly hidden = this.#state.hidden.asReadonly();
  readonly collapsed = this.#state.collapsed.asReadonly();
  readonly dragging = this.#state.dragging.asReadonly();
  readonly position = computed<Readonly<AssistantPosition>>(() =>
    Object.freeze({ ...this.#state.position() })
  );

  minimize(): void {
    this.#state.minimize();
  }
  restore(): void {
    this.#state.restore();
  }
  hide(): void {
    this.#state.hide();
  }
  show(): void {
    this.#state.show();
  }
  setEmotion(emotion: AssistantEmotion): void {
    this.#state.setEmotion(emotion);
  }
  resetEmotion(): void {
    this.#state.resetEmotion();
  }
  temporaryEmotion(emotion: AssistantEmotion, durationMs?: number): void {
    this.#state.temporaryEmotion(emotion, durationMs);
  }
  setPosition(position: Readonly<AssistantPosition>): void {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
    this.#state.setPosition(position);
  }
}
