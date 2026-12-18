import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, MockInstance, vi } from 'vitest';
import { AssistantEmotion } from '../models/assistant-emotion.type';
import {
  ASSISTANT_INACTIVITY_CONFIG,
  AssistantInactivityConfig,
  provideAssistantInactivity
} from './assistant-inactivity.config';
import { AssistantInactivityService } from './assistant-inactivity.service';
import { provideAssistant } from './provide-assistant';
import { AssistantStateService } from './assistant-state.service';

describe('Assistant inactivity lifecycle', () => {
  let assistant: AssistantStateService;
  let add: MockInstance<Document['addEventListener']>;
  let remove: MockInstance<Document['removeEventListener']>;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    add = vi.spyOn(document, 'addEventListener');
    remove = vi.spyOn(document, 'removeEventListener');
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });

  function mount(config?: AssistantInactivityConfig, direct = false) {
    TestBed.configureTestingModule({
      providers: [
        AssistantInactivityService,
        ...(config
          ? direct
            ? [{ provide: ASSISTANT_INACTIVITY_CONFIG, useValue: config }]
            : provideAssistantInactivity(config)
          : [])
      ]
    });
    assistant = TestBed.inject(AssistantStateService);
    TestBed.inject(AssistantInactivityService);
    TestBed.tick();
  }
  function advance(ms: number) {
    vi.advanceTimersByTime(ms);
    TestBed.tick();
  }
  function listener(type: string) {
    const callback = add.mock.calls.filter(([name]) => name === type).at(-1)?.[1];
    expect(typeof callback).toBe('function');
    return callback as EventListener;
  }
  function activity(type = 'pointerdown', extra: object = {}, trusted = true) {
    // DOM isTrusted cannot be forged. Feed the captured native boundary in unit tests;
    // browser acceptance separately uses real input and untrusted dispatchEvent.
    listener(type)({ type, isTrusted: trusted, ...extra } as Event);
    TestBed.tick();
  }

  it('adds no inactivity resources and never sleeps when disabled by default', () => {
    mount();
    advance(120000);
    expect(assistant.emotion()).toBe('idle');
    expect(add.mock.calls.filter(([name]) => name === 'pointerdown')).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('can explicitly disable an otherwise configured timeout', () => {
    mount({ enabled: false, timeoutMs: 10 });
    advance(100);
    expect(assistant.emotion()).toBe('idle');
    expect(add.mock.calls.filter(([name]) => name === 'click')).toHaveLength(0);
  });
  it('sleeps exactly at the host threshold', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
    advance(5000);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('keeps the assistant asleep through hover and activity elsewhere, then allows explicit wake', () => {
    TestBed.configureTestingModule({
      providers: [
        AssistantInactivityService,
        ...provideAssistant({
          wakeOn: 'assistant',
          inactivity: { enabled: true, timeoutMs: 1000 }
        })
      ]
    });
    assistant = TestBed.inject(AssistantStateService);
    TestBed.inject(AssistantInactivityService);
    TestBed.tick();
    advance(1000);
    expect(assistant.emotion()).toBe('sleeping');
    assistant.enterHover();
    activity('keydown', { key: 'a' });
    activity('pointermove', { movementX: 5 });
    activity('click');
    advance(3000);
    expect(assistant.emotion()).toBe('sleeping');
    assistant.wake();
    expect(assistant.emotion()).toBe('idle');
  });
  it('uses sixty seconds when enabled without a duration', () => {
    mount({ enabled: true });
    advance(59999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it.each([0, -1, NaN, Infinity, 1.5, 2147483648])(
    'normalizes invalid duration %s even with a direct token override',
    (timeoutMs) => {
      mount({ enabled: true, timeoutMs }, true);
      advance(59999);
      expect(assistant.emotion()).toBe('idle');
      advance(1);
      expect(assistant.emotion()).toBe('sleeping');
    }
  );
  it('snapshots host configuration instead of reading later mutations', () => {
    const config = { enabled: true, timeoutMs: 1000 };
    const providers = provideAssistantInactivity(config);
    config.enabled = false;
    config.timeoutMs = 10;
    TestBed.configureTestingModule({ providers: [AssistantInactivityService, ...providers] });
    assistant = TestBed.inject(AssistantStateService);
    TestBed.inject(AssistantInactivityService);
    TestBed.tick();
    advance(999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it.each([
    ['pointerdown', {}],
    ['pointermove', { movementX: 4, movementY: 0 }],
    ['click', {}],
    ['keydown', { key: 'a' }],
    ['wheel', {}]
  ])('resets the deadline and wakes on trusted %s', (type, extra) => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(900);
    activity(type, extra);
    advance(999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
    activity(type, extra);
    expect(assistant.emotion()).toBe('idle');
    advance(1000);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('ignores synthetic events, stationary pointer and modifier-only keys', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(900);
    activity('pointerdown', {}, false);
    activity('pointermove', { movementX: 0, movementY: 0 });
    for (const key of ['Shift', 'Control', 'Alt', 'Meta']) activity('keydown', { key });
    document.dispatchEvent(new Event('scroll'));
    document.dispatchEvent(new Event('focus'));
    advance(100);
    expect(assistant.emotion()).toBe('sleeping');
    activity('click', {}, false);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('does not postpone sleep for repeated programmatic idle/show/position updates', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(900);
    assistant.setEmotion('idle');
    assistant.show();
    assistant.setPosition({ x: 100, y: 100 });
    TestBed.tick();
    advance(100);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it.each<AssistantEmotion>(['thinking', 'talking', 'success', 'error', 'confused'])(
    'protects explicit %s and starts a full cycle when idle returns',
    (emotion) => {
      mount({ enabled: true, timeoutMs: 1000 });
      advance(900);
      assistant.setEmotion(emotion);
      TestBed.tick();
      advance(2000);
      activity();
      expect(assistant.emotion()).toBe(emotion);
      assistant.resetEmotion();
      TestBed.tick();
      advance(999);
      expect(assistant.emotion()).toBe('idle');
      advance(1);
      expect(assistant.emotion()).toBe('sleeping');
    }
  );
  it.each<AssistantEmotion>(['idle', 'hover', 'success', 'sleeping'])(
    'protects even temporary %s and rearms after the transient ends',
    (emotion) => {
      mount({ enabled: true, timeoutMs: 1000 });
      advance(900);
      assistant.temporaryEmotion(emotion, 2000);
      TestBed.tick();
      advance(1500);
      expect(assistant.emotion()).toBe(emotion);
      activity();
      expect(assistant.emotion()).toBe(emotion);
      advance(500);
      expect(assistant.emotion()).toBe('idle');
      advance(999);
      expect(assistant.emotion()).toBe('idle');
      advance(1);
      expect(assistant.emotion()).toBe('sleeping');
    }
  );
  it('allows a parked hover to sleep without resetting the existing deadline', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(900);
    assistant.enterHover();
    TestBed.tick();
    advance(100);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('protects dragging until release, then starts a full cycle', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(900);
    assistant.setDragging(true);
    TestBed.tick();
    advance(2000);
    activity();
    expect(assistant.emotion()).toBe('idle');
    assistant.setDragging(false);
    TestBed.tick();
    advance(999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('detaches on hide, ignores stale input and starts fresh on show', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    const oldInput = listener('pointerdown');
    advance(900);
    assistant.hide();
    TestBed.tick();
    oldInput({ type: 'pointerdown', isTrusted: true } as Event);
    advance(2000);
    expect(assistant.emotion()).toBe('hidden');
    expect(remove.mock.calls.some(([type, cb]) => type === 'pointerdown' && cb === oldInput)).toBe(
      true
    );
    expect(vi.getTimerCount()).toBe(0);
    assistant.show();
    TestBed.tick();
    advance(999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('checks visibility at the timer boundary before effects have run', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(999);
    assistant.hide();
    vi.advanceTimersByTime(1);
    assistant.show();
    TestBed.tick();
    expect(assistant.emotion()).toBe('idle');
    advance(1000);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it.each([
    [
      'hide/show',
      (s: AssistantStateService) => {
        s.hide();
        s.show();
      }
    ],
    [
      'strong/reset',
      (s: AssistantStateService) => {
        s.setEmotion('thinking');
        s.resetEmotion();
      }
    ],
    [
      'transient/reset',
      (s: AssistantStateService) => {
        s.temporaryEmotion('idle', 2000);
        s.resetEmotion();
      }
    ],
    [
      'drag/release',
      (s: AssistantStateService) => {
        s.setDragging(true);
        s.setDragging(false);
      }
    ]
  ] as const)(
    'starts a full cycle after same-turn %s without needing an intermediate effect',
    (_name, transition) => {
      mount({ enabled: true, timeoutMs: 1000 });
      advance(900);
      transition(assistant);
      TestBed.tick();
      advance(999);
      expect(assistant.emotion()).toBe('idle');
      advance(1);
      expect(assistant.emotion()).toBe('sleeping');
    }
  );
  it('rejects a pre-hide timeout even if hide/show finish before effects run', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(999);
    assistant.hide();
    assistant.show();
    vi.advanceTimersByTime(1);
    expect(assistant.emotion()).toBe('idle');
    TestBed.tick();
    advance(1000);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('protects a new command even before its effect can cancel the old timer', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    advance(999);
    assistant.setEmotion('thinking');
    vi.advanceTimersByTime(1);
    expect(assistant.emotion()).toBe('thinking');
    assistant.resetEmotion();
    TestBed.tick();
    advance(999);
    assistant.temporaryEmotion('idle', 2000);
    vi.advanceTimersByTime(1);
    expect(assistant.emotion()).toBe('idle');
  });
  it('invalidates an already queued callback when activity replaces its timer', () => {
    const timeouts = vi.spyOn(globalThis, 'setTimeout');
    mount({ enabled: true, timeoutMs: 1000 });
    const oldTimeout = timeouts.mock.calls.find(([, delay]) => delay === 1000)?.[0];
    expect(typeof oldTimeout).toBe('function');
    advance(900);
    activity();
    (oldTimeout as () => void)();
    expect(assistant.emotion()).toBe('idle');
    advance(999);
    expect(assistant.emotion()).toBe('idle');
    advance(1);
    expect(assistant.emotion()).toBe('sleeping');
  });
  it('releases all resources on scope destruction and rejects stale listeners', () => {
    mount({ enabled: true, timeoutMs: 1000 });
    const oldInput = listener('pointerdown');
    assistant.setEmotion('sleeping');
    TestBed.tick();
    TestBed.resetTestingModule();
    oldInput({ type: 'pointerdown', isTrusted: true } as Event);
    vi.advanceTimersByTime(2000);
    expect(assistant.emotion()).toBe('sleeping');
    expect(remove.mock.calls.some(([type, cb]) => type === 'pointerdown' && cb === oldInput)).toBe(
      true
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});
