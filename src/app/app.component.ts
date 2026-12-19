import {
  afterRenderEffect,
  DOCUMENT,
  ElementRef,
  viewChild,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal
} from '@angular/core';
import { AssistantAcceptanceExampleComponent } from './demo/assistant-acceptance-example.component';
import { ASSISTANT_EXAMPLE_CASE } from './demo/assistant-example-cases';
import {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  AssistantController,
  AssistantEmotion,
  FloatingAssistantComponent
} from '@pim-software/web-pet';

const poses = {
  idle: ['Reposo', '¡Hola!'],
  hover: ['Saludo', '¡Acá estoy!'],
  thinking: ['Pensando', 'A ver…'],
  talking: ['Hablando', 'Te cuento…'],
  success: ['Éxito', '¡Listo!'],
  error: ['Error', '¡Ups!'],
  confused: ['Confusión', '¿Cómo?'],
  sleeping: ['Dormido', 'Zzz…']
} satisfies Record<Exclude<AssistantEmotion, 'hidden'>, [string, string]>;
type Pose = keyof typeof poses;

@Component({
  selector: 'pim-root',
  standalone: true,
  imports: [FloatingAssistantComponent, AssistantAcceptanceExampleComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  readonly snippet = `import { Component, inject } from '@angular/core';
import { AssistantController, FloatingAssistantComponent,
         provideAssistant } from '@pim-software/web-pet';

@Component({
  selector: 'app-root',
  imports: [FloatingAssistantComponent],
  providers: provideAssistant({ name: 'Luma', draggable: 'right-edge' }),
  template: \`<button (click)="pet.temporaryEmotion('success')">Guardar</button>
             <pim-floating-assistant />\`
})
export class App {
  readonly pet = inject(AssistantController);
}`;
  readonly example = inject(ASSISTANT_EXAMPLE_CASE);
  readonly widget = new URLSearchParams(globalThis.location?.search).has('widget');
  readonly pet = inject(AssistantController);
  private readonly assets = inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
  readonly gallery = (Object.keys(poses) as Pose[]).map((id) => ({
    id,
    label: poses[id][0],
    phrase: poses[id][1],
    ...this.assets.getAsset(id)
  }));
  readonly current = computed(
    () => this.gallery.find((item) => item.id === this.pet.emotion()) ?? this.gallery[0]
  );
  readonly command = computed(() => "pet.setEmotion('" + this.current().id + "');");
  readonly playing = signal(false);
  readonly chatActive = signal(false);
  readonly feedback = signal('');
  private readonly openChat = viewChild<ElementRef<HTMLButtonElement>>('openChat');
  private keyboardOpen = false;
  private cycle?: ReturnType<typeof setInterval>;
  private notice?: ReturnType<typeof setTimeout>;

  constructor() {
    const document = inject(DOCUMENT);
    afterRenderEffect(() => {
      if (!this.chatActive()) return;
      if (!this.pet.collapsed()) {
        if (this.keyboardOpen)
          document
            .querySelector<HTMLTextAreaElement>('.assistant-chat textarea')
            ?.focus({ preventScroll: true });
      } else if (!this.widget) {
        this.openChat()?.nativeElement.focus({ preventScroll: true });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      clearTimeout(this.notice);
    });
  }

  stop() {
    clearInterval(this.cycle);
    this.playing.set(false);
  }

  private prepareGallery() {
    this.stop();
    this.feedback.set('');
    this.pet.minimize();
    this.pet.show();
  }

  select(id: Pose) {
    this.prepareGallery();
    this.pet.setEmotion(id);
  }

  play() {
    if (this.playing()) return this.stop();
    this.prepareGallery();
    this.playing.set(true);
    const next = () => {
      const index = (this.gallery.indexOf(this.current()) + 1) % this.gallery.length;
      this.pet.setEmotion(this.gallery[index].id);
    };
    next();
    this.cycle = setInterval(next, 2600);
  }

  chat(event: MouseEvent) {
    this.keyboardOpen = event.detail === 0;
    this.stop();
    this.pet.resetEmotion();
    this.chatActive.set(true);
    this.pet.restore();
  }

  async copy() {
    this.stop();
    try {
      await navigator.clipboard.writeText(this.command());
      this.feedback.set('Copiado');
    } catch {
      this.feedback.set('Seleccioná el código para copiarlo');
    }
    clearTimeout(this.notice);
    this.notice = setTimeout(() => this.feedback.set(''), 2200);
  }
}
