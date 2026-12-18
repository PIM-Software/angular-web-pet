import { expect, it } from 'vitest';
import { normalizeChatProducts } from './assistant-chat-products';
import { AssistantChatProduct } from './assistant-chat-provider';

const card: AssistantChatProduct = {
  id: 'id',
  name: 'Maceta',
  actions: [{ id: 'select', label: 'Elegir opción' }]
};

it.each([
  'javascript:alert(1)',
  'data:image/svg+xml,<svg/>',
  'blob:https://host/a',
  '//host/a',
  ' //host/a',
  'http://host/a',
  'https:\\host/a',
  '',
  '  '
])('omits unsafe image URL %s', (imageUrl) => {
  expect(normalizeChatProducts([{ ...card, imageUrl }])[0].imageUrl).toBeUndefined();
});
it.each(['/assets/pot.webp', 'assets/pot.webp', './pot.webp', 'https://host/pot.webp'])(
  'accepts image URL %s',
  (imageUrl) => {
    expect(normalizeChatProducts([{ ...card, imageUrl }])[0].imageUrl).toBe(imageUrl);
  }
);
it('rejects duplicate actions and locations instead of silently dispatching an ambiguous identity', () => {
  expect(() =>
    normalizeChatProducts([
      {
        ...card,
        actions: [
          { id: 'stock', label: 'A' },
          { id: 'stock', label: 'B' }
        ]
      }
    ])
  ).toThrow();
  const location = { code: 'north', label: 'Norte', status: 'available' as const };
  expect(() => normalizeChatProducts([{ ...card, availability: [location, location] }])).toThrow();
});
it('accepts empty, one and five products while preserving distinct stock states', () => {
  expect(normalizeChatProducts([])).toEqual([]);
  const statuses = ['available', 'out_of_stock', 'unknown', 'pending', 'error'] as const;
  const cards = statuses.map((status) => ({
    ...card,
    id: status,
    availability: [{ code: 'north', label: 'Norte', status }]
  }));
  expect(normalizeChatProducts(cards).map((p) => p.availability?.[0].status)).toEqual(statuses);
});

it('requires a selection action and bounds action/location payloads', () => {
  expect(() => normalizeChatProducts([{ ...card, actions: [] }])).toThrow();
  expect(() =>
    normalizeChatProducts([
      {
        ...card,
        actions: Array.from({ length: 4 }, (_, i) => ({ id: String(i), label: 'Elegir' }))
      }
    ])
  ).toThrow();
  expect(() =>
    normalizeChatProducts([
      {
        ...card,
        availability: Array.from({ length: 9 }, (_, i) => ({
          code: String(i),
          label: 'Local',
          status: 'unknown' as const
        }))
      }
    ])
  ).toThrow();
});
