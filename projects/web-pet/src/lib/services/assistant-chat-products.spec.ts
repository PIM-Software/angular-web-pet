import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import {
  ASSISTANT_CHAT_PROVIDER,
  AssistantChatProduct,
  AssistantChatRequest
} from './assistant-chat-provider';
import { AssistantChatService } from './assistant-chat.service';

const product = (id: string): AssistantChatProduct => ({
  id,
  name: '<b>Maceta</b>',
  presentation: '10 L',
  variant: id,
  imageUrl: 'javascript:alert(1)',
  actions: [{ id: 'stock', label: 'Consultar stock' }],
  availability: [{ code: 'north', label: 'Norte', status: 'pending' }]
});
afterEach(() => TestBed.resetTestingModule());

it('freezes product snapshots, rejects unsafe images and dispatches exact action identity', async () => {
  const requests: AssistantChatRequest[] = [];
  const reply = vi.fn(async (request: AssistantChatRequest) => {
    requests.push(request);
    return { kind: 'products' as const, products: [product('red'), product('blue')] };
  });
  TestBed.configureTestingModule({
    providers: [AssistantChatService, { provide: ASSISTANT_CHAT_PROVIDER, useValue: { reply } }]
  });
  const chat = TestBed.inject(AssistantChatService);
  chat.send('Maceta');
  await vi.waitFor(() => expect(chat.pending()).toBe(false));
  const cards = chat.messages()[1].products!;
  expect(cards[0].imageUrl).toBeUndefined();
  expect(Object.isFrozen(cards[0].actions[0])).toBe(true);
  expect(Object.isFrozen(cards[0].availability?.[0])).toBe(true);
  expect(chat.act(1, 'missing', 'stock')).toBe(false);
  expect(chat.act(1, 'blue', 'missing')).toBe(false);
  expect(chat.act(1, 'blue', 'stock')).toBe(true);
  expect(chat.act(1, 'red', 'stock')).toBe(false);
  await vi.waitFor(() => expect(chat.pending()).toBe(false));
  expect(requests[1].action).toEqual({ productId: 'blue', actionId: 'stock' });
  expect(Object.isFrozen(requests[1].action)).toBe(true);
});

it.each(['duplicates', 'over-limit', 'invalid-status'])(
  'rejects %s without inventing results',
  async (mode) => {
    const products =
      mode === 'duplicates'
        ? [product('same'), product('same')]
        : mode === 'over-limit'
          ? Array.from({ length: 6 }, (_, i) => product(String(i)))
          : [
              {
                ...product('red'),
                availability: [{ code: 'north', label: 'Norte', status: 'invented' }]
              }
            ];
    TestBed.configureTestingModule({
      providers: [
        AssistantChatService,
        {
          provide: ASSISTANT_CHAT_PROVIDER,
          useValue: { reply: async () => ({ kind: 'products', products }) }
        }
      ]
    });
    const chat = TestBed.inject(AssistantChatService);
    chat.send('Maceta');
    await vi.waitFor(() => expect(chat.pending()).toBe(false));
    expect(chat.error()).toBeTruthy();
    expect(chat.messages()).toHaveLength(1);
  }
);

it('retries the same selected identity without duplicating the user entry', async () => {
  let fail = true;
  const requests: AssistantChatRequest[] = [];
  TestBed.configureTestingModule({
    providers: [
      AssistantChatService,
      {
        provide: ASSISTANT_CHAT_PROVIDER,
        useValue: {
          reply: async (request: AssistantChatRequest) => {
            requests.push(request);
            if (request.action && fail) {
              fail = false;
              throw new Error('Unavailable');
            }
            return { kind: 'products', products: [product('blue')] };
          }
        }
      }
    ]
  });
  const chat = TestBed.inject(AssistantChatService);
  chat.send('Maceta');
  await vi.waitFor(() => expect(chat.pending()).toBe(false));
  chat.act(1, 'blue', 'stock');
  await vi.waitFor(() => expect(chat.error()).toBeTruthy());
  expect(chat.messages()).toHaveLength(3);
  expect(chat.retry()).toBe(true);
  await vi.waitFor(() => expect(chat.pending()).toBe(false));
  expect(requests[2].action).toEqual({ productId: 'blue', actionId: 'stock' });
  expect(requests[1].action).toBe(requests[2].action);
  expect(chat.messages()).toHaveLength(4);
});
