import { CdkDrag } from '@angular/cdk/drag-drop';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ASSISTANT_ANIMATION_RENDERER_FACTORY,
  AssistantAnimationRenderer,
  AssistantAnimationRendererFactory
} from '../../services/assistant-animation-renderer';
import { ASSISTANT_ANIMATION_ASSET_PROVIDER, provideAssistantAssets } from '../../index';
import { AssistantStateService } from '../../services/assistant-state.service';
import { FloatingAssistantComponent } from './floating-assistant.component';

describe('FloatingAssistantComponent', () => {
  let fixture: ComponentFixture<FloatingAssistantComponent>;
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      // State/drag tests isolate widget-owned timers from shared background preload deadlines.
      providers: provideAssistantAssets({
        assets: { idle: { preload: false }, hover: { preload: false } }
      })
    });
    fixture = TestBed.createComponent(FloatingAssistantComponent);
    root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function click(selector: string): void {
    const button = document.querySelector<HTMLButtonElement>(selector);
    expect(button).not.toBeNull();
    button!.click();
    fixture.detectChanges();
  }

  it('preserves position across a transient viewport before the next frame', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setPosition({ x: 500, y: 400 });
    vi.stubGlobal('innerWidth', 4);
    vi.stubGlobal('innerHeight', 4);
    window.dispatchEvent(new Event('resize'));
    vi.stubGlobal('innerWidth', 1280);
    vi.stubGlobal('innerHeight', 720);
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(32);
    expect(assistant.position()).toEqual({ x: 500, y: 400 });
  });
  it('clamps to an actually small viewport on the next frame', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setPosition({ x: 500, y: 400 });
    vi.stubGlobal('innerWidth', 50);
    vi.stubGlobal('innerHeight', 50);
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(32);
    expect(assistant.position()).toEqual({ x: 0, y: 0 });
  });
  it('cancels queued viewport work when the widget is destroyed', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setPosition({ x: 500, y: 400 });
    vi.stubGlobal('innerWidth', 4);
    vi.stubGlobal('innerHeight', 4);
    window.dispatchEvent(new Event('resize'));
    fixture.destroy();
    vi.advanceTimersByTime(32);
    expect(assistant.position()).toEqual({ x: 500, y: 400 });
  });
  it('renders the idle mascot with meaningful alternative text', () => {
    const image = root.querySelector('img');
    expect(image?.getAttribute('src')).toBe('assets/emotions/web-pet-idle.svg');
    expect(image?.getAttribute('alt')).toBe('Web Pet reposo');
    expect(document.querySelector('.assistant-panel')).toBeNull();
  });

  it('opens and minimizes the conversation panel using real buttons', () => {
    click('.assistant-mascot');
    expect(document.querySelector('.assistant-panel')).not.toBeNull();
    expect(root.querySelector('.assistant-mascot')?.getAttribute('aria-expanded')).toBe('true');
    click('[aria-label="Minimizar Web Pet"]');
    expect(document.querySelector('.assistant-panel')).toBeNull();
  });

  it('replaces the hidden widget with an accessible restore button', () => {
    click('.assistant-mascot');
    click('.assistant-icon-button--hide');
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('.assistant-restore')?.getAttribute('aria-label')).toBe(
      'Mostrar Web Pet'
    );
    click('.assistant-restore');
    expect(root.querySelector('img')).not.toBeNull();
    expect(TestBed.inject(AssistantStateService).hidden()).toBe(false);
  });

  function dragEvents() {
    const source = fixture.debugElement.query(By.directive(CdkDrag)).injector.get(CdkDrag);
    return {
      start: { source, event: new MouseEvent('mousedown') },
      end: {
        source,
        distance: { x: 0, y: 0 },
        dropPoint: { x: 0, y: 0 },
        event: new MouseEvent('mouseup')
      }
    };
  }

  it('preserves thinking through real hover and click handlers', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setEmotion('thinking');
    fixture.detectChanges();
    root.querySelector('.assistant-mascot')!.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(root.querySelector('img')?.getAttribute('alt')).toBe('Web Pet pensando');
    click('.assistant-mascot');
    expect(assistant.emotion()).toBe('thinking');
  });

  it('wakes sleeping on mascot click without needing hover', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setEmotion('sleeping');
    click('.assistant-mascot');
    expect(assistant.emotion()).toBe('idle');
    expect(document.querySelector('.assistant-panel')).not.toBeNull();
  });

  it('opens the hidden widget when a host submits a query and focuses the composer', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.hide();
    fixture.detectChanges();
    expect(fixture.componentInstance.sendQuery('  ')).toBe(false);
    expect(assistant.hidden()).toBe(true);
    expect(fixture.componentInstance.sendQuery('Consulta del host')).toBe(true);
    expect(fixture.componentInstance.sendQuery('Duplicada')).toBe(false);
    fixture.detectChanges();
    expect(assistant.hidden()).toBe(false);
    expect(assistant.collapsed()).toBe(false);
    expect(document.querySelector('.assistant-chat__message--user')?.textContent).toContain(
      'Consulta del host'
    );
    expect(document.activeElement).toBe(document.querySelector('#pim-chat-message'));
  });

  it('wakes on a wheel interaction inside an open chat', () => {
    click('.assistant-mascot');
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setEmotion('sleeping');
    fixture.detectChanges();
    document
      .querySelector('.assistant-chat__log')!
      .dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    expect(assistant.emotion()).toBe('idle');
  });

  it('suppresses hover and trailing clicks while dragging and during the guard', () => {
    const { start, end } = dragEvents();
    fixture.componentInstance.onDragStarted(start);
    root.querySelector('.assistant-mascot')!.dispatchEvent(new MouseEvent('mouseenter'));
    click('.assistant-mascot');
    expect(document.querySelector('.assistant-panel')).toBeNull();
    expect(TestBed.inject(AssistantStateService).emotion()).toBe('idle');
    fixture.componentInstance.onDragEnded(end);
    vi.advanceTimersByTime(119);
    click('.assistant-mascot');
    expect(document.querySelector('.assistant-panel')).toBeNull();
    vi.advanceTimersByTime(1);
    click('.assistant-mascot');
    expect(document.querySelector('.assistant-panel')).not.toBeNull();
  });

  it('does not let an earlier drag release the click guard of a new drag', () => {
    const { start, end } = dragEvents();
    fixture.componentInstance.onDragStarted(start);
    fixture.componentInstance.onDragEnded(end);
    vi.advanceTimersByTime(60);
    fixture.componentInstance.onDragStarted(start);
    vi.advanceTimersByTime(60);
    click('.assistant-mascot');
    expect(document.querySelector('.assistant-panel')).toBeNull();
  });

  it('cancels widget-owned callbacks and transient emotion on destroy', () => {
    const assistant = TestBed.inject(AssistantStateService);
    const { start, end } = dragEvents();
    fixture.componentInstance.onDragStarted(start);
    fixture.componentInstance.onDragEnded(end);
    assistant.temporaryEmotion('success', 250);
    fixture.destroy();
    TestBed.tick();
    vi.advanceTimersByTime(1);
    expect(vi.getTimerCount()).toBe(0);
    assistant.setEmotion('thinking');
    vi.advanceTimersByTime(1000);
    expect(assistant.emotion()).toBe('thinking');
  });

  it.each([
    ['ArrowLeft', 180, 150],
    ['ArrowRight', 220, 150],
    ['ArrowUp', 200, 130],
    ['ArrowDown', 200, 170]
  ] as const)('moves with %s and persists without pointer drag', (key, x, y) => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setPosition({ x: 200, y: 150 });
    fixture.detectChanges();
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    root.querySelector('.assistant-mascot')!.dispatchEvent(event);
    fixture.detectChanges();
    TestBed.tick();
    expect(assistant.position()).toEqual({ x, y });
    expect(event.defaultPrevented).toBe(true);
    expect(JSON.parse(localStorage.getItem('angular-web-pet:state')!)).toMatchObject({ x, y });
    expect(assistant.collapsed()).toBe(true);
  });

  it('keeps the mascot reachable when keyboard movement reaches a boundary', () => {
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setPosition({ x: 24, y: 24 });
    root
      .querySelector('.assistant-mascot')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(assistant.position()).toEqual({ x: 24, y: 24 });
  });

  it('moves focus to restore on hide and back to the mascot on show', () => {
    click('.assistant-mascot');
    document.querySelector<HTMLButtonElement>('.assistant-icon-button--hide')!.focus();
    click('.assistant-icon-button--hide');
    fixture.detectChanges();
    TestBed.tick();
    expect(document.activeElement).toBe(root.querySelector('.assistant-restore'));
    click('.assistant-restore');
    fixture.detectChanges();
    TestBed.tick();
    expect(document.activeElement).toBe(root.querySelector('.assistant-mascot'));
  });

  it('minimizes from the panel with Escape and restores mascot focus', () => {
    click('.assistant-mascot');
    const minimize = document.querySelector<HTMLButtonElement>('[aria-label="Minimizar Web Pet"]')!;
    minimize.focus();
    minimize.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(document.querySelector('.assistant-panel')).toBeNull();
    expect(document.activeElement).toBe(root.querySelector('.assistant-mascot'));
  });

  it('removes the expanded panel when the owning widget is destroyed', () => {
    click('.assistant-mascot');
    fixture.destroy();
    expect(document.querySelector('.assistant-panel')).toBeNull();
  });

  it('keeps Escape dismissal synchronized when focus is still on the mascot', () => {
    click('.assistant-mascot');
    const mascot = root.querySelector<HTMLButtonElement>('.assistant-mascot')!;
    mascot.focus();
    mascot.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    );
    mascot.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    );
    fixture.detectChanges();
    expect(TestBed.inject(AssistantStateService).collapsed()).toBe(true);
    expect(document.querySelector('.assistant-panel')).toBeNull();
    expect(mascot.getAttribute('aria-expanded')).toBe('false');
    click('.assistant-mascot');
    expect(document.querySelector('.assistant-panel')).not.toBeNull();
  });
});

describe('FloatingAssistantComponent configured assets', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    vi.clearAllTimers();
    vi.useRealTimers();
  });
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  it('renders a host-configured emotion without changing widget internals', () => {
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistantAssets({
        assets: { thinking: { src: 'host/thinking.svg', preload: false } }
      })
    });
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('img')?.getAttribute('src')).toBe('assets/emotions/web-pet-idle.svg');
    root.querySelector<HTMLButtonElement>('.assistant-mascot')!.click();
    fixture.detectChanges();
    fixture.debugElement.injector.get(AssistantStateService).setEmotion('thinking');
    fixture.detectChanges();
    expect(root.querySelector('img')?.getAttribute('src')).toBe('host/thinking.svg');
    expect(root.querySelector('img')?.getAttribute('alt')).toBe('Web Pet pensando');
  });

  it('supports the original string configuration shape in the rendered widget', () => {
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistantAssets({ assets: { idle: 'host/idle.svg' } })
    });
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe('host/idle.svg');
  });

  it('keeps hidden semantic even if the host supplies hidden asset metadata', () => {
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistantAssets({ assets: { hidden: 'host/hidden.svg' } })
    });
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    TestBed.inject(AssistantStateService).hide();
    fixture.detectChanges();
    expect(TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('hidden')?.src).toBe(
      'host/hidden.svg'
    );
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.assistant-restore')).not.toBeNull();
  });

  it('can configure a component host independently from its parent injector', () => {
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistantAssets({ assets: { idle: 'host/parent.svg' } })
    });
    TestBed.overrideComponent(FloatingAssistantComponent, {
      add: { providers: provideAssistantAssets({ assets: { idle: 'host/child.svg' } }) }
    });
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe('host/child.svg');
    expect(TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('idle')?.src).toBe(
      'host/parent.svg'
    );
  });
});

describe('FloatingAssistantComponent renderer substitution', () => {
  let fixture: ComponentFixture<FloatingAssistantComponent>;
  const instances: { frames: number }[] = [];

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    instances.length = 0;
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: [
        {
          provide: ASSISTANT_ANIMATION_RENDERER_FACTORY,
          useValue: {
            create(host: HTMLElement): AssistantAnimationRenderer {
              const output = document.createElement('output');
              host.appendChild(output);
              const resource = { frames: 0 };
              instances.push(resource);
              const timer = setInterval(() => resource.frames++, 10);
              return {
                render(emotion) {
                  output.value = emotion;
                },
                destroy() {
                  clearInterval(timer);
                  output.remove();
                }
              };
            }
          } satisfies AssistantAnimationRendererFactory
        }
      ]
    });
    fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('changes emotion through the same controller with a non-image renderer', () => {
    expect(fixture.nativeElement.querySelector('output')?.textContent).toBe('idle');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    TestBed.inject(AssistantStateService).setEmotion('thinking');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('output')?.textContent).toBe('thinking');
  });

  it('releases a renderer resource on hide, creates a fresh instance on show and cleans up on destroy', () => {
    expect(instances).toHaveLength(1);
    vi.advanceTimersByTime(20);
    const first = instances[0];
    expect(first.frames).toBeGreaterThan(0);
    const assistant = TestBed.inject(AssistantStateService);
    assistant.hide();
    fixture.detectChanges();
    const stopped = first.frames;
    vi.advanceTimersByTime(30);
    expect(first.frames).toBe(stopped);
    expect(fixture.nativeElement.querySelector('output')).toBeNull();
    assistant.show();
    fixture.detectChanges();
    expect(instances).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('output')?.textContent).toBe('idle');
    const second = instances[1];
    vi.advanceTimersByTime(20);
    expect(second.frames).toBeGreaterThan(0);
    fixture.destroy();
    const stoppedSecond = second.frames;
    vi.advanceTimersByTime(30);
    expect(second.frames).toBe(stoppedSecond);
  });
});

describe('FloatingAssistantComponent configured preload', () => {
  class HostImage {
    static instances: HostImage[] = [];
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    src = '';
    constructor() {
      HostImage.instances.push(this);
    }
  }
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    HostImage.instances = [];
    vi.stubGlobal('Image', HostImage);
    TestBed.configureTestingModule({ imports: [FloatingAssistantComponent] });
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });
  it('uses component-local candidates instead of capturing the parent pack in the singleton', async () => {
    TestBed.configureTestingModule({
      providers: provideAssistantAssets({ assets: { idle: 'host/parent.png' } })
    });
    TestBed.overrideComponent(FloatingAssistantComponent, {
      add: {
        providers: provideAssistantAssets({
          assets: {
            idle: 'host/child.png',
            hover: { preload: false },
            success: { src: 'host/child.webp', preload: true }
          }
        })
      }
    });
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    expect(HostImage.instances.map((i) => i.src)).toEqual(['host/child.png', 'host/child.webp']);
    HostImage.instances.forEach((i) => i.onload?.());
    expect(await fixture.componentInstance.preloadResult).toEqual([
      { src: 'host/child.png', status: 'loaded' },
      { src: 'host/child.webp', status: 'loaded' }
    ]);
  });
  it('keeps emotion and hide/restore controls operable after a preload failure', async () => {
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    expect(HostImage.instances).toHaveLength(2);
    HostImage.instances[0].onerror?.();
    HostImage.instances[1].onload?.();
    expect(await fixture.componentInstance.preloadResult).toEqual([
      { src: 'assets/emotions/web-pet-idle.svg', status: 'failed', reason: 'error' },
      { src: 'assets/emotions/web-pet-hover.svg', status: 'loaded' }
    ]);
    fixture.nativeElement.querySelector('.assistant-mascot').click();
    fixture.detectChanges();
    fixture.debugElement.injector.get(AssistantStateService).setEmotion('thinking');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe(
      'assets/emotions/web-pet-thinking.svg'
    );
    document.querySelector<HTMLButtonElement>('.assistant-icon-button--hide')!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.assistant-restore')).not.toBeNull();
    fixture.nativeElement.querySelector('.assistant-restore').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe(
      'assets/emotions/web-pet-idle.svg'
    );
  });
});

describe('FloatingAssistantComponent safe image fallback', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistantAssets({
        assets: {
          idle: { src: 'host/idle.png', preload: false },
          hover: { preload: false },
          thinking: 'host/missing.svg'
        }
      })
    });
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });

  it.each([false, true])(
    'keeps state and controls usable when Idle also fails: %s',
    (idleFails) => {
      const fixture = TestBed.createComponent(FloatingAssistantComponent);
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const assistant = TestBed.inject(AssistantStateService);
      root.querySelector('img')!.dispatchEvent(new Event(idleFails ? 'error' : 'load'));
      root.querySelector<HTMLButtonElement>('.assistant-mascot')!.click();
      fixture.detectChanges();
      fixture.debugElement.injector.get(AssistantStateService).setEmotion('thinking');
      fixture.detectChanges();
      root.querySelector('img')!.dispatchEvent(new Event('error'));
      if (idleFails) {
        expect(root.querySelector('img')).toBeNull();
        expect(root.querySelector('.assistant-visual')?.textContent).toBe('Web');
      } else {
        const fallback = root.querySelector('img')!;
        expect(fallback.getAttribute('src')).toBe('host/idle.png');
        fallback.dispatchEvent(new Event('load'));
        expect(fallback.alt).toBe('Web Pet reposo');
        expect(fallback.style.display).toBe('block');
      }
      expect(assistant.emotion()).toBe('thinking');
      document.querySelector<HTMLButtonElement>('[aria-label="Minimizar Web Pet"]')!.click();
      fixture.detectChanges();
      const mascot = root.querySelector<HTMLButtonElement>('.assistant-mascot')!;
      expect(mascot.getAttribute('aria-label')).toBe('Abrir panel de Web Pet');
      expect(document.activeElement).toBe(mascot);
      const before = assistant.position().x;
      mascot.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
      );
      fixture.detectChanges();
      expect(assistant.position().x).toBe(before - 20);
      mascot.click();
      fixture.detectChanges();
      document.querySelector<HTMLButtonElement>('.assistant-icon-button--hide')!.click();
      fixture.detectChanges();
      const restore = root.querySelector<HTMLButtonElement>('.assistant-restore')!;
      expect(restore.getAttribute('aria-label')).toBe('Mostrar Web Pet');
      expect(document.activeElement).toBe(restore);
      restore.click();
      fixture.detectChanges();
      expect(assistant.emotion()).toBe('idle');
      root.querySelector('img')!.dispatchEvent(new Event(idleFails ? 'error' : 'load'));
      expect(root.querySelector('.assistant-mascot')).not.toBeNull();
      if (idleFails) expect(root.querySelector('img')).toBeNull();
      expect(document.activeElement).toBe(root.querySelector('.assistant-mascot'));
    }
  );
});
