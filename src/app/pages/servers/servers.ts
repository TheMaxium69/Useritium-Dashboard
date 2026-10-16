import { Component, inject, OnInit, signal } from '@angular/core';
import {
  ITyroUiDataTableColumn, ITyroUiSelectItem, TyroUiAlert, TyroUiChip, TyroUiChipVariant, TyroUiDataTable,
  TyroUiDataTableColDef, TyroUiLangService, TyroUiPageHeader, TyroUiSelect, TyroUiSkeleton,
} from 'tyrolium-ui';
import { apiErrorMessage } from '../../config/api';
import { ClientService, formatDate, IDashServer, ServerStatus } from '../../services/client.service';

const STATUS: Record<ServerStatus, { fr: string; en: string; variant: TyroUiChipVariant; icon: string }> = {
  provisioning:   { fr: 'En préparation', en: 'Provisioning',   variant: 'warning', icon: 'ri-loader-4-line' },
  active:         { fr: 'En ligne',       en: 'Online',         variant: 'success', icon: 'ri-checkbox-circle-line' },
  maintenance:    { fr: 'Maintenance',    en: 'Maintenance',    variant: 'accent',  icon: 'ri-tools-line' },
  suspended:      { fr: 'Suspendu',       en: 'Suspended',      variant: 'danger',  icon: 'ri-pause-circle-line' },
  decommissioned: { fr: 'Décommissionné', en: 'Decommissioned', variant: 'default', icon: 'ri-archive-line' },
};

@Component({
  selector: 'page-servers',
  imports: [TyroUiPageHeader, TyroUiDataTable, TyroUiDataTableColDef, TyroUiChip, TyroUiSelect, TyroUiSkeleton, TyroUiAlert],
  templateUrl: './servers.html',
  styleUrl: '../prestations/prestations.css',
})
export class Servers implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly client = inject(ClientService);

  readonly loading = signal(true);
  readonly error   = signal<string | null>(null);
  readonly servers = signal<IDashServer[]>([]);
  /** '' = tous les statuts (historique compris). */
  readonly status  = signal<'' | ServerStatus>('');

  readonly formatDate = formatDate;

  readonly columns: ITyroUiDataTableColumn[] = [
    { key: 'name',      label: 'Serveur',      labelEn: 'Server',   sortable: true },
    { key: 'type',      label: 'Type',         labelEn: 'Type' },
    { key: 'product',   label: 'Offre',        labelEn: 'Plan' },
    { key: 'location',  label: 'Localisation', labelEn: 'Location', sortable: true },
    { key: 'status',    label: 'Statut',       labelEn: 'Status',   sortable: true },
    { key: 'startedAt', label: 'Mise en service', labelEn: 'Started', sortable: true },
  ];

  statusItems(): ITyroUiSelectItem[] {
    const en = this.lang() === 'en';
    return [
      { value: '', label: en ? 'All statuses' : 'Tous les statuts', icon: 'ri-list-check' },
      ...(Object.keys(STATUS) as ServerStatus[]).map(s => ({ value: s, label: en ? STATUS[s].en : STATUS[s].fr, icon: STATUS[s].icon })),
    ];
  }

  statusOf(s: ServerStatus) {
    const st = STATUS[s];
    return { label: this.lang() === 'en' ? st.en : st.fr, variant: st.variant, icon: st.icon };
  }

  /** « 4 vCPU · 8 Go RAM · 160 Go » (les valeurs absentes sont omises). */
  specs(p: IDashServer['product']): string {
    if (!p) return '';
    const en = this.lang() === 'en';
    const gb = en ? 'GB' : 'Go';
    return [
      p.cpuCores  !== null ? `${p.cpuCores} vCPU` : null,
      p.ramMb     !== null ? `${+(p.ramMb / 1024).toFixed(1)} ${gb} RAM` : null,
      p.storageGb !== null ? `${p.storageGb} ${gb}` : null,
    ].filter(Boolean).join(' · ');
  }

  ngOnInit() { this.load(); }

  onStatus(value: string) {
    this.status.set(value as '' | ServerStatus);
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    const res = await this.client.getServers(this.status() || undefined);
    if (res.success) this.servers.set(res.data ?? []);
    else this.error.set(apiErrorMessage(res, this.lang() === 'en' ? 'Unable to load your servers.' : 'Impossible de charger vos serveurs.'));
    this.loading.set(false);
  }
}
