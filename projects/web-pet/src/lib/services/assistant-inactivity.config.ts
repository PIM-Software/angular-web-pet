import { InjectionToken, Provider } from '@angular/core';

export interface AssistantInactivityConfig {
  readonly enabled?: boolean;
  readonly timeoutMs?: number;
}

export const ASSISTANT_INACTIVITY_CONFIG = new InjectionToken<AssistantInactivityConfig>(
  'Assistant inactivity configuration',
  { providedIn: 'root', factory: () => normalizeInactivityConfig({}) }
);

export function provideAssistantInactivity(config: AssistantInactivityConfig): Provider[] {
  return [{ provide: ASSISTANT_INACTIVITY_CONFIG, useValue: normalizeInactivityConfig(config) }];
}

export function normalizeInactivityConfig(
  config: AssistantInactivityConfig
): Readonly<Required<AssistantInactivityConfig>> {
  const duration = config.timeoutMs;
  return Object.freeze({
    enabled: config.enabled === true,
    timeoutMs:
      duration !== undefined &&
      Number.isSafeInteger(duration) &&
      duration > 0 &&
      duration <= 2147483647
        ? duration
        : 60000
  });
}
