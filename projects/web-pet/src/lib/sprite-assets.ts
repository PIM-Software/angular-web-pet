import { AssistantConfig, AssistantAssetConfig } from './models/assistant-config.model';
import { AssistantEmotion } from './models/assistant-emotion.type';

const EMOTIONS: readonly Exclude<AssistantEmotion, 'hidden'>[] = [
  'idle',
  'hover',
  'thinking',
  'talking',
  'success',
  'error',
  'confused',
  'sleeping'
];

/** Map a host-owned pack of <emotion>.webp and <emotion>-still.webp pairs. */
export function spriteAssetConfig(
  baseUrl: string
): AssistantAssetConfig & Pick<AssistantConfig, 'wakeOn'> {
  const prefix = !baseUrl || baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  const assets: AssistantAssetConfig['assets'] = {};
  for (const emotion of EMOTIONS) {
    assets[emotion] = {
      src: prefix + emotion + '.webp',
      staticSrc: prefix + emotion + '-still.webp',
      preload: emotion === 'idle' || emotion === 'hover'
    };
  }
  return { assets, wakeOn: 'assistant' };
}
