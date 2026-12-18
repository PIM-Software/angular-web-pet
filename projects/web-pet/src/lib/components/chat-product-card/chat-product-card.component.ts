import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  AssistantChatAvailability,
  AssistantChatProduct
} from '../../services/assistant-chat-provider';

@Component({
  selector: 'pim-chat-product-card',
  standalone: true,
  templateUrl: './chat-product-card.component.html',
  styleUrl: './chat-product-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatProductCardComponent {
  readonly product = input.required<AssistantChatProduct>();
  readonly pending = input(false);
  readonly selected = output<string>();
  protected readonly failedImage = signal<string | undefined>(undefined);
  protected readonly description = computed(() =>
    [this.product().name, this.product().presentation, this.product().variant]
      .filter(Boolean)
      .join(' · ')
  );
  protected readonly labels: Record<AssistantChatAvailability['status'], string> = {
    available: 'Disponible',
    out_of_stock: 'Sin stock',
    unknown: 'Sin información',
    pending: 'Consultando…',
    error: 'Error al consultar'
  };
}
