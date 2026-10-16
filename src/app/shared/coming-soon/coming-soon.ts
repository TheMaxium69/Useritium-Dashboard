import { Component, inject, Input } from '@angular/core';
import { TyroUiLangService } from 'tyrolium-ui';

/** État « bientôt disponible » d'une page ou d'une section pas encore branchée. */
@Component({
  selector: 'app-coming-soon',
  template: `
    <div class="cs" [class.cs--compact]="compact">
      <span class="cs-icon"><i [class]="icon"></i></span>
      <span class="cs-badge">{{ lang() === 'en' ? 'Coming soon' : 'Bientôt disponible' }}</span>
      @if (title) { <strong class="cs-title">{{ title }}</strong> }
      @if (text) { <p class="cs-text">{{ text }}</p> }
    </div>
  `,
  styleUrl: './coming-soon.css',
})
export class ComingSoon {
  readonly lang = inject(TyroUiLangService).lang;

  @Input() icon = 'ri-time-line';
  @Input() title?: string;
  @Input() text?: string;
  /** Version réduite, pour une section dans une carte. */
  @Input() compact = false;
}
