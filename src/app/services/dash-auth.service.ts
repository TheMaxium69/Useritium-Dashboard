import { computed, inject, Injectable, signal } from '@angular/core';
import { ITyroUiUser, TyroUiLangService } from 'tyrolium-ui';
import { API_URL, IApiResponse } from '../config/api';

const TOKEN_KEY = 'useritium-dashboard-token';

export interface IDashEmail {
  id:         number;
  email:      string;
  isDefault:  boolean;
  isVerified: boolean;
  verifiedAt: string | null;
  createdAt:  string;
}

/** Compte connecté (GET /useritium/account/get-me). */
export interface IDashMe {
  id:          number;
  username:    string;
  /** null si vide → afficher le username. */
  displayName: string | null;
  /** Chemin relatif à API_URL, ou null. */
  pp:          string | null;
  emails:      IDashEmail[];
}

interface IJwtPayload {
  username: string;
  exp:      number;
}

type DashAuthError = 'credentials' | 'network' | 'expired' | 'unknown';

/**
 * Auth du Dashboard sur tyrolium-api (Useritium v3, JWT d'1 h sans refresh).
 *
 * Fournie à la place de TyroUiAuthService (voir app.config.ts) : elle en reprend
 * l'API publique (user, loading, error, modal*, login, logout, getToken) pour que
 * les composants tyrolium-ui (dashboard layout) fonctionnent tels quels.
 * Panel public : aucun filtre sur le niveau d'accès, tout compte Useritium y entre.
 */
@Injectable({ providedIn: 'root' })
export class DashAuthService {
  private readonly lang = inject(TyroUiLangService).lang;

  readonly user      = signal<ITyroUiUser | null>(null);
  readonly me        = signal<IDashMe | null>(null);
  readonly loading   = signal(false);
  /** false tant que la session stockée n'a pas été vérifiée auprès de l'API. */
  readonly ready     = signal(false);
  readonly modalOpen = signal(false);
  readonly modalTab  = signal<'login' | 'register'>('login');

  private readonly errorKey = signal<DashAuthError | null>(null);
  /** Message renvoyé par l'API au login (identifiants, email non vérifié, compte suspendu). */
  private readonly rawError = signal<string | null>(null);
  /** Message d'erreur de connexion, suit la langue courante. */
  readonly error = computed(() => {
    const key = this.errorKey();
    return key ? this.translateError(key) : null;
  });

  /** Message affiché sur l'écran de connexion après une déconnexion voulue (mot de passe modifié…). */
  readonly notice = signal<string | null>(null);

  private expiryTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.restoreSession();
  }

  /* ─── API compatible TyroUiAuthService ───────────────── */

  /** Pas de modal : la page de connexion s'affiche dès qu'il n'y a pas de session. */
  openModal(_tab: 'login' | 'register' = 'login') {}
  closeModal() {}

  async login(identifier: string, password: string): Promise<void> {
    this.loading.set(true);
    this.errorKey.set(null);
    this.rawError.set(null);
    this.notice.set(null);
    try {
      const body = await this.publicPost<{ token: string }>('/useritium/account/post-login', { identifier, password });

      if (!body.success || !body.data?.token) {
        if (body.code === 0) {
          this.errorKey.set('network');
        } else {
          this.rawError.set(body.message || null);
          this.errorKey.set('credentials');
        }
        return;
      }

      const ok = await this.openSession(body.data.token);
      if (!ok && !this.errorKey()) this.errorKey.set('unknown');
    } finally {
      this.loading.set(false);
    }
  }

  /** Déconnexion simple : le token est seulement effacé côté front. */
  logout(notice: string | null = null) {
    this.clearSession();
    this.errorKey.set(null);
    this.notice.set(notice);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  /* ─── Requêtes ───────────────────────────────────────── */

  /**
   * fetch authentifié vers tyrolium-api ; un 401 ferme la session (token expiré, révoqué, compte suspendu).
   * Un 403 ne déconnecte pas (ex. « Mot de passe incorrect. » au changement de pseudo).
   * Erreur réseau → réponse en échec avec code 0.
   */
  async request<T>(path: string, init: RequestInit = {}): Promise<IApiResponse<T>> {
    const token = this.getToken();
    // FormData : le navigateur pose lui-même le Content-Type multipart avec sa boundary.
    const json  = !(init.body instanceof FormData);
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
          ...(json ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...init.headers,
        },
      });
    } catch {
      return this.networkFailure<T>();
    }
    const body = await this.parse<T>(res);
    if (res.status === 401 && token) {
      this.clearSession();
      this.errorKey.set('expired');
    }
    return body;
  }

  /** Route publique (inscription, vérification d'email, mot de passe oublié…) : jamais de token. */
  async publicPost<T>(path: string, payload: unknown): Promise<IApiResponse<T>> {
    try {
      const res = await fetch(`${API_URL}${path}`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });
      return await this.parse<T>(res);
    } catch {
      return this.networkFailure<T>();
    }
  }

  /** Relit le profil (après une modification du compte). */
  async refreshMe(): Promise<void> {
    const res = await this.request<IDashMe>('/useritium/account/get-me');
    if (res.success && res.data) this.setMe(res.data, this.getToken() ?? '');
  }

  /** Met à jour le profil exposé sans relire l'API (réponses { id, username, displayName, pp }). */
  patchMe(patch: Partial<IDashMe>) {
    const me = this.me();
    if (me) this.setMe({ ...me, ...patch }, this.getToken() ?? '');
  }

  /**
   * Remplace le token stocké : obligatoire après un changement de pseudo,
   * l'ancien token devenant invalide immédiatement.
   */
  replaceToken(token: string) {
    const payload = this.decodeJwt(token);
    if (!payload) return;
    localStorage.setItem(TOKEN_KEY, token);
    this.scheduleExpiry(payload.exp);
    const me = this.me();
    if (me) this.setMe(me, token);
  }

  /* ─── Session ────────────────────────────────────────── */

  /** Vérifie le token auprès de l'API (get-me) puis ouvre la session. */
  private async openSession(token: string): Promise<boolean> {
    const payload = this.decodeJwt(token);
    if (!payload || payload.exp * 1000 <= Date.now()) {
      this.clearSession();
      this.errorKey.set('expired');
      return false;
    }

    let res: Response;
    try {
      res = await fetch(`${API_URL}/useritium/account/get-me`, { headers: { Authorization: `Bearer ${token}` } });
    } catch {
      this.errorKey.set('network');
      return false;
    }
    const body = await this.parse<IDashMe>(res);

    if (!body.success || !body.data) {
      this.clearSession();
      this.errorKey.set(res.status === 401 ? 'expired' : 'unknown');
      return false;
    }

    localStorage.setItem(TOKEN_KEY, token);
    this.setMe(body.data, token);
    this.errorKey.set(null);
    this.rawError.set(null);
    this.scheduleExpiry(payload.exp);
    return true;
  }

  /**
   * Utilisateur exposé aux composants tyrolium-ui (layout) au format ITyroUiUser.
   * pp volontairement null : le layout préfixe encore les pp au format Useritium v2
   * (dashboard.useritium.fr/uploads/pp/), il affiche donc l'avatar généré à l'initiale.
   */
  private setMe(me: IDashMe, token: string) {
    this.me.set(me);
    this.user.set({
      id:          me.id,
      email:       me.emails.find(e => e.isDefault)?.email ?? me.emails[0]?.email ?? '',
      username:    me.username,
      displayname: me.displayName,
      pp:          null,
      webToken:    token,
    });
  }

  private async restoreSession() {
    const token = this.getToken();
    if (token) {
      await this.openSession(token);
      // Session expirée au rechargement : on revient simplement sur le login, sans message.
      if (this.errorKey() === 'expired') this.errorKey.set(null);
    }
    this.ready.set(true);
  }

  private clearSession() {
    clearTimeout(this.expiryTimer);
    localStorage.removeItem(TOKEN_KEY);
    this.me.set(null);
    this.user.set(null);
  }

  /** Le JWT dure 1 h sans refresh token : déconnexion automatique à l'expiration. */
  private scheduleExpiry(exp: number) {
    clearTimeout(this.expiryTimer);
    this.expiryTimer = setTimeout(() => {
      this.clearSession();
      this.errorKey.set('expired');
    }, exp * 1000 - Date.now());
  }

  private async parse<T>(res: Response): Promise<IApiResponse<T>> {
    return await res.json().catch(() => ({
      success: res.ok, code: res.status, message: '', data: null,
    })) as IApiResponse<T>;
  }

  private networkFailure<T>(): IApiResponse<T> {
    return { success: false, code: 0, message: this.translateError('network'), data: null };
  }

  /** Lecture du JWT pour l'expiration uniquement. */
  private decodeJwt(token: string): IJwtPayload | null {
    try {
      const part  = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(part), c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes)) as IJwtPayload;
    } catch {
      return null;
    }
  }

  private translateError(key: DashAuthError): string {
    const en = this.lang() === 'en';
    switch (key) {
      case 'credentials':
        return this.rawError() ?? (en ? 'Invalid credentials.' : 'Identifiants invalides.');
      case 'network':
        return en
          ? 'Unable to reach Tyrolium API. Please try again later.'
          : 'Impossible de contacter l\'API Tyrolium. Réessayez plus tard.';
      case 'expired':
        return en
          ? 'Your session has expired, please sign in again.'
          : 'Votre session a expiré, veuillez vous reconnecter.';
      default:
        return en ? 'An error occurred.' : 'Une erreur est survenue.';
    }
  }
}
