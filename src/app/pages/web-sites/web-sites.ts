import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ITyroUiSelectItem, TyroUiAlert, TyroUiBentoCard, TyroUiChip, TyroUiChipVariant, TyroUiLangService, TyroUiPageHeader,
  TyroUiSelect, TyroUiSkeleton,
} from 'tyrolium-ui';
import { apiErrorMessage } from '../../config/api';
import { ClientService, EXPIRY_WARNING_DAYS, formatDate, IDashWebSite, WebSiteStatus } from '../../services/client.service';

const STATUS: Record<WebSiteStatus, { fr: string; en: string; variant: TyroUiChipVariant; icon: string }> = {
  active:      { fr: 'En ligne',    en: 'Online',      variant: 'success', icon: 'ri-checkbox-circle-line' },
  maintenance: { fr: 'Maintenance', en: 'Maintenance', variant: 'accent',  icon: 'ri-tools-line' },
  suspended:   { fr: 'Suspendu',    en: 'Suspended',   variant: 'danger',  icon: 'ri-pause-circle-line' },
  archived:    { fr: 'Archivé',     en: 'Archived',    variant: 'default', icon: 'ri-archive-line' },
};

@Component({
  selector: 'page-web-sites',
  imports: [RouterLink, TyroUiPageHeader, TyroUiBentoCard, TyroUiChip, TyroUiSelect, TyroUiSkeleton, TyroUiAlert],
  templateUrl: './web-sites.html',
  styleUrls: ['../prestations/prestations.css', './web-sites.css'],
})
export class WebSites implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly client = inject(ClientService);

  readonly loading = signal(true);
  readonly error   = signal<string | null>(null);
  readonly sites   = signal<IDashWebSite[]>([]);
  /** '' = tous les statuts (archivés compris). */
  readonly status  = signal<'' | WebSiteStatus>('');

  readonly formatDate = formatDate;

  statusItems(): ITyroUiSelectItem[] {
    const en = this.lang() === 'en';
    return [
      { value: '', label: en ? 'All statuses' : 'Tous les statuts', icon: 'ri-list-check' },
      ...(Object.keys(STATUS) as WebSiteStatus[]).map(s => ({ value: s, label: en ? STATUS[s].en : STATUS[s].fr, icon: STATUS[s].icon })),
    ];
  }

  statusOf(s: WebSiteStatus) {
    const st = STATUS[s];
    return { label: this.lang() === 'en' ? st.en : st.fr, variant: st.variant, icon: st.icon };
  }

  /** Badge d'échéance (domaine ou certificat) : null si aucune date connue. */
  expiry(days: number | null): { label: string; variant: TyroUiChipVariant; icon: string } | null {
    if (days === null) return null;
    const en = this.lang() === 'en';
    if (days < 0)  return { label: en ? 'Expired' : 'Expiré', variant: 'danger', icon: 'ri-error-warning-line' };
    if (days === 0) return { label: en ? 'Expires today' : 'Expire aujourd\'hui', variant: 'danger', icon: 'ri-error-warning-line' };
    if (days <= EXPIRY_WARNING_DAYS) {
      return { label: en ? `${days} d left` : `Dans ${days} j`, variant: 'warning', icon: 'ri-time-line' };
    }
    return { label: en ? `${days} d left` : `Dans ${days} j`, variant: 'default', icon: 'ri-calendar-line' };
  }

  /** Domaine et certificat : deux échéances indépendantes, affichées sur le même modèle. */
  deadlines(s: IDashWebSite) {
    const en = this.lang() === 'en';
    return [
      {
        key: 'domain', icon: 'ri-earth-line', title: en ? 'Domain name' : 'Nom de domaine',
        date: s.domainExpiresAt, days: s.daysUntilExpiry, autoRenew: s.autoRenew,
        meta: s.registrar ? `${en ? 'Registrar' : 'Registraire'} : ${s.registrar}` : null,
      },
      {
        key: 'ssl', icon: 'ri-lock-line', title: en ? 'SSL certificate' : 'Certificat SSL',
        date: s.sslExpiresAt, days: s.sslDaysUntilExpiry, autoRenew: s.sslAutoRenew,
        meta: s.sslProvider ? `${en ? 'Provider' : 'Fournisseur'} : ${s.sslProvider}` : null,
      },
    ];
  }

  ngOnInit() { this.load(); }

  onStatus(value: string) {
    this.status.set(value as '' | WebSiteStatus);
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    const res = await this.client.getWebSites(this.status() || undefined);
    if (res.success) this.sites.set(res.data ?? []);
    else this.error.set(apiErrorMessage(res, this.lang() === 'en' ? 'Unable to load your websites.' : 'Impossible de charger vos sites web.'));
    this.loading.set(false);
  }
}
