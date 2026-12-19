import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppComponent } from '../app.component';
import {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  ASSISTANT_ANIMATION_RENDERER_FACTORY,
  AssistantController,
  AssistantAssetPreloaderService,
  AssistantAnimationRendererFactory,
  FloatingAssistantComponent
} from '@pim-software/web-pet';
import { AssistantAcceptanceExampleComponent } from './assistant-acceptance-example.component';
import {
  ASSISTANT_EXAMPLE_CASE,
  AssistantExampleCase,
  readExampleCase
} from './assistant-example-cases';

class ControlledImage {
  static instances: ControlledImage[] = [];
  src = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    ControlledImage.instances.push(this);
  }
  removeAttribute() {
    this.src = '';
  }
}
describe('Assistant public API in the demo host', () => {
  const initialUrl = location.href;
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.stubGlobal('Image', ControlledImage);
    ControlledImage.instances = [];
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    history.replaceState(null, '', initialUrl);
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.clearAllTimers();
    vi.useRealTimers();
    localStorage.clear();
  });
  function mount(mode: AssistantExampleCase) {
    TestBed.configureTestingModule({
      imports: [AssistantAcceptanceExampleComponent],
      providers: [{ provide: ASSISTANT_EXAMPLE_CASE, useValue: mode }]
    });
    const f = TestBed.createComponent(AssistantAcceptanceExampleComponent);
    f.detectChanges();
    return f;
  }
  function click(root: HTMLElement, label: string) {
    const b = Array.from(root.querySelectorAll('button')).find(
      (n) => n.textContent?.trim() === label
    );
    expect(b).toBeDefined();
    b!.click();
  }
  function chooseEmotion(root: HTMLElement, value: string) {
    const select = root.querySelector('select')!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
  }
  function image(root: HTMLElement) {
    const i = root.querySelector('img');
    expect(i).not.toBeNull();
    return i!;
  }
  it('configures the real child and preload through the public entry point without mutating parent defaults', async () => {
    const f = mount('custom'),
      root: HTMLElement = f.nativeElement;
    const local = f.debugElement.injector.get(ASSISTANT_ANIMATION_ASSET_PROVIDER);
    expect(local.getAsset('thinking')?.src).toBe('assets/demo/host-thinking.svg');
    expect(TestBed.inject(ASSISTANT_ANIMATION_ASSET_PROVIDER).getAsset('thinking')?.src).toBe(
      'assets/emotions/web-pet-thinking.svg'
    );
    expect(root.querySelectorAll('pim-floating-assistant')).toHaveLength(1);
    expect(ControlledImage.instances.map((i) => i.src)).toEqual([
      'assets/emotions/web-pet-idle.svg',
      'assets/demo/host-thinking.svg'
    ]);
    ControlledImage.instances.forEach((i) => i.onload?.());
    await (
      f.debugElement.query(By.directive(FloatingAssistantComponent))
        .componentInstance as FloatingAssistantComponent
    ).preloadResult;
    f.detectChanges();
    expect(root.querySelector('[data-testid="preload-summary"]')?.textContent).toContain(
      '2 cargadas'
    );
    expect(local.getAsset('confused')?.src).toBe('assets/emotions/web-pet-confused.svg');
  });
  it('drives custom, transient and reset emotions using the host emotion selector', () => {
    const f = mount('custom'),
      root: HTMLElement = f.nativeElement;
    chooseEmotion(root, 'thinking');
    f.detectChanges();
    expect(image(root).getAttribute('src')).toBe('assets/demo/host-thinking.svg');
    expect(TestBed.inject(AssistantController).emotion()).toBe('thinking');
    chooseEmotion(root, 'success');
    f.detectChanges();
    expect(TestBed.inject(AssistantController).emotion()).toBe('success');
    vi.advanceTimersByTime(1800);
    f.detectChanges();
    expect(TestBed.inject(AssistantController).emotion()).toBe('idle');
    chooseEmotion(root, 'thinking');
    f.detectChanges();
    chooseEmotion(root, 'idle');
    f.detectChanges();
    expect(image(root).getAttribute('src')).toBe('assets/emotions/web-pet-idle.svg');
  });
  it.each(['lookup', 'missing'] as const)(
    'recovers %s through configured Idle while preserving requested state',
    async (mode) => {
      const f = mount(mode),
        root: HTMLElement = f.nativeElement;
      ControlledImage.instances.forEach((i) =>
        i.src.includes('missing') ? i.onerror?.() : i.onload?.()
      );
      await (
        f.debugElement.query(By.directive(FloatingAssistantComponent))
          .componentInstance as FloatingAssistantComponent
      ).preloadResult;
      chooseEmotion(root, 'thinking');
      f.detectChanges();
      if (mode === 'missing') image(root).dispatchEvent(new Event('error'));
      expect(image(root).getAttribute('src')).toBe('assets/emotions/web-pet-idle.svg');
      expect(image(root).alt).toBe('Web Pet reposo');
      expect(TestBed.inject(AssistantController).emotion()).toBe('thinking');
      f.detectChanges();
      if (mode === 'missing')
        expect(root.querySelector('[data-testid="preload-summary"]')?.textContent).toContain(
          '1 fallida'
        );
    }
  );
  it('keeps host controls reachable through terminal image failure, hiding and restoration', () => {
    const f = mount('terminal'),
      root: HTMLElement = f.nativeElement;
    image(root).dispatchEvent(new Event('error'));
    expect(root.querySelector('img')).toBeNull();
    chooseEmotion(root, 'thinking');
    f.detectChanges();
    image(root).dispatchEvent(new Event('error'));
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('.assistant-visual')?.textContent).toBe('Web');
    click(root, 'Ocultar asistente');
    f.detectChanges();
    expect(root.querySelector('.assistant-restore')).not.toBeNull();
    click(root, 'Mostrar asistente');
    f.detectChanges();
    expect(TestBed.inject(AssistantController).emotion()).toBe('idle');
    image(root).dispatchEvent(new Event('error'));
    expect(root.querySelector('img')).toBeNull();
    chooseEmotion(root, 'success');
    f.detectChanges();
    expect(image(root).getAttribute('src')).toBe('assets/emotions/web-pet-success.svg');
  });
  it('substitutes the renderer through the public token without changing host commands', () => {
    const factory: AssistantAnimationRendererFactory = {
      create(host) {
        const node = document.createElement('output');
        host.append(node);
        return {
          render(e) {
            node.textContent = e;
          },
          destroy() {
            node.remove();
          }
        };
      }
    };
    TestBed.configureTestingModule({
      providers: [{ provide: ASSISTANT_ANIMATION_RENDERER_FACTORY, useValue: factory }]
    });
    const f = mount('custom'),
      root: HTMLElement = f.nativeElement;
    chooseEmotion(root, 'thinking');
    f.detectChanges();
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('.assistant-visual output')?.textContent).toBe('thinking');
    click(root, 'Ocultar asistente');
    f.detectChanges();
    expect(root.querySelector('.assistant-visual output')).toBeNull();
  });
  it('completes without browser Image and reports skipped preload candidates', async () => {
    vi.stubGlobal('Image', undefined);
    const f = mount('custom');
    await (
      f.debugElement.query(By.directive(FloatingAssistantComponent))
        .componentInstance as FloatingAssistantComponent
    ).preloadResult;
    f.detectChanges();
    expect(f.nativeElement.querySelector('[data-testid="preload-summary"]')?.textContent).toContain(
      '2 omitidas'
    );
  });
  it('mounts exactly one widget in the acceptance app', () => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [{ provide: ASSISTANT_EXAMPLE_CASE, useValue: 'custom' }]
    });
    const f = TestBed.createComponent(AppComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('pim-assistant-acceptance-example')).toHaveLength(1);
    expect(f.nativeElement.querySelectorAll('pim-floating-assistant')).toHaveLength(1);
  });
  it('accepts only whitelisted example names from the query string', () => {
    for (const key of ['custom', 'lookup', 'missing', 'terminal', 'inactivity'])
      expect(readExampleCase('?example=' + key)).toBe(key);
    for (const query of ['', '?example=invalid', '?example=https://example.com/image.gif'])
      expect(readExampleCase(query)).toBeNull();
  });
  it('enables a five-second inactivity example while custom stays opt-out', () => {
    TestBed.configureTestingModule({
      imports: [AssistantAcceptanceExampleComponent],
      providers: [{ provide: ASSISTANT_EXAMPLE_CASE, useValue: 'inactivity' }]
    });
    const f = TestBed.createComponent(AssistantAcceptanceExampleComponent);
    f.detectChanges();
    ControlledImage.instances.forEach((i) => i.onload?.());
    vi.advanceTimersByTime(4999);
    f.detectChanges();
    expect(TestBed.inject(AssistantController).emotion()).toBe('idle');
    vi.advanceTimersByTime(1);
    f.detectChanges();
    expect(TestBed.inject(AssistantController).emotion()).toBe('sleeping');
  });
  it('keeps inactivity disabled in the existing custom example', () => {
    const f = mount('custom');
    ControlledImage.instances.forEach((i) => i.onload?.());
    vi.advanceTimersByTime(120000);
    f.detectChanges();
    expect(TestBed.inject(AssistantController).emotion()).toBe('idle');
  });
  it('keeps the gallery independent of widget preloads until chat opens', () => {
    const preload = vi.spyOn(AssistantAssetPreloaderService.prototype, 'preload');
    const f = TestBed.createComponent(AppComponent);
    f.detectChanges();
    const root: HTMLElement = f.nativeElement;
    expect(root.querySelectorAll('.poses img')).toHaveLength(8);
    expect(root.querySelector('pim-floating-assistant')).toBeNull();
    click(root, 'Reproducir todas');
    f.detectChanges();
    vi.advanceTimersByTime(5000);
    expect(f.componentInstance.current().id).toBe('hover');
    root.querySelector('picture:not(.departing) img')!.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(1550);
    f.detectChanges();
    expect(root.querySelector('.command code')?.textContent).toContain('thinking');
    expect(preload).not.toHaveBeenCalled();
    click(root, 'Probar chat');
    f.detectChanges();
    expect(root.querySelectorAll('pim-floating-assistant')).toHaveLength(1);
    expect(preload).toHaveBeenCalledTimes(1);
    expect(f.componentInstance.playing()).toBe(false);
    ControlledImage.instances.forEach((i) => i.onload?.());
  });
  it('lets each gesture finish, ignores late loads and cancels playback on manual selection', () => {
    const f = TestBed.createComponent(AppComponent);
    const app = f.componentInstance;
    f.detectChanges();
    const first = app.frame();
    app.play();
    for (const [id, ms] of [
      ['hover', 1550],
      ['thinking', 3200],
      ['talking', 2000],
      ['success', 1650],
      ['error', 1750],
      ['confused', 1800],
      ['sleeping', 3600],
      ['idle', 4500]
    ] as const) {
      const active = app.frame();
      expect(active.id).toBe(id);
      app.ready(active);
      vi.advanceTimersByTime(ms - 1);
      expect(app.current().id).toBe(id);
      app.ready(first);
      vi.advanceTimersByTime(1);
    }
    expect(app.current().id).toBe('hover');
    app.ready(app.frame());
    app.select('error');
    vi.advanceTimersByTime(5000);
    expect(app.current().id).toBe('error');
    expect(app.playing()).toBe(false);
  });
  it('preloads the floating widget pack once and reuses it on remount', async () => {
    history.replaceState(null, '', '?widget');
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [{ provide: ASSISTANT_EXAMPLE_CASE, useValue: null }]
    });
    const preload = vi.spyOn(AssistantAssetPreloaderService.prototype, 'preload');
    const first = TestBed.createComponent(AppComponent);
    first.detectChanges();
    expect(preload).toHaveBeenCalledTimes(1);
    expect(ControlledImage.instances.map((i) => i.src)).toEqual([
      'assets/emotions/web-pet-idle.svg',
      'assets/emotions/web-pet-hover.svg'
    ]);
    ControlledImage.instances.forEach((i) => i.onload?.());
    await first.debugElement.query(By.directive(FloatingAssistantComponent)).componentInstance
      .preloadResult;
    first.destroy();
    const second = TestBed.createComponent(AppComponent);
    second.detectChanges();
    expect(ControlledImage.instances).toHaveLength(2);
  });
});
