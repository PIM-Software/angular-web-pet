import { AssistantConfig } from '@pim-software/web-pet';

const requested = new URLSearchParams(location.search).get('case');
export const hostCase =
  requested === 'chat' ||
  requested === 'products' ||
  requested === 'beta' ||
  requested === 'disabled' ||
  requested === 'drag' ||
  requested === 'inactivity'
    ? requested
    : 'alpha';
export const options: AssistantConfig = {
  name: hostCase === 'products' ? 'Luma' : undefined,
  storageKey: 'external-assistant:' + hostCase,
  persistence:
    hostCase !== 'disabled' &&
    hostCase !== 'inactivity' &&
    hostCase !== 'chat' &&
    hostCase !== 'products',
  draggable: hostCase === 'drag',
  initialPosition: { x: innerWidth - 140, y: innerHeight - 140 },
  chat:
    hostCase === 'products'
      ? {
          subtitle: 'Catálogo de ejemplo',
          conversationLabel: 'Conversación del catálogo',
          suggestions: [
            { label: '¿Qué puedo hacer?', text: 'ayuda' },
            { label: 'Ver opciones', text: 'opciones' }
          ]
        }
      : undefined,
  assetBaseUrl: 'companion/',
  assets: { thinking: { src: 'host-assets/thinking.svg', preload: true } },
  inactivity: { enabled: hostCase === 'inactivity', timeoutMs: 5000 }
};
