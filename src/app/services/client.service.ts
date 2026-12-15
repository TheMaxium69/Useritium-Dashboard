import { inject, Injectable } from '@angular/core';
import { IApiResponse } from '../config/api';
import { TyroUiUserCurrentService } from 'tyrolium-ui';

export type PrestationStatus = 'pending' | 'active' | 'suspended' | 'terminated';
export type ServerStatus     = 'provisioning' | 'active' | 'maintenance' | 'suspended' | 'decommissioned';
export type WebSiteStatus    = 'active' | 'maintenance' | 'suspended' | 'archived';

export interface IDashPrestation {
  id:        number;
  offre:     { id: number; tagName: string; displayName: string; description: string | null } | null;
  status:    PrestationStatus;
  /** 0-100. */
  progress:  number;
  /** En centimes d'euro. */
  price:     number | null;
  startedAt: string;
  endedAt:   string | null;
}

export interface IDashServer {
  id:        number;
  name:      string;
  alias:     string | null;
  hostname:  string | null;
  location:  string | null;
  status:    ServerStatus;
  startedAt: string | null;
  type:      { id: number; abbreviation: string; name: string } | null;
  product:   {
    id: number; tagName: string; displayName: string;
    cpuCores: number | null; ramMb: number | null; storageGb: number | null;
  } | null;
}

export interface IDashWebSite {
  id:          number;
  domainName:  string;
  name:        string;
  description: string | null;
  status:      WebSiteStatus;
  registrar:   string | null;
  /** Échéance du DOMAINE (indépendante du certificat). */
  domainExpiresAt: string | null;
  /** Négatif = déjà expiré. */
  daysUntilExpiry: number | null;
  autoRenew:       boolean;
  /** Échéance du CERTIFICAT SSL. */
  sslExpiresAt:       string | null;
  sslDaysUntilExpiry: number | null;
  sslAutoRenew:       boolean;
  sslProvider:        string | null;
  /** offre = nom affiché de l'offre ; prestation toujours au même compte. */
  prestation: { id: number; offre: string } | null;
}

/** En dessous (en jours), une échéance de domaine ou de certificat passe en alerte. */
export const EXPIRY_WARNING_DAYS = 30;

/** Limite max de l'API par page. */
const PAGE_LIMIT = 100;

/**
 * Prestations et serveurs du compte connecté.
 * Le serveur filtre lui-même sur le compte du token : aucun id utilisateur n'est envoyé.
 */
@Injectable({ providedIn: 'root' })
export class ClientService {
  private readonly auth = inject(TyroUiUserCurrentService);

  getPrestations(status?: PrestationStatus) {
    return this.getAll<IDashPrestation>('/useritium/dashboard/get-all-my-prestation', status);
  }

  getServers(status?: ServerStatus) {
    return this.getAll<IDashServer>('/useritium/dashboard/get-all-my-server', status);
  }

  getWebSites(status?: WebSiteStatus) {
    return this.getAll<IDashWebSite>('/useritium/dashboard/get-all-my-web-site', status);
  }

  /**
   * Un client a peu de ressources : on charge toutes les pages,
   * le tableau pagine ensuite côté navigateur.
   */
  private async getAll<T>(path: string, status?: string): Promise<IApiResponse<T[]>> {
    const items: T[] = [];
    for (let page = 1; ; page++) {
      const query = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
      if (status) query.set('status', status);
      const res = await this.auth.request<T[]>(`${path}?${query}`);
      if (!res.success) return res;
      items.push(...(res.data ?? []));
      if (page >= (res.meta?.pagination?.pages ?? 1)) return { ...res, data: items };
    }
  }
}

/** 5000 → « 50,00 € » (prix en centimes, toujours en euro). */
export function formatPrice(cents: number | null, lang: string): string {
  if (cents === null) return '—';
  return new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

export function formatDate(iso: string | null, lang: string): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'medium' }).format(new Date(iso));
}
