import { AssistantEmotion } from './assistant-emotion.type';
import type { AssistantInactivityConfig } from '../services/assistant-inactivity.config';

export interface AssistantPosition {
  x: number;
  y: number;
}

export interface AssistantPersistentState extends AssistantPosition {
  collapsed: boolean;
  hidden: boolean;
}

export interface AssistantEmotionAsset {
  emotion: AssistantEmotion;
  src: string;
  staticSrc?: string;
  preload?: boolean;
}

export type AssistantAssetOverride =
  string | { src?: string; staticSrc?: string; preload?: boolean };

export interface AssistantAssetConfig {
  assets?: Partial<Record<AssistantEmotion, AssistantAssetOverride>>;
  assetBaseUrl?: string;
}

export interface AssistantChatSuggestion {
  readonly label: string;
  readonly text: string;
}

export interface AssistantChatConfig {
  readonly subtitle?: string;
  /** @deprecated The mascot now opens the conversation directly. */
  readonly launcherLabel?: string;
  readonly conversationLabel?: string;
  readonly suggestions?: readonly AssistantChatSuggestion[];
}

export const ASSISTANT_HELP_QUERY = '¿Qué puedo hacer?';

export interface AssistantConfig extends AssistantAssetConfig {
  name?: string;
  chat?: AssistantChatConfig;
  wakeOn?: 'page' | 'assistant';
  storageKey?: string;
  persistence?: boolean;
  draggable?: boolean | 'right-edge';
  initialPosition?: Readonly<AssistantPosition>;
  inactivity?: AssistantInactivityConfig;
}

export const ASSISTANT_DEFAULT_NAME = 'Web Pet';
export const ASSISTANT_STORAGE_KEY = 'angular-web-pet:state';
