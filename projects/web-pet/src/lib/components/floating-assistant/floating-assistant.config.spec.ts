import { CdkDrag } from '@angular/cdk/drag-drop';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FloatingAssistantComponent } from './floating-assistant.component';
import { ASSISTANT_CHAT_PROVIDER } from '../../services/assistant-chat-provider';
import { provideAssistant } from '../../services/provide-assistant';
import { provideAssistantAssets } from '../../services/assistant-animation-asset.provider';
import { AssistantStateService } from '../../services/assistant-state.service';

describe('Host-scoped widget options', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    localStorage.clear();
  });
  it('opens the named conversation directly and submits a host suggestion without replacing the draft', async () => {
    const config = {
      name: '  Luma  ',
      persistence: false,
      chat: {
        subtitle: 'Consultas de tu tienda',
        suggestions: [{ label: 'Ver horarios', text: 'horarios' }]
      }
    };
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: [
        ...provideAssistant(config),
        {
          provide: ASSISTANT_CHAT_PROVIDER,
          useValue: {
            reply: async ({ text }: { text: string }) => ({
              kind: 'message',
              text: 'Respuesta del host: ' + text
            })
          }
        }
      ]
    });
    const fixture = TestBed.createComponent(FloatingAssistantComponent);
    fixture.detectChanges();
    const mascot: HTMLButtonElement = fixture.nativeElement.querySelector('.assistant-mascot');
    expect(mascot.getAttribute('aria-label')).toBe('Abrir panel de Luma');
    mascot.click();
    fixture.detectChanges();
    const panel = document.querySelector('aside')!;
    expect(panel.querySelector('h2')?.textContent).toBe('Luma');
    expect(panel.textContent).toContain('Consultas de tu tienda');
    expect(panel.querySelector('[aria-label="Cambiar emoción del asistente"]')).toBeNull();
    const input = panel.querySelector('textarea')!;
    input.value = 'Mi borrador';
    input.dispatchEvent(new Event('input'));
    Array.from(panel.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Ver horarios')!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(panel.querySelector('[role="log"]')?.textContent).toContain(
      'Respuesta del host: horarios'
    );
    expect(panel.querySelector('article:last-of-type strong')?.textContent).toBe('Luma');
    expect(input.value).toBe('Mi borrador');
  });

  it('resolves local state/options and disables pointer and keyboard dragging', () => {
    localStorage.clear();
    vi.stubGlobal('Image', undefined);
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistant({ persistence: false, initialPosition: { x: 120, y: 130 } })
    });
    TestBed.overrideComponent(FloatingAssistantComponent, {
      add: {
        providers: [
          ...provideAssistant({
            persistence: false,
            draggable: false,
            initialPosition: { x: 50, y: 80 }
          }),
          ...provideAssistantAssets({
            assets: { idle: { preload: false }, hover: { preload: false } }
          })
        ]
      }
    });
    const f = TestBed.createComponent(FloatingAssistantComponent);
    f.detectChanges();
    const local = f.debugElement.injector.get(AssistantStateService);
    expect(local.position()).toEqual({ x: 50, y: 80 });
    expect(TestBed.inject(AssistantStateService).position()).toEqual({ x: 120, y: 130 });
    expect(f.debugElement.query(By.directive(CdkDrag)).injector.get(CdkDrag).disabled).toBe(true);
    f.nativeElement
      .querySelector('.assistant-mascot')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(local.position()).toEqual({ x: 50, y: 80 });
    expect(
      f.nativeElement.querySelector('.assistant-mascot').hasAttribute('aria-keyshortcuts')
    ).toBe(false);
    expect(f.nativeElement.querySelector('#pim-assistant-move-help')).toBeNull();
  });
});
