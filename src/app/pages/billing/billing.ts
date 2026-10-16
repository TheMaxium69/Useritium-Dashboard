import { Component, inject } from '@angular/core';
import { TyroUiBentoCard, TyroUiLangService, TyroUiPageHeader } from 'tyrolium-ui';
import { ComingSoon } from '../../shared/coming-soon/coming-soon';

/** Facturation : moyens de paiement, abonnements et factures (pas encore disponibles). */
@Component({
  selector: 'page-billing',
  imports: [TyroUiPageHeader, TyroUiBentoCard, ComingSoon],
  template: `
    <tyro-ui-page-header [label]="t('Settings', 'Paramètres')" [title]="t('Billing', 'Facturation')">
      {{ t('Your payment methods, subscriptions and invoices in one place.', 'Vos moyens de paiement, abonnements et factures au même endroit.') }}
    </tyro-ui-page-header>

    <div class="bl-grid">
      <tyro-ui-bento-card icon="ri-bank-card-line" [label]="t('Billing', 'Facturation')" [title]="t('Payment methods', 'Moyens de paiement')">
        <app-coming-soon [compact]="true" icon="ri-bank-card-line"
          [text]="t('Save a card or a SEPA mandate to pay your services.', 'Enregistrez une carte ou un mandat SEPA pour régler vos prestations.')"></app-coming-soon>
      </tyro-ui-bento-card>

      <tyro-ui-bento-card icon="ri-repeat-line" [label]="t('Billing', 'Facturation')" [title]="t('Subscriptions', 'Abonnements')">
        <app-coming-soon [compact]="true" icon="ri-repeat-line"
          [text]="t('Follow your recurring services and their renewal dates.', 'Suivez vos services récurrents et leurs dates de renouvellement.')"></app-coming-soon>
      </tyro-ui-bento-card>

      <tyro-ui-bento-card icon="ri-file-list-3-line" [label]="t('Billing', 'Facturation')" [title]="t('Invoices', 'Factures')">
        <app-coming-soon [compact]="true" icon="ri-file-list-3-line"
          [text]="t('Download all your Tyrolium invoices in PDF.', 'Téléchargez toutes vos factures Tyrolium en PDF.')"></app-coming-soon>
      </tyro-ui-bento-card>
    </div>
  `,
  styles: [`
    .bl-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
      gap: 1.5rem;
      margin-top: 1rem;
    }
  `],
})
export class Billing {
  readonly lang = inject(TyroUiLangService).lang;
  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }
}
