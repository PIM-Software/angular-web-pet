import { signal } from '@angular/core';
import {
  AssistantChatProvider,
  AssistantChatRequest,
  AssistantChatResponse
} from '@pim-software/web-pet';

class FixtureChatProvider implements AssistantChatProvider {
  readonly requests = signal(0);
  readonly aborts = signal(0);
  private failed = false;

  reply(request: AssistantChatRequest): Promise<AssistantChatResponse> {
    this.requests.update((count) => count + 1);
    return new Promise((resolve, reject) => {
      const aborted = () => this.aborts.update((count) => count + 1);
      request.signal.addEventListener('abort', aborted, { once: true });
      // The slow fixture deliberately ignores cancellation to test stale-reply isolation.
      setTimeout(
        () => {
          request.signal.removeEventListener('abort', aborted);
          if (request.text === 'error' && !this.failed) {
            this.failed = true;
            reject(new Error('Private fixture failure'));
          } else if (request.text === 'vacio') {
            resolve({ kind: 'empty' });
          } else {
            resolve({ kind: 'message', text: 'Respuesta del host: ' + request.text });
          }
        },
        request.text === 'lento' ? 1400 : 100
      );
    });
  }
}
export const fixtureChatProvider = new FixtureChatProvider();
