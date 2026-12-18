import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { AssistantStateService } from './assistant-state.service';
import { normalizeChatProducts } from './assistant-chat-products';
import {
  ASSISTANT_CHAT_PROVIDER,
  AssistantChatMessage,
  AssistantChatRequest,
  AssistantChatProduct
} from './assistant-chat-provider';

@Injectable()
export class AssistantChatService {
  private readonly assistant = inject(AssistantStateService);
  private responseTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly provider = inject(ASSISTANT_CHAT_PROVIDER);
  private readonly history = signal<readonly AssistantChatMessage[]>([]);
  private readonly waiting = signal(false);
  private readonly failure = signal<string | null>(null);
  private readonly feedback = signal<string | null>(null);
  private failedRequest: Pick<AssistantChatRequest, 'text' | 'action'> | undefined;
  private active: AbortController | undefined;
  private destroyed = false;

  readonly messages = this.history.asReadonly();
  readonly pending = this.waiting.asReadonly();
  readonly error = this.failure.asReadonly();
  readonly notice = this.feedback.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.cancel();
      this.history.set([]);
      this.failedRequest = undefined;
    });
  }

  send(draft: string): boolean {
    const text = draft.trim();
    if (!text || text.length > 500 || this.waiting() || this.destroyed) return false;
    this.append('user', text);
    this.start({ text });
    return true;
  }

  retry(): boolean {
    if (!this.failedRequest || this.waiting() || this.destroyed) return false;
    this.start(this.failedRequest);
    return true;
  }

  act(messageIndex: number, productId: string, actionId: string): boolean {
    if (this.waiting() || this.destroyed) return false;
    const product = this.history()[messageIndex]?.products?.find((item) => item.id === productId);
    const action = product?.actions.find((item) => item.id === actionId);
    if (!product || !action) return false;
    const text = action.label + ' · ' + product.name;
    this.append('user', text);
    this.start({ text, action: Object.freeze({ productId, actionId }) });
    return true;
  }

  cancel(): void {
    const active = this.active;
    this.active = undefined;
    active?.abort();
    this.clearResponseTimer();
    this.assistant.setChatEmotion();
    this.waiting.set(false);
    this.failure.set(null);
    this.feedback.set(active ? 'Consulta cancelada.' : null);
  }

  private start(request: Pick<AssistantChatRequest, 'text' | 'action'>): void {
    const controller = new AbortController();
    this.active = controller;
    this.clearResponseTimer();
    this.assistant.wake();
    this.assistant.setChatEmotion('thinking');
    this.waiting.set(true);
    this.failure.set(null);
    this.feedback.set(null);
    this.failedRequest = undefined;
    void this.run(request, controller);
  }

  private async run(
    request: Pick<AssistantChatRequest, 'text' | 'action'>,
    controller: AbortController
  ): Promise<void> {
    try {
      const response = await this.provider.reply(
        Object.freeze({
          ...request,
          messages: Object.freeze([...this.history()]),
          signal: controller.signal
        })
      );
      if (!this.isCurrent(controller)) return;
      if (response.kind === 'products') {
        const products = normalizeChatProducts(response.products);
        if (!products.length) this.reportEmpty();
        else {
          if (response.text !== undefined && typeof response.text !== 'string')
            throw new Error('Invalid product response text');
          this.append('assistant', response.text?.trim() || 'Estas son las opciones.', products);
          this.react('talking');
        }
      } else if (
        response.kind === 'empty' ||
        (response.kind === 'message' && !response.text.trim())
      ) {
        this.reportEmpty();
      } else if (response.kind === 'message') {
        this.append('assistant', response.text);
        this.react('talking');
      } else {
        throw new Error('Invalid chat response');
      }
    } catch {
      if (this.isCurrent(controller)) {
        this.failure.set('No pude completar la consulta. Podés volver a intentarlo.');
        this.failedRequest = request;
        this.react('error');
      }
    } finally {
      if (this.isCurrent(controller)) {
        this.active = undefined;
        this.waiting.set(false);
      }
    }
  }

  private reportEmpty(): void {
    this.feedback.set('No encontré resultados para esa consulta.');
    this.react('confused');
  }

  private react(emotion: 'talking' | 'confused' | 'error'): void {
    this.assistant.setChatEmotion(emotion);
    this.responseTimer = setTimeout(() => {
      this.responseTimer = undefined;
      this.assistant.setChatEmotion();
    }, 1800);
  }

  private clearResponseTimer(): void {
    if (this.responseTimer !== undefined) clearTimeout(this.responseTimer);
    this.responseTimer = undefined;
  }

  private isCurrent(controller: AbortController): boolean {
    return !this.destroyed && this.active === controller && !controller.signal.aborted;
  }

  private append(
    author: AssistantChatMessage['author'],
    text: string,
    products?: readonly AssistantChatProduct[]
  ): void {
    const message = Object.freeze({ author, text, products, timestamp: new Date().toISOString() });
    this.history.update((messages) => Object.freeze([...messages, message]));
  }
}
