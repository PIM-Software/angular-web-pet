import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssistantController } from './assistant-controller';
import { provideAssistant } from './provide-assistant';
import { AssistantStateService } from './assistant-state.service';
import { AssistantPositionStorageService } from './assistant-position-storage.service';

describe('Host configuration and readonly controller', () => {
  it.each([NaN, Infinity, -Infinity])(
    'preserves valid position when a public command contains %s',
    (invalid) => {
      TestBed.configureTestingModule({ providers: provideAssistant({ persistence: false }) });
      const c = TestBed.inject(AssistantController);
      c.setPosition({ x: 80, y: 120 });
      c.setPosition({ x: invalid, y: 200 });
      expect(c.position()).toEqual({ x: 80, y: 120 });
      c.setPosition({ x: 200, y: invalid });
      expect(c.position()).toEqual({ x: 80, y: 120 });
    }
  );
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('minimizes without showing hidden state and restores visible expanded controls', () => {
    TestBed.configureTestingModule({ providers: provideAssistant({ persistence: false }) });
    const c = TestBed.inject(AssistantController);
    c.setEmotion('thinking');
    expect(c.emotion()).toBe('thinking');
    c.restore();
    expect(c.collapsed()).toBe(false);
    c.minimize();
    expect(c.collapsed()).toBe(true);
    expect(c.emotion()).toBe('thinking');
    c.hide();
    c.minimize();
    expect(c.hidden()).toBe(true);
    c.restore();
    expect(c.hidden()).toBe(false);
    expect(c.collapsed()).toBe(false);
    expect(c.emotion()).toBe('idle');
  });
  it('supports transient/reset/show commands without writable signals or mutable position aliases', () => {
    TestBed.configureTestingModule({ providers: provideAssistant({ persistence: false }) });
    const c = TestBed.inject(AssistantController);
    c.temporaryEmotion('success', 200);
    expect(c.emotion()).toBe('success');
    vi.advanceTimersByTime(200);
    expect(c.emotion()).toBe('idle');
    c.setEmotion('talking');
    c.resetEmotion();
    expect(c.emotion()).toBe('idle');
    c.hide();
    c.show();
    expect(c.hidden()).toBe(false);
    const requested = { x: 100, y: 120 };
    c.setPosition(requested);
    requested.x = 900;
    expect(c.position()).toEqual({ x: 100, y: 120 });
    expect(Object.isFrozen(c.position())).toBe(true);
    expect('set' in c.hidden).toBe(false);
    expect('update' in c.position).toBe(false);
    expect(c.position()).not.toBe(TestBed.inject(AssistantStateService).position());
  });
  it('does not even access localStorage when persistence is disabled', () => {
    const access = vi.spyOn(window, 'localStorage', 'get');
    TestBed.configureTestingModule({
      providers: provideAssistant({ persistence: false, initialPosition: { x: 50, y: 80 } })
    });
    const c = TestBed.inject(AssistantController);
    const storage = TestBed.inject(AssistantPositionStorageService);
    expect(storage.readState()).toMatchObject({ x: 50, y: 80 });
    c.hide();
    c.setPosition({ x: 90, y: 100 });
    TestBed.tick();
    expect(access).not.toHaveBeenCalled();
    expect(storage.normalizeDroppedPosition({ x: -100, y: 9999 })).toEqual({ x: 24, y: 632 });
  });
  it('reads and writes only its custom key, preferring valid saved state over initial position', () => {
    localStorage.setItem(
      'host-alpha',
      JSON.stringify({ x: 100, y: 130, hidden: true, collapsed: true })
    );
    localStorage.setItem(
      'angular-web-pet:state',
      JSON.stringify({ x: 200, y: 210, hidden: false, collapsed: false })
    );
    TestBed.configureTestingModule({
      providers: provideAssistant({ storageKey: 'host-alpha', initialPosition: { x: 40, y: 40 } })
    });
    const c = TestBed.inject(AssistantController);
    expect(c.position()).toEqual({ x: 100, y: 130 });
    expect(c.hidden()).toBe(true);
    c.show();
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem('host-alpha')!).hidden).toBe(false);
    expect(JSON.parse(localStorage.getItem('angular-web-pet:state')!).hidden).toBe(false);
    expect(JSON.parse(localStorage.getItem('angular-web-pet:state')!).x).toBe(200);
  });
  it('keeps configured viewport geometry when storage is blocked or payload is invalid', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    TestBed.configureTestingModule({
      providers: provideAssistant({ initialPosition: { x: 99999, y: -100 } })
    });
    const storage = TestBed.inject(AssistantPositionStorageService);
    expect(storage.readState()).toEqual({ x: 888, y: 24, hidden: false, collapsed: true });
    expect(() => storage.writeState({ x: 10, y: 10, hidden: true, collapsed: true })).not.toThrow();
  });
  it('falls back to a snapped initial position for corrupt saved JSON and isolates another host injector', () => {
    const initial = { x: 70, y: 90 };
    const config = { initialPosition: initial, storageKey: 'host-beta' };
    const providers = provideAssistant(config);
    initial.x = 500;
    config.storageKey = 'changed';
    localStorage.setItem('host-beta', '{invalid');
    TestBed.configureTestingModule({ providers });
    const c = TestBed.inject(AssistantController);
    expect(c.position()).toEqual({ x: 70, y: 90 });
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem('host-beta')!).x).toBe(70);
    expect(localStorage.getItem('changed')).toBeNull();
  });
});
