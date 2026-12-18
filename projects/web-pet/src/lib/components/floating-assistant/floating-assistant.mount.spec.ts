import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';

import { AssistantController, provideAssistant } from '../../../public-api';
import { FloatingAssistantComponent } from './floating-assistant.component';

it('rechecks position when the host viewport shrinks before the widget mounts', () => {
  vi.stubGlobal('innerWidth', 1280);
  vi.stubGlobal('innerHeight', 720);
  try {
    TestBed.configureTestingModule({
      imports: [FloatingAssistantComponent],
      providers: provideAssistant({ persistence: false })
    });
    const controller = TestBed.inject(AssistantController);
    expect(controller.position()).toEqual({ x: 1144, y: 584 });

    vi.stubGlobal('innerWidth', 375);
    vi.stubGlobal('innerHeight', 667);
    window.dispatchEvent(new Event('resize'));
    TestBed.createComponent(FloatingAssistantComponent).detectChanges();

    expect(controller.position()).toEqual({ x: 239, y: 531 });
  } finally {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  }
});
