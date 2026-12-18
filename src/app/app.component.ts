import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AssistantAcceptanceExampleComponent } from './demo/assistant-acceptance-example.component';
import { ASSISTANT_EXAMPLE_CASE } from './demo/assistant-example-cases';
import { FloatingAssistantComponent } from '@pim-software/web-pet';

@Component({
  selector: 'pim-root',
  standalone: true,
  imports: [FloatingAssistantComponent, AssistantAcceptanceExampleComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  readonly example = inject(ASSISTANT_EXAMPLE_CASE);
}
