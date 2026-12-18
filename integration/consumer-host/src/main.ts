import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  provideZoneChangeDetection
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  ASSISTANT_EMOTION_LABELS,
  ASSISTANT_CHAT_PROVIDER,
  AssistantController,
  FloatingAssistantComponent,
  provideAssistant
} from '@pim-software/web-pet';
import { fixtureChatProvider } from './chat-provider';
import { productProvider } from './product-provider';
import { hostCase, options } from './host-config';

@Component({
  selector: 'external-host',
  standalone: true,
  imports: [FloatingAssistantComponent],
  templateUrl: './host.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
class ExternalHostComponent {
  readonly productFixture = productProvider;
  readonly mounted = signal(true);
  readonly chatFixture = fixtureChatProvider;
  readonly assistant = inject(AssistantController);
  readonly labels = ASSISTANT_EMOTION_LABELS;
  readonly hostCase = hostCase;
  readonly options = options;
  readonly cases = [
    { key: 'products', label: 'Opciones de productos' },
    { key: 'chat', label: 'Proveedor de chat' },
    { key: 'alpha', label: 'Preferencias A' },
    { key: 'beta', label: 'Preferencias B' },
    { key: 'disabled', label: 'Sin guardar' },
    { key: 'drag', label: 'Con movimiento' },
    { key: 'inactivity', label: 'Inactividad' }
  ];
  move(): void {
    this.assistant.setPosition({ x: 80, y: 120 });
  }
}

void bootstrapApplication(ExternalHostComponent, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    ...provideAssistant(options),
    ...(hostCase === 'products'
      ? [{ provide: ASSISTANT_CHAT_PROVIDER, useValue: productProvider }]
      : []),
    ...(hostCase === 'chat'
      ? [{ provide: ASSISTANT_CHAT_PROVIDER, useValue: fixtureChatProvider }]
      : [])
  ]
}).catch((error: unknown) => console.error(error));
