import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AssistantEmotion } from '../models/assistant-emotion.type';
import { ASSISTANT_STORAGE_KEY } from '../models/assistant-config.model';
import { AssistantStateService } from './assistant-state.service';

describe('AssistantStateService', () => {
  let assistant: AssistantStateService;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    assistant = TestBed.inject(AssistantStateService);
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('starts idle, visible and collapsed', () => {
    expect(assistant.emotion()).toBe('idle');
    expect(assistant.hidden()).toBe(false);
    expect(assistant.collapsed()).toBe(true);
  });

  it.each<AssistantEmotion>([
    'idle',
    'thinking',
    'talking',
    'success',
    'error',
    'confused',
    'sleeping'
  ])('addresses %s through the typed API', (emotion) => {
    assistant.setEmotion(emotion);
    expect(assistant.emotion()).toBe(emotion);
  });

  it.each<AssistantEmotion>(['thinking', 'talking', 'confused', 'success', 'error'])(
    'keeps explicit %s above passive hover',
    (emotion) => {
      assistant.setEmotion(emotion);
      assistant.enterHover();
      expect(assistant.emotion()).toBe(emotion);
      assistant.leaveHover();
      expect(assistant.emotion()).toBe(emotion);
    }
  );

  it('keeps a temporary emotion through hover until its configured deadline', () => {
    assistant.temporaryEmotion('success', 250);
    assistant.enterHover();
    expect(assistant.emotion()).toBe('success');
    assistant.leaveHover();
    vi.advanceTimersByTime(249);
    expect(assistant.emotion()).toBe('success');
    vi.advanceTimersByTime(1);
    expect(assistant.emotion()).toBe('idle');
  });

  it('wakes sleeping on hover and stays awake after pointer exit', () => {
    assistant.setEmotion('sleeping');
    assistant.enterHover();
    expect(assistant.emotion()).toBe('hover');
    assistant.leaveHover();
    expect(assistant.emotion()).toBe('idle');
  });

  it('restores idle after hiding an explicit emotion', () => {
    assistant.setEmotion('thinking');
    assistant.hide();
    assistant.show();
    expect(assistant.emotion()).toBe('idle');
  });

  it('cancels the temporary timer on hide without a stale reset after restore', () => {
    assistant.temporaryEmotion('error', 250);
    assistant.hide();
    TestBed.tick();
    vi.advanceTimersByTime(1);
    expect(vi.getTimerCount()).toBe(0);
    assistant.show();
    assistant.setEmotion('talking');
    vi.advanceTimersByTime(1000);
    expect(assistant.emotion()).toBe('talking');
  });

  it('does not schedule visual resets while hidden', () => {
    assistant.hide();
    assistant.temporaryEmotion('success', 250);
    TestBed.tick();
    vi.advanceTimersByTime(1);
    expect(vi.getTimerCount()).toBe(0);
    assistant.show();
    expect(assistant.emotion()).toBe('idle');
  });

  it('preserves sleeping and explicit emotions when minimizing', () => {
    for (const emotion of ['sleeping', 'thinking'] as const) {
      assistant.toggleCollapsed();
      assistant.setEmotion(emotion);
      assistant.toggleCollapsed();
      expect(assistant.collapsed()).toBe(true);
      expect(assistant.emotion()).toBe(emotion);
    }
  });

  it('keeps show idempotent when the widget is already visible', () => {
    assistant.setEmotion('thinking');
    assistant.show();
    expect(assistant.emotion()).toBe('thinking');
  });

  it('cancels a pending reset when its Angular service scope is destroyed', () => {
    assistant.temporaryEmotion('success', 250);
    TestBed.resetTestingModule();
    vi.advanceTimersByTime(1);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(assistant.emotion()).toBe('success');
  });

  it('suppresses hover during dragging', () => {
    assistant.setDragging(true);
    assistant.enterHover();
    expect(assistant.emotion()).toBe('idle');
  });

  it('clears hover when dragging begins', () => {
    assistant.enterHover();
    assistant.setDragging(true);
    expect(assistant.emotion()).toBe('idle');
    expect(assistant.dragging()).toBe(true);
  });

  it('returns a temporary emotion to idle after its duration', () => {
    assistant.temporaryEmotion('success', 250);
    vi.advanceTimersByTime(249);
    expect(assistant.emotion()).toBe('success');
    vi.advanceTimersByTime(1);
    expect(assistant.emotion()).toBe('idle');
  });

  it('cancels a temporary reset when a new explicit command arrives', () => {
    assistant.temporaryEmotion('error', 250);
    assistant.setEmotion('thinking');
    vi.advanceTimersByTime(1000);
    expect(assistant.emotion()).toBe('thinking');
  });

  it('hides, collapses and restores the idle widget', () => {
    assistant.toggleCollapsed();
    assistant.setEmotion('hidden');
    expect(assistant.emotion()).toBe('hidden');
    expect(assistant.collapsed()).toBe(true);
    assistant.show();
    expect(assistant.hidden()).toBe(false);
    expect(assistant.emotion()).toBe('idle');
  });

  it('ignores hover while hidden', () => {
    assistant.hide();
    assistant.enterHover();
    assistant.leaveHover();
    expect(assistant.emotion()).toBe('hidden');
  });

  it('persists position and visibility changes', () => {
    assistant.setPosition({ x: 200, y: 150 });
    assistant.hide();
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(ASSISTANT_STORAGE_KEY)!)).toEqual({
      x: 200,
      y: 150,
      collapsed: true,
      hidden: true
    });
  });
});
