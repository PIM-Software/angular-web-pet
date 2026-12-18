import { DOCUMENT } from '@angular/common';
import { inject, InjectionToken } from '@angular/core';
import {
  AssistantAnimationAssetProvider,
  AssistantAssetConfig,
  DefaultAssistantAnimationAssetProvider
} from '@pim-software/web-pet';

export type AssistantExampleCase =
  'custom' | 'lookup' | 'missing' | 'terminal' | 'inactivity' | 'emotions';
export const EXAMPLE_CASES = {
  emotions: {
    title: 'Emociones de la mascota',
    description:
      'Elegí una de las ocho emociones. Si activás movimiento reducido, la mascota muestra la pose fija correspondiente.',
    expected: 'Cada comando actualiza la imagen de la mascota.'
  },
  custom: {
    title: 'Pack estático personalizado',
    description:
      'Thinking usa una imagen SVG del host. Las demás emociones conservan el pack aprobado.',
    expected:
      'Pensar muestra la imagen personalizada; confirmar vuelve a reposo después de 1,8 segundos.'
  },
  lookup: {
    title: 'Emoción sin configuración',
    description: 'El provider del host no devuelve una imagen para Thinking.',
    expected: 'Pensar mantiene la emoción solicitada y muestra la imagen de reposo.'
  },
  missing: {
    title: 'Imagen inexistente',
    description:
      'Thinking apunta a una ruta ausente. Su precarga y su carga visible reciben un error real.',
    expected:
      'La precarga informa un fallo; Pensar recupera la imagen de reposo sin desactivar controles.'
  },
  terminal: {
    title: 'Fallo también de reposo',
    description: 'Las imágenes de Thinking y de reposo apuntan a rutas ausentes.',
    expected: 'El botón muestra «Web» sin imagen rota. Confirmar puede mostrar otra emoción válida.'
  },
  inactivity: {
    title: 'Reposo automático a los 5 segundos',
    description: 'Este ejemplo activa la inactividad. La demo normal la mantiene deshabilitada.',
    expected:
      'Sin actividad durante 5 segundos, reposo pasa a durmiendo. Mover el puntero, tocar o usar el teclado lo despierta. Pensar y la confirmación breve conservan su prioridad.'
  }
} as const;
export const ASSISTANT_EXAMPLE_CASE = new InjectionToken<AssistantExampleCase | null>(
  'Assistant example',
  {
    providedIn: 'root',
    factory: () => readExampleCase(inject(DOCUMENT).defaultView?.location.search ?? '')
  }
);
export function readExampleCase(search: string): AssistantExampleCase | null {
  const key = new URLSearchParams(search).get('example');
  return key === 'custom' ||
    key === 'lookup' ||
    key === 'missing' ||
    key === 'terminal' ||
    key === 'inactivity' ||
    key === 'emotions'
    ? key
    : null;
}
export function createExampleAssets(): AssistantAnimationAssetProvider {
  const mode = inject(ASSISTANT_EXAMPLE_CASE) ?? 'custom';
  if (mode === 'emotions') return new DefaultAssistantAnimationAssetProvider();
  const config: AssistantAssetConfig = { assets: { hover: { preload: false } } };
  if (mode === 'custom')
    config.assets!.thinking = { src: 'assets/demo/host-thinking.svg', preload: true };
  if (mode === 'missing' || mode === 'terminal')
    config.assets!.thinking = { src: 'assets/demo/missing-thinking.webp', preload: true };
  if (mode === 'terminal')
    config.assets!.idle = { src: 'assets/demo/missing-idle.webp', preload: true };
  const provider = new DefaultAssistantAnimationAssetProvider(config);
  return mode === 'lookup'
    ? {
        getAsset: (emotion) => (emotion === 'thinking' ? undefined : provider.getAsset(emotion)),
        getPreloadAssets: () => provider.getPreloadAssets()
      }
    : provider;
}
