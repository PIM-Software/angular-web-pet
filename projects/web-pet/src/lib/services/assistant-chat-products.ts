import {
  AssistantChatAvailability,
  AssistantChatProduct,
  AssistantChatProductAction
} from './assistant-chat-provider';

function text(value: unknown, max = 300): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw new Error('Invalid product text');
  return value.trim();
}
function identity(value: unknown): string {
  const id = text(value, 128);
  if (id !== value) throw new Error('Invalid product identity');
  return id;
}
function optionalText(value: unknown): string | undefined {
  return value === undefined ? undefined : text(value);
}
function imageUrl(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  )
    return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048 || trimmed.includes('\\') || trimmed.startsWith('//'))
    return undefined;
  try {
    const url = new URL(trimmed, 'https://assistant.invalid/');
    return url.protocol === 'https:' ? trimmed : undefined;
  } catch {
    return undefined;
  }
}
function unique(values: readonly string[]): void {
  if (new Set(values).size !== values.length) throw new Error('Duplicate product identity');
}

export function normalizeChatProducts(
  products: readonly AssistantChatProduct[]
): readonly AssistantChatProduct[] {
  if (!Array.isArray(products) || products.length > 5) throw new Error('Invalid product list');
  const result = products.map((product: AssistantChatProduct) => {
    const id = identity(product.id);
    if (!Array.isArray(product.actions) || !product.actions.length || product.actions.length > 3)
      throw new Error('Invalid product actions');
    const actions = product.actions.map((action: AssistantChatProductAction) =>
      Object.freeze({
        id: identity(action.id),
        label: text(action.label, 120)
      })
    );
    unique(actions.map((action) => action.id));
    const supplied = product.availability ?? [];
    if (!Array.isArray(supplied) || supplied.length > 8) throw new Error('Invalid locations');
    const availability = supplied.map((location: AssistantChatAvailability) => {
      if (!['available', 'out_of_stock', 'unknown', 'pending', 'error'].includes(location.status))
        throw new Error('Invalid availability');
      return Object.freeze<AssistantChatAvailability>({
        code: identity(location.code),
        label: text(location.label, 120),
        status: location.status,
        reason: optionalText(location.reason)
      });
    });
    unique(availability.map((location) => location.code));
    return Object.freeze<AssistantChatProduct>({
      id,
      name: text(product.name),
      imageUrl: imageUrl(product.imageUrl),
      presentation: optionalText(product.presentation),
      priceLabel: optionalText(product.priceLabel),
      variant: optionalText(product.variant),
      actions: Object.freeze(actions),
      availability: Object.freeze(availability)
    });
  });
  unique(result.map((product) => product.id));
  return Object.freeze(result);
}
