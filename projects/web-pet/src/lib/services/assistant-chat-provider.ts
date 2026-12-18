import { InjectionToken } from '@angular/core';
import { ASSISTANT_HELP_QUERY } from '../models/assistant-config.model';

export interface AssistantChatProductAction {
  readonly id: string;
  readonly label: string;
}
export interface AssistantChatAvailability {
  readonly code: string;
  readonly label: string;
  readonly status: 'available' | 'out_of_stock' | 'unknown' | 'pending' | 'error';
  readonly reason?: string;
}
export interface AssistantChatProduct {
  readonly id: string;
  readonly name: string;
  readonly imageUrl?: string;
  readonly presentation?: string;
  readonly priceLabel?: string;
  readonly variant?: string;
  readonly actions: readonly AssistantChatProductAction[];
  readonly availability?: readonly AssistantChatAvailability[];
}
export interface AssistantChatAction {
  readonly productId: string;
  readonly actionId: string;
}
export interface AssistantChatMessage {
  readonly author: 'user' | 'assistant';
  readonly text: string;
  readonly timestamp: string;
  readonly products?: readonly AssistantChatProduct[];
}
export interface AssistantChatRequest {
  readonly text: string;
  readonly messages: readonly AssistantChatMessage[];
  readonly signal: AbortSignal;
  readonly action?: AssistantChatAction;
}
export type AssistantChatResponse =
  | { readonly kind: 'message'; readonly text: string }
  | { readonly kind: 'empty' }
  | {
      readonly kind: 'products';
      readonly text?: string;
      readonly products: readonly AssistantChatProduct[];
    };
export interface AssistantChatProvider {
  reply(request: AssistantChatRequest): Promise<AssistantChatResponse>;
}

export const ASSISTANT_CHAT_PROVIDER = new InjectionToken<AssistantChatProvider>(
  'Assistant chat provider',
  {
    providedIn: 'root',
    factory: () => ({
      reply: ({ text, signal }) =>
        new Promise<AssistantChatResponse>((resolve, reject) => {
          if (signal.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
          }
          const abort = () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          };
          const timer = setTimeout(() => {
            signal.removeEventListener('abort', abort);
            resolve({
              kind: 'message',
              text:
                text === ASSISTANT_HELP_QUERY
                  ? 'Escribí una consulta o elegí una sugerencia para empezar. Las consultas disponibles dependen de la aplicación que estás usando.'
                  : `Recibí tu mensaje: «${text}». Esta es una respuesta de demostración.`
            });
          }, 600);
          signal.addEventListener('abort', abort, { once: true });
        })
    })
  }
);
