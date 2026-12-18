import { Provider } from '@angular/core';
import { AssistantConfig } from '../models/assistant-config.model';
import { AssistantController } from './assistant-controller';
import { ASSISTANT_OPTIONS, resolveAssistantOptions } from './assistant-options';
import { AssistantPositionStorageService } from './assistant-position-storage.service';
import { AssistantStateService } from './assistant-state.service';
import {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  DefaultAssistantAnimationAssetProvider
} from './assistant-animation-asset.provider';
import { provideAssistantInactivity } from './assistant-inactivity.config';

export function provideAssistant(config: AssistantConfig = {}): Provider[] {
  return [
    { provide: ASSISTANT_OPTIONS, useValue: resolveAssistantOptions(config) },
    {
      provide: ASSISTANT_ANIMATION_ASSET_PROVIDER,
      useValue: new DefaultAssistantAnimationAssetProvider(config)
    },
    ...provideAssistantInactivity(config.inactivity ?? {}),
    AssistantPositionStorageService,
    AssistantStateService,
    AssistantController
  ];
}
