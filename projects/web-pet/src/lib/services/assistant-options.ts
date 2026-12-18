import { InjectionToken } from '@angular/core';
import {
  AssistantConfig,
  AssistantChatConfig,
  AssistantChatSuggestion,
  ASSISTANT_HELP_QUERY,
  ASSISTANT_DEFAULT_NAME,
  AssistantPosition,
  ASSISTANT_STORAGE_KEY
} from '../models/assistant-config.model';

type AssistantChatOptions = Readonly<Required<Omit<AssistantChatConfig, 'launcherLabel'>>>;

export interface AssistantOptions {
  readonly name: string;
  readonly storageKey: string;
  readonly persistence: boolean;
  readonly draggable: NonNullable<AssistantConfig['draggable']>;
  readonly wakeOn: NonNullable<AssistantConfig['wakeOn']>;
  readonly chat: AssistantChatOptions;
  readonly initialPosition?: Readonly<AssistantPosition>;
}
export const ASSISTANT_OPTIONS = new InjectionToken<AssistantOptions>('Assistant options', {
  providedIn: 'root',
  factory: () => resolveAssistantOptions({})
});
export function resolveAssistantOptions(config: AssistantConfig): AssistantOptions {
  const position = config.initialPosition;
  return Object.freeze({
    name: config.name?.trim() || ASSISTANT_DEFAULT_NAME,
    storageKey: config.storageKey?.trim() || ASSISTANT_STORAGE_KEY,
    persistence: config.persistence !== false,
    draggable: config.draggable ?? true,
    wakeOn: config.wakeOn === 'assistant' ? 'assistant' : 'page',
    chat: resolveChatOptions(config.chat),
    initialPosition:
      position && Number.isFinite(position.x) && Number.isFinite(position.y)
        ? Object.freeze({ x: position.x, y: position.y })
        : undefined
  });
}

function resolveChatOptions(chat?: AssistantChatConfig): AssistantChatOptions {
  const suggestions: AssistantChatSuggestion[] = [];
  const labels = new Set<string>();
  for (const item of chat?.suggestions ?? [
    { label: ASSISTANT_HELP_QUERY, text: ASSISTANT_HELP_QUERY }
  ]) {
    const label = item.label.trim();
    const text = item.text.trim();
    if (!label || label.length > 80 || !text || text.length > 500 || labels.has(label)) continue;
    suggestions.push(Object.freeze({ label, text }));
    labels.add(label);
    if (suggestions.length === 6) break;
  }
  return Object.freeze({
    subtitle: chat?.subtitle?.trim() || 'Estoy listo para ayudarte.',
    conversationLabel: chat?.conversationLabel?.trim() || 'Conversación',
    suggestions: Object.freeze(suggestions)
  });
}
