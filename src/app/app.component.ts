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

// Allow a complete loop or a single gesture plus a short hold in the gallery.
const poses = {
  idle: ['Reposo', '¡Hola!', 4500],
  hover: ['Saludo', '¡Acá estoy!', 1550],
  thinking: ['Pensando', 'A ver…', 3200],
  talking: ['Hablando', 'Te cuento…', 2000],
  success: ['Éxito', '¡Listo!', 1650],
  error: ['Error', '¡Ups!', 1750],
  confused: ['Confusión', '¿Cómo?', 1800],
  sleeping: ['Dormido', 'Zzz…', 3600]
} satisfies Record<Exclude<AssistantEmotion, 'hidden'>, [string, string, number]>;
type Pose = keyof typeof poses;
type GalleryFrame = AppComponent['gallery'][number];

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
    durationMs: poses[id][2],
    ...this.assets.getAsset(id)
  }));
  readonly current = computed(
    () => this.gallery.find((item) => item.id === this.pet.emotion()) ?? this.gallery[0]
  );
  // A fresh identity for each visit lets a quick A → B → A restart the gesture.
  readonly frame = computed(() => ({ ...this.current() }));
  private readonly previous = signal<GalleryFrame | null>(null);
  readonly loaded = signal<GalleryFrame | null>(null);
  readonly frames = computed(() => {
    const previous = this.previous();
    const frame = this.frame();
    return previous && previous !== frame ? [frame, previous] : [frame];
  });
  readonly command = computed(() => "pet.setEmotion('" + this.current().id + "');");
  readonly playing = signal(false);
  readonly chatActive = signal(false);
  readonly feedback = signal('');
  private readonly openChat = viewChild<ElementRef<HTMLButtonElement>>('openChat');
  private keyboardOpen = false;
  private cycle?: ReturnType<typeof setTimeout>;
  private fade?: ReturnType<typeof setTimeout>;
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
      clearTimeout(this.fade);
      clearTimeout(this.notice);
    });
  }

  stop() {
    clearTimeout(this.cycle);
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
    this.advance();
  }

  private advance() {
    const index = (this.gallery.indexOf(this.current()) + 1) % this.gallery.length;
    const pose = this.gallery[index];
    this.pet.setEmotion(pose.id);
  }

  ready(frame: GalleryFrame) {
    if (frame !== this.frame()) return;
    this.loaded.set(frame);
    clearTimeout(this.fade);
    if (!this.previous()) this.previous.set(frame);
    else this.fade = setTimeout(() => this.previous.set(frame), 160);
    if (this.playing()) {
      clearTimeout(this.cycle);
      this.cycle = setTimeout(() => this.advance(), this.current().durationMs);
    }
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
