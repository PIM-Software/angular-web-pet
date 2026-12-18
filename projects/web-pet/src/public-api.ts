export { FloatingAssistantComponent } from './lib/components/floating-assistant/floating-assistant.component';
export { AssistantController } from './lib/services/assistant-controller';
export { provideAssistant } from './lib/services/provide-assistant';
export { ASSISTANT_STORAGE_KEY } from './lib/models/assistant-config.model';
export type {
  AssistantConfig,
  AssistantChatConfig,
  AssistantChatSuggestion,
  AssistantAssetConfig,
  AssistantAssetOverride,
  AssistantEmotionAsset,
  AssistantPosition
} from './lib/models/assistant-config.model';
export type { AssistantEmotion } from './lib/models/assistant-emotion.type';
export {
  ASSISTANT_EMOTION_ASSETS,
  ASSISTANT_EMOTION_LABELS,
  ASSISTANT_DEFAULT_PRELOAD_EMOTIONS
} from './lib/assistant-assets';
export {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  DefaultAssistantAnimationAssetProvider,
  provideAssistantAssets
} from './lib/services/assistant-animation-asset.provider';
export type { AssistantAnimationAssetProvider } from './lib/services/assistant-animation-asset.provider';
export { AssistantAssetPreloaderService } from './lib/services/assistant-asset-preloader.service';
export type { AssistantAssetPreloadResult } from './lib/services/assistant-asset-preloader.service';
export { ASSISTANT_ANIMATION_RENDERER_FACTORY } from './lib/services/assistant-animation-renderer';
export type {
  AssistantAnimationRenderer,
  AssistantAnimationRendererFactory
} from './lib/services/assistant-animation-renderer';
export {
  ASSISTANT_INACTIVITY_CONFIG,
  provideAssistantInactivity
} from './lib/services/assistant-inactivity.config';
export type { AssistantInactivityConfig } from './lib/services/assistant-inactivity.config';
export { spriteAssetConfig } from './lib/sprite-assets';
export { ASSISTANT_CHAT_PROVIDER } from './lib/services/assistant-chat-provider';
export type {
  AssistantChatProduct,
  AssistantChatProductAction,
  AssistantChatAvailability,
  AssistantChatAction,
  AssistantChatProvider,
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantChatMessage
} from './lib/services/assistant-chat-provider';
