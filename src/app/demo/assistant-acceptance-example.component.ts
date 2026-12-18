import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  viewChild
} from '@angular/core';
import {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  ASSISTANT_EMOTION_LABELS,
  ASSISTANT_INACTIVITY_CONFIG,
  AssistantAssetPreloadResult,
  AssistantController,
  AssistantEmotion,
  FloatingAssistantComponent
} from '@pim-software/web-pet';
import {
  ASSISTANT_EXAMPLE_CASE,
  AssistantExampleCase,
  createExampleAssets,
  EXAMPLE_CASES
} from './assistant-example-cases';

@Component({
  selector: 'pim-assistant-acceptance-example',
  standalone: true,
  imports: [FloatingAssistantComponent],
  templateUrl: './assistant-acceptance-example.component.html',
  styleUrl: './assistant-acceptance-example.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: ASSISTANT_ANIMATION_ASSET_PROVIDER, useFactory: createExampleAssets },
    {
      provide: ASSISTANT_INACTIVITY_CONFIG,
      useFactory: () =>
        Object.freeze({
          enabled: inject(ASSISTANT_EXAMPLE_CASE) === 'inactivity',
          timeoutMs: 5000
        })
    }
  ]
})
export class AssistantAcceptanceExampleComponent {
  readonly assistant = inject(AssistantController);
  readonly mode = inject(ASSISTANT_EXAMPLE_CASE) ?? 'custom';
  readonly scenario = EXAMPLE_CASES[this.mode];
  readonly cases = (Object.keys(EXAMPLE_CASES) as AssistantExampleCase[]).map((key) => ({
    key,
    ...EXAMPLE_CASES[key]
  }));
  readonly allEmotions: readonly Exclude<AssistantEmotion, 'hidden'>[] = [
    'idle',
    'hover',
    'thinking',
    'talking',
    'success',
    'error',
    'confused',
    'sleeping'
  ];
  readonly emotionOptions =
    this.mode === 'emotions'
      ? this.allEmotions.map((value) => ({ value, label: ASSISTANT_EMOTION_LABELS[value] }))
      : ([
          { value: 'thinking', label: 'Pensar' },
          { value: 'success', label: 'Confirmar brevemente' },
          { value: 'idle', label: 'Volver a reposo' }
        ] as const);

  applyEmotion(value: string): void {
    const emotion = this.emotionOptions.find((item) => item.value === value)?.value;
    if (!emotion) return;
    if (this.mode !== 'emotions' && emotion === 'success') this.assistant.temporaryEmotion(emotion);
    else if (emotion === 'idle') this.assistant.resetEmotion();
    else this.assistant.setEmotion(emotion);
  }

  readonly requestedLabel = computed(() => ASSISTANT_EMOTION_LABELS[this.assistant.emotion()]);
  readonly preloadResults = signal<readonly AssistantAssetPreloadResult[] | null>(null);
  readonly loaded = computed(
    () => this.preloadResults()?.filter((r) => r.status === 'loaded').length ?? 0
  );
  readonly failed = computed(
    () => this.preloadResults()?.filter((r) => r.status === 'failed').length ?? 0
  );
  readonly skipped = computed(
    () => this.preloadResults()?.filter((r) => r.status === 'skipped').length ?? 0
  );
  private readonly widget = viewChild(FloatingAssistantComponent);
  constructor() {
    let alive = true;
    inject(DestroyRef).onDestroy(() => {
      alive = false;
    });
    afterNextRender(() => {
      const child = this.widget();
      if (child)
        void child.preloadResult.then((results) => {
          if (alive) this.preloadResults.set(results);
        });
    });
  }
}
