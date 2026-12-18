import { AssistantEmotion } from './models/assistant-emotion.type';

import pack from './assistant-asset-pack.json';

const visible: Record<
  Exclude<AssistantEmotion, 'hidden'>,
  { src: string; staticSrc: string; preload: boolean }
> = pack.emotions;
const sources = Object.fromEntries(
  Object.entries(visible).map(([emotion, asset]) => [emotion, asset.src])
) as Record<Exclude<AssistantEmotion, 'hidden'>, string>;
export const ASSISTANT_EMOTION_ASSETS: Record<AssistantEmotion, string> = {
  ...sources,
  // Compatibility metadata only: hidden is a restore-button mode, never a separate image.
  hidden: sources.sleeping
};
export const ASSISTANT_DEFAULT_PRELOAD_EMOTIONS: readonly AssistantEmotion[] = Object.freeze(
  (Object.keys(visible) as Exclude<AssistantEmotion, 'hidden'>[]).filter(
    (emotion) => visible[emotion].preload
  )
);

export const ASSISTANT_EMOTION_LABELS: Record<AssistantEmotion, string> = {
  idle: 'reposo',
  hover: 'atento',
  thinking: 'pensando',
  talking: 'hablando',
  success: 'exitoso',
  error: 'con error',
  confused: 'confundido',
  sleeping: 'durmiendo',
  hidden: 'oculto'
};
