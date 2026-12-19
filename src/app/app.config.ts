import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideAssistant } from '@pim-software/web-pet';

const query = new URLSearchParams(globalThis.location?.search);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    ...provideAssistant({
      draggable: 'right-edge',
      persistence: query.has('widget') || query.has('example'),
      wakeOn: query.get('example') === 'emotions' ? 'assistant' : 'page'
    })
  ]
};
