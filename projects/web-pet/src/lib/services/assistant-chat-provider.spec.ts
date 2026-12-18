import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AssistantChatService } from './assistant-chat.service';
import {
  ASSISTANT_CHAT_PROVIDER,
  AssistantChatRequest,
  AssistantChatResponse
} from './assistant-chat-provider';

beforeEach(() => {
  vi.useFakeTimers();
  TestBed.configureTestingModule({ providers: [AssistantChatService] });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

it('passes an immutable history snapshot to the host and handles an empty result', async () => {
  const reply = vi.fn(async (request: AssistantChatRequest): Promise<AssistantChatResponse> => {
    expect(request.text).toBe('Maceta');
    expect(Object.isFrozen(request.messages)).toBe(true);
    expect(Object.isFrozen(request.messages[0])).toBe(true);
    expect(typeof request.messages[0].timestamp).toBe('string');
    return { kind: 'empty' };
  });
  TestBed.overrideProvider(ASSISTANT_CHAT_PROVIDER, { useValue: { reply } });
  const chat = TestBed.inject(AssistantChatService);
  chat.send('Maceta');
  await vi.runAllTimersAsync();
  expect(chat.pending()).toBe(false);
  expect(chat.messages()).toHaveLength(1);
  expect(chat.notice()).toContain('No encontré resultados');
  expect(chat.error()).toBeNull();
});

it('shows a safe error and retries without duplicating the user message', async () => {
  const reply = vi
    .fn()
    .mockRejectedValueOnce(new Error('private backend error'))
    .mockResolvedValueOnce({ kind: 'message', text: 'Respuesta del host' });
  TestBed.overrideProvider(ASSISTANT_CHAT_PROVIDER, { useValue: { reply } });
  const chat = TestBed.inject(AssistantChatService);
  chat.send('Hola');
  expect(chat.send('Duplicado')).toBe(false);
  await vi.runAllTimersAsync();
  expect(chat.error()).toBeTruthy();
  expect(chat.error()).not.toContain('private');
  expect(chat.retry()).toBe(true);
  await vi.runAllTimersAsync();
  expect(chat.error()).toBeNull();
  expect(chat.messages().map(({ text }) => text)).toEqual(['Hola', 'Respuesta del host']);
});

it.each(['resolve', 'reject'])(
  'ignores a late %s after cancellation while another request is pending',
  async (outcome) => {
    const requests: AssistantChatRequest[] = [];
    const resolve: ((value: AssistantChatResponse) => void)[] = [];
    const reject: ((reason: Error) => void)[] = [];
    TestBed.overrideProvider(ASSISTANT_CHAT_PROVIDER, {
      useValue: {
        reply: (request: AssistantChatRequest) => {
          requests.push(request);
          return new Promise<AssistantChatResponse>((done, fail) => {
            resolve.push(done);
            reject.push(fail);
          });
        }
      }
    });
    const chat = TestBed.inject(AssistantChatService);
    chat.send('Primera');
    chat.cancel();
    expect(requests[0].signal.aborted).toBe(true);
    chat.send('Segunda');
    if (outcome === 'resolve') resolve[0]({ kind: 'message', text: 'Respuesta vieja' });
    else reject[0](new Error('Late failure'));
    await vi.runAllTimersAsync();
    expect(chat.pending()).toBe(true);
    resolve[1]({ kind: 'message', text: 'Respuesta actual' });
    await vi.runAllTimersAsync();
    expect(chat.messages().map(({ text }) => text)).toEqual([
      'Primera',
      'Segunda',
      'Respuesta actual'
    ]);
  }
);

it('clears the destroyed widget history and ignores a provider that disregards abort', async () => {
  let finish!: (value: AssistantChatResponse) => void;
  let signal!: AbortSignal;
  TestBed.overrideProvider(ASSISTANT_CHAT_PROVIDER, {
    useValue: {
      reply: (request: AssistantChatRequest) => {
        signal = request.signal;
        return new Promise<AssistantChatResponse>((resolve) => {
          finish = resolve;
        });
      }
    }
  });
  const chat = TestBed.inject(AssistantChatService);
  chat.send('Privado');
  TestBed.resetTestingModule();
  expect(signal.aborted).toBe(true);
  finish({ kind: 'message', text: 'Respuesta vieja' });
  await vi.runAllTimersAsync();
  expect(chat.messages()).toEqual([]);
  expect(chat.pending()).toBe(false);
});
