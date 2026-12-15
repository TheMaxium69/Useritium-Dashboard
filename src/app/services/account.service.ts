import { inject, Injectable } from '@angular/core';
import { IApiResponse } from '../config/api';
import { ITyroUiUserCurrentEmail, TyroUiUserCurrentService } from 'tyrolium-ui';

/** Réponse des routes de modification du profil. */
export interface IDashProfile {
  id:          number;
  username:    string;
  displayName: string | null;
  pp:          string | null;
}

/** Hors production, l'API renvoie le token du lien envoyé par email (aucun email n'est encore envoyé). */
export interface IDevVerificationToken {
  verificationToken?: string;
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES     = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_EMAILS       = 5;
export const PASSWORD_MIN     = 8;
export const USERNAME_MIN     = 3;
export const USERNAME_MAX     = 180;
export const DISPLAY_NAME_MAX = 100;

/** Routes Useritium v3 du compte (/useritium/account/*). */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly auth = inject(TyroUiUserCurrentService);

  /* ─── Public ─────────────────────────────────────────── */

  register(username: string, email: string, password: string) {
    return this.auth.publicPost<IDashProfile & IDevVerificationToken>(
      '/useritium/account/post-register', { username, email, password },
    );
  }

  verifyEmail(token: string) {
    return this.auth.publicPost<null>('/useritium/account/post-verify-email', { token });
  }

  /** Réponse toujours identique, que le compte existe ou non. */
  forgotPassword(identifier: string) {
    return this.auth.publicPost<{ resetToken?: string } | null>('/useritium/account/post-forgot-password', { identifier });
  }

  /** Invalide toutes les sessions du compte. */
  resetPassword(token: string, newPassword: string) {
    return this.auth.publicPost<null>('/useritium/account/post-reset-password', { token, newPassword });
  }

  /* ─── Profil (connecté) ──────────────────────────────── */

  async updateDisplayName(displayName: string | null): Promise<IApiResponse<IDashProfile>> {
    const res = await this.auth.request<IDashProfile>('/useritium/account/put-update-display-name', {
      method: 'PUT',
      body:   JSON.stringify({ displayName }),
    });
    if (res.success && res.data) this.auth.patchMe(res.data);
    return res;
  }

  async uploadAvatar(file: File): Promise<IApiResponse<IDashProfile>> {
    const form = new FormData();
    form.append('avatar', file);
    const res = await this.auth.request<IDashProfile>('/useritium/account/post-upload-avatar', {
      method: 'POST',
      body:   form,
    });
    if (res.success && res.data) this.auth.patchMe(res.data);
    return res;
  }

  /** L'ancien token devient invalide : le nouveau (data.token) remplace celui stocké. */
  async updateUsername(username: string, password: string): Promise<IApiResponse<IDashProfile & { token: string }>> {
    const res = await this.auth.request<IDashProfile & { token: string }>('/useritium/account/put-update-username', {
      method: 'PUT',
      body:   JSON.stringify({ username, password }),
    });
    if (res.success && res.data) {
      const { token, ...profile } = res.data;
      this.auth.replaceToken(token);
      this.auth.patchMe(profile);
    }
    return res;
  }

  async deletePp(): Promise<IApiResponse<IDashProfile>> {
    const res = await this.auth.request<IDashProfile>('/useritium/account/delete-pp', { method: 'DELETE' });
    if (res.success && res.data) this.auth.patchMe(res.data);
    return res;
  }

  /**
   * Invalide toutes les sessions, y compris celle-ci, sans renvoyer de nouveau token :
   * c'est l'appelant qui ferme la session (avec un message pour l'écran de connexion).
   */
  updatePassword(currentPassword: string, newPassword: string): Promise<IApiResponse<unknown>> {
    return this.auth.request('/useritium/account/put-update-password', {
      method: 'PUT',
      body:   JSON.stringify({ currentPassword, newPassword }),
    });
  }

  /** DÉFINITIF. 403 mot de passe incorrect ou compte interne, 409 services en cours. */
  deleteAccount(password: string): Promise<IApiResponse<unknown>> {
    return this.auth.request('/useritium/account/delete-account', {
      method: 'DELETE',
      body:   JSON.stringify({ password }),
    });
  }

  /* ─── Emails (connecté) ──────────────────────────────── */

  async addEmail(email: string): Promise<IApiResponse<ITyroUiUserCurrentEmail & IDevVerificationToken>> {
    const res = await this.auth.request<ITyroUiUserCurrentEmail & IDevVerificationToken>('/useritium/account/post-add-email', {
      method: 'POST',
      body:   JSON.stringify({ email }),
    });
    if (res.success) await this.auth.refreshMe();
    return res;
  }

  async setDefaultEmail(emailId: number): Promise<IApiResponse<unknown>> {
    const res = await this.auth.request('/useritium/account/post-set-default-email', {
      method: 'POST',
      body:   JSON.stringify({ emailId }),
    });
    if (res.success) await this.auth.refreshMe();
    return res;
  }

  async deleteEmail(id: number): Promise<IApiResponse<unknown>> {
    const res = await this.auth.request(`/useritium/account/delete-email/${id}`, { method: 'DELETE' });
    if (res.success) await this.auth.refreshMe();
    return res;
  }

  /** Invalide tous les tokens du compte, y compris celui-ci : la session est fermée ensuite. */
  logoutAllDevices(): Promise<IApiResponse<unknown>> {
    return this.auth.request('/useritium/account/post-logout-all-devices', { method: 'POST' });
  }
}
