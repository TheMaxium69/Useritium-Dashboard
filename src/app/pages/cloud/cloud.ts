import { Component, inject } from '@angular/core';
import { TyroUiLangService, TyroUiPageHeader } from 'tyrolium-ui';
import { ComingSoon } from '../../shared/coming-soon/coming-soon';

/** Cloud : pas encore disponible (en attente de l'API). */
@Component({
  selector: 'page-cloud',
  imports: [TyroUiPageHeader, ComingSoon],
  template: `
    <tyro-ui-page-header [label]="t('Productivity', 'Productivité')" title="Cloud">
      {{ t('Store, sync and share your files.', 'Stockez, synchronisez et partagez vos fichiers.') }}
    </tyro-ui-page-header>
    <app-coming-soon class="page-body" icon="ri-cloud-line" [title]="t('Your Useritium cloud', 'Votre cloud Useritium')"
      [text]="t('Your files, hosted in France and available on all your devices. This space is being prepared.', 'Vos fichiers, hébergés en France et disponibles sur tous vos appareils. Cet espace est en préparation.')">
    </app-coming-soon>
  `,
  styles: [`.page-body { display: block; margin-top: 1rem; }`],
})
export class Cloud {
  readonly lang = inject(TyroUiLangService).lang;
  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }
}
