import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AssistantStateService,
  FloatingAssistantComponent,
  provideAssistantAssets,
  provideAssistantInactivity
} from '../../index';

describe('Floating assistant host inactivity configuration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: [
        ...provideAssistantInactivity({ enabled: false }),
        ...provideAssistantAssets({
          assets: { idle: { preload: false }, hover: { preload: false } }
        })
      ]
    });
    TestBed.overrideComponent(FloatingAssistantComponent, {
      add: { providers: provideAssistantInactivity({ enabled: true, timeoutMs: 1000 }) }
    });
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('uses the component host config even when the root disables inactivity', () => {
    const f = TestBed.createComponent(FloatingAssistantComponent);
    f.detectChanges();
    vi.advanceTimersByTime(1000);
    f.detectChanges();
    expect(f.nativeElement.querySelector('img')?.getAttribute('alt')).toBe('Web Pet durmiendo');
  });
  it('cleans up on unmount and creates a fresh cycle on remount with the same root state', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const first = TestBed.createComponent(FloatingAssistantComponent);
    first.detectChanges();
    vi.advanceTimersByTime(900);
    first.destroy();
    TestBed.tick();
    vi.advanceTimersByTime(1);
    expect(remove.mock.calls.some(([type]) => type === 'pointerdown')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    const second = TestBed.createComponent(FloatingAssistantComponent);
    second.detectChanges();
    vi.advanceTimersByTime(999);
    second.detectChanges();
    expect(TestBed.inject(AssistantStateService).emotion()).toBe('idle');
    vi.advanceTimersByTime(1);
    second.detectChanges();
    expect(TestBed.inject(AssistantStateService).emotion()).toBe('sleeping');
  });
});
