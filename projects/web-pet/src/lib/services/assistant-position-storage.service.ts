import { inject, Injectable } from '@angular/core';
import { ASSISTANT_OPTIONS } from './assistant-options';

import { AssistantPersistentState, AssistantPosition } from '../models/assistant-config.model';

const DEFAULT_MARGIN = 24;
const WIDGET_SAFE_SIZE = 112;

@Injectable({ providedIn: 'root' })
export class AssistantPositionStorageService {
  private readonly options = inject(ASSISTANT_OPTIONS);
  readState(): AssistantPersistentState {
    const defaults = this.defaultState();

    if (!this.options.persistence || !this.isBrowser()) {
      return defaults;
    }

    try {
      const rawState = window.localStorage.getItem(this.options.storageKey);

      if (!rawState) {
        return defaults;
      }

      const parsed = JSON.parse(rawState) as Partial<AssistantPersistentState>;
      const position = {
        x: this.toFiniteNumber(parsed.x),
        y: this.toFiniteNumber(parsed.y)
      };

      return {
        ...defaults,
        ...this.restorePosition(position),
        collapsed: typeof parsed.collapsed === 'boolean' ? parsed.collapsed : defaults.collapsed,
        hidden: typeof parsed.hidden === 'boolean' ? parsed.hidden : defaults.hidden
      };
    } catch {
      return defaults;
    }
  }

  writeState(state: AssistantPersistentState): void {
    if (!this.options.persistence || !this.isBrowser()) {
      return;
    }

    const payload: AssistantPersistentState = {
      x: Math.round(state.x),
      y: Math.round(state.y),
      collapsed: state.collapsed,
      hidden: state.hidden
    };

    try {
      window.localStorage.setItem(this.options.storageKey, JSON.stringify(payload));
    } catch {
      return;
    }
  }

  defaultState(): AssistantPersistentState {
    return {
      ...this.defaultPosition(),
      collapsed: true,
      hidden: false
    };
  }

  defaultPosition(): AssistantPosition {
    if (this.options.initialPosition)
      return this.normalizeDroppedPosition(this.options.initialPosition);
    const bounds = this.positionBounds();
    return { x: bounds.x.max, y: bounds.y.max };
  }

  restorePosition(position: AssistantPosition): AssistantPosition {
    if (this.options.draggable === 'right-edge' && Number.isFinite(position.y))
      return this.normalizeDroppedPosition(position);
    return this.isPositionInsideViewport(position) ? position : this.defaultPosition();
  }

  normalizeDroppedPosition(position: AssistantPosition): AssistantPosition {
    const bounds = this.positionBounds();
    return {
      x:
        this.options.draggable === 'right-edge'
          ? bounds.x.max
          : this.clamp(position.x, bounds.x.min, bounds.x.max),
      y: this.clamp(position.y, bounds.y.min, bounds.y.max)
    };
  }

  private positionBounds() {
    const viewport = this.viewport();
    // Match the docked shell size and keep a small inset on both desktop and mobile.
    if (this.options.draggable === 'right-edge') {
      const size = Math.max(
        0,
        Math.min(viewport.width <= 560 ? 88 : 104, viewport.width - 24, viewport.height - 24)
      );
      const dockAxis = (length: number) => {
        const inset = Math.min(12, (length - size) / 2);
        return { min: inset, max: length - size - inset };
      };
      return { x: dockAxis(viewport.width), y: dockAxis(viewport.height) };
    }
    const axis = (length: number) => {
      const available = Math.max(0, length - WIDGET_SAFE_SIZE);
      const min = Math.min(DEFAULT_MARGIN, available / 2);
      return { min, max: Math.max(min, available - DEFAULT_MARGIN) };
    };
    return { x: axis(viewport.width), y: axis(viewport.height) };
  }

  isPositionInsideViewport(position: AssistantPosition): boolean {
    const viewport = this.viewport();

    return (
      Number.isFinite(position.x) &&
      Number.isFinite(position.y) &&
      position.x >= 0 &&
      position.y >= 0 &&
      position.x <= Math.max(0, viewport.width - WIDGET_SAFE_SIZE) &&
      position.y <= Math.max(0, viewport.height - WIDGET_SAFE_SIZE)
    );
  }

  private viewport(): { width: number; height: number } {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 720 };
    }

    return {
      width: window.visualViewport?.width ?? window.innerWidth,
      height: window.visualViewport?.height ?? window.innerHeight
    };
  }

  private isBrowser(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }

    try {
      return typeof window.localStorage !== 'undefined';
    } catch {
      return false;
    }
  }

  private toFiniteNumber(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : Number.NaN;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }
}
