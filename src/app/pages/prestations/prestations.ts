import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  ITyroUiSelectItem, TyroUiAlert, TyroUiBentoCard, TyroUiChip, TyroUiChipVariant, TyroUiLangService, TyroUiPageHeader,
  TyroUiProgressBar, TyroUiSelect, TyroUiSkeleton,
} from 'tyrolium-ui';
import { apiErrorMessage } from '../../config/api';
import { ClientService, formatDate, formatPrice, IDashPrestation, PrestationStatus } from '../../services/client.service';

const STATUS: Record<PrestationStatus, { fr: string; en: string; variant: TyroUiChipVariant; icon: string }> = {
  pending:    { fr: 'En attente', en: 'Pending',    variant: 'warning', icon: 'ri-time-line' },
  active:     { fr: 'En cours',   en: 'In progress', variant: 'accent', icon: 'ri-play-circle-line' },
  suspended:  { fr: 'Suspendue',  en: 'Suspended',  variant: 'danger',  icon: 'ri-pause-circle-line' },
  terminated: { fr: 'Terminée',   en: 'Completed',  variant: 'success', icon: 'ri-checkbox-circle-line' },
};

@Component({
  selector: 'page-prestations',
  imports: [TyroUiPageHeader, TyroUiBentoCard, TyroUiChip, TyroUiProgressBar, TyroUiSelect, TyroUiSkeleton, TyroUiAlert],
  templateUrl: './prestations.html',
  styleUrl: './prestations.css',
})
export class Prestations implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly client = inject(ClientService);

  readonly loading     = signal(true);
  readonly error       = signal<string | null>(null);
  readonly prestations = signal<IDashPrestation[]>([]);
  /** '' = tous les statuts (historique compris). */
  readonly status      = signal<'' | PrestationStatus>('');
  /** ?id=… (lien « Prestation liée » d'un site web) : carte mise en avant. */
  readonly focusId     = signal<number | null>(Number(inject(ActivatedRoute).snapshot.queryParamMap.get('id')) || null);

  readonly formatPrice = formatPrice;
  readonly formatDate  = formatDate;

  statusItems(): ITyroUiSelectItem[] {
    const en = this.lang() === 'en';
    return [
      { value: '', label: en ? 'All statuses' : 'Tous les statuts', icon: 'ri-list-check' },
      ...(Object.keys(STATUS) as PrestationStatus[]).map(s => ({ value: s, label: en ? STATUS[s].en : STATUS[s].fr, icon: STATUS[s].icon })),
    ];
  }

  statusOf(s: PrestationStatus) {
    const st = STATUS[s];
    return { label: this.lang() === 'en' ? st.en : st.fr, variant: st.variant, icon: st.icon };
  }

  ngOnInit() { this.load(); }

  onStatus(value: string) {
    this.status.set(value as '' | PrestationStatus);
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    const res = await this.client.getPrestations(this.status() || undefined);
    if (res.success) this.prestations.set(res.data ?? []);
    else this.error.set(apiErrorMessage(res, this.lang() === 'en' ? 'Unable to load your services.' : 'Impossible de charger vos prestations.'));
    this.loading.set(false);
    const id = this.focusId();
    if (id) setTimeout(() => document.getElementById(`prestation-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }
}
