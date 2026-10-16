import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  TyroUiAlert, TyroUiAvatar, TyroUiBentoCard, TyroUiButtonBento, TyroUiChip, TyroUiChipVariant, TyroUiLangService,
  TyroUiProgressBar, TyroUiSkeleton,
} from 'tyrolium-ui';
import { apiAsset } from '../../config/api';
import {
  ClientService, EXPIRY_WARNING_DAYS, formatDate, IDashPrestation, IDashServer, IDashWebSite,
} from '../../services/client.service';
import { DashAuthService } from '../../services/dash-auth.service';

/** Point d'attention affiché dans « À surveiller ». */
interface IHomeAlert {
  icon:    string;
  title:   string;
  detail:  string;
  chip:    string;
  variant: TyroUiChipVariant;
  link:    string;
  /** Tri : le plus urgent d'abord. */
  weight:  number;
}

/** Nombre max de prestations en cours affichées sur l'accueil. */
const ONGOING_MAX = 4;

@Component({
  selector: 'page-home',
  imports: [
    RouterLink, TyroUiAvatar, TyroUiBentoCard, TyroUiButtonBento, TyroUiChip, TyroUiProgressBar, TyroUiSkeleton, TyroUiAlert,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  readonly auth = inject(DashAuthService);
  private readonly client = inject(ClientService);

  readonly me     = this.auth.me;
  readonly avatar = computed(() => apiAsset(this.me()?.pp));
  readonly name   = computed(() => { const m = this.me(); return m ? (m.displayName || m.username) : ''; });
  readonly defaultEmail = computed(() => this.me()?.emails.find(e => e.isDefault) ?? null);

  readonly loading     = signal(true);
  /** Au moins une des trois listes n'a pas pu être chargée. */
  readonly failed      = signal(false);
  readonly prestations = signal<IDashPrestation[]>([]);
  readonly servers     = signal<IDashServer[]>([]);
  readonly sites       = signal<IDashWebSite[]>([]);

  readonly formatDate = formatDate;

  readonly greeting = computed(() => {
    const h  = new Date().getHours();
    const en = this.lang() === 'en';
    if (h >= 18 || h < 5) return en ? 'Good evening' : 'Bonsoir';
    return en ? 'Hello' : 'Bonjour';
  });

  readonly today = computed(() => new Intl.DateTimeFormat(this.lang() === 'en' ? 'en-GB' : 'fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date()));

  /* ─── Chiffres clés (historique exclu) ─────────────── */
  readonly ongoingCount = computed(() => this.prestations().filter(p => p.status === 'active' || p.status === 'pending').length);
  readonly onlineCount  = computed(() => this.servers().filter(s => s.status === 'active').length);
  readonly serverCount  = computed(() => this.servers().filter(s => s.status !== 'decommissioned').length);
  readonly siteCount    = computed(() => this.sites().filter(s => s.status !== 'archived').length);

  /** Prestations en cours puis en attente, les plus avancées d'abord. */
  readonly ongoing = computed(() => this.prestations()
    .filter(p => p.status === 'active' || p.status === 'pending')
    .sort((a, b) => (a.status === b.status ? b.progress - a.progress : a.status === 'active' ? -1 : 1))
    .slice(0, ONGOING_MAX));

  readonly alerts = computed<IHomeAlert[]>(() => {
    const en = this.lang() === 'en';
    const out: IHomeAlert[] = [];

    for (const s of this.sites()) {
      if (s.status === 'archived') continue;
      const deadlines = [
        { days: s.daysUntilExpiry,    auto: s.autoRenew,    icon: 'ri-earth-line', what: en ? 'Domain name' : 'Nom de domaine' },
        { days: s.sslDaysUntilExpiry, auto: s.sslAutoRenew, icon: 'ri-lock-line',  what: en ? 'SSL certificate' : 'Certificat SSL' },
      ];
      for (const d of deadlines) {
        if (d.days === null || d.days > EXPIRY_WARNING_DAYS) continue;
        const expired = d.days < 0;
        out.push({
          icon: d.icon,
          title: s.domainName,
          detail: `${d.what} · ${expired
            ? (en ? 'expired' : 'expiré')
            : d.auto ? (en ? 'auto-renewal on' : 'renouvellement auto') : (en ? 'no auto-renewal' : 'pas de renouvellement auto')}`,
          chip: expired ? (en ? 'Expired' : 'Expiré')
            : d.days === 0 ? (en ? 'Today' : 'Aujourd\'hui')
            : (en ? `${d.days} d` : `${d.days} j`),
          variant: expired || d.days === 0 ? 'danger' : 'warning',
          link: '/web-sites',
          // Expiré, puis sans renouvellement auto, puis le plus proche.
          weight: (expired ? 0 : d.auto ? 2000 : 1000) + Math.max(d.days, 0),
        });
      }
    }

    for (const s of this.servers()) {
      if (s.status !== 'suspended' && s.status !== 'maintenance') continue;
      const suspended = s.status === 'suspended';
      out.push({
        icon: 'ri-server-line',
        title: s.alias || s.name,
        detail: en ? 'Server' : 'Serveur',
        chip: suspended ? (en ? 'Suspended' : 'Suspendu') : 'Maintenance',
        variant: suspended ? 'danger' : 'accent',
        link: '/servers',
        weight: suspended ? 500 : 3000,
      });
    }

    for (const p of this.prestations()) {
      if (p.status !== 'suspended') continue;
      out.push({
        icon: 'ri-briefcase-4-line',
        title: p.offre?.displayName ?? `${en ? 'Service' : 'Prestation'} #${p.id}`,
        detail: en ? 'Service' : 'Prestation',
        chip: en ? 'Suspended' : 'Suspendue',
        variant: 'danger',
        link: '/prestations',
        weight: 500,
      });
    }

    return out.sort((a, b) => a.weight - b.weight);
  });

  async ngOnInit() {
    const [p, s, w] = await Promise.all([
      this.client.getPrestations(), this.client.getServers(), this.client.getWebSites(),
    ]);
    if (p.success) this.prestations.set(p.data ?? []);
    if (s.success) this.servers.set(s.data ?? []);
    if (w.success) this.sites.set(w.data ?? []);
    this.failed.set(!p.success || !s.success || !w.success);
    this.loading.set(false);
  }
}
