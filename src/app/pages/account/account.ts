import { Component, computed, ElementRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  TyroUiAlert, TyroUiAvatar, TyroUiBentoCard, TyroUiButton, TyroUiCheckbox, TyroUiChip, TyroUiConfirmService,
  TyroUiLangService, TyroUiPageHeader, TyroUiSnackbarService, TyroUiTextField,
} from 'tyrolium-ui';
import { apiAsset, apiErrorMessage, IApiResponse, IS_DEV } from '../../config/api';
import { FAKE_LINKED_SERVICES } from '../../data/fake-data';
import {
  AccountService, AVATAR_MAX_BYTES, AVATAR_TYPES, DISPLAY_NAME_MAX, MAX_EMAILS, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN,
} from '../../services/account.service';
import { DashAuthService, IDashEmail } from '../../services/dash-auth.service';

@Component({
  selector: 'page-account',
  imports: [
    RouterLink, TyroUiPageHeader, TyroUiBentoCard, TyroUiButton, TyroUiTextField, TyroUiAlert, TyroUiAvatar,
    TyroUiChip, TyroUiCheckbox,
  ],
  templateUrl: './account.html',
  styleUrl: './account.css',
})
export class Account implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  readonly auth = inject(DashAuthService);
  private readonly account  = inject(AccountService);
  private readonly router   = inject(Router);
  private readonly snackbar = inject(TyroUiSnackbarService);
  private readonly confirm  = inject(TyroUiConfirmService);

  readonly IS_DEV      = IS_DEV;
  readonly MAX_EMAILS  = MAX_EMAILS;
  readonly services    = FAKE_LINKED_SERVICES;

  readonly me     = this.auth.me;
  readonly avatar = computed(() => apiAsset(this.me()?.pp));
  /** Règle d'affichage : nom affiché, sinon pseudo. */
  readonly name   = computed(() => { const m = this.me(); return m ? (m.displayName || m.username) : ''; });
  /** Action en cours (désactive tous les boutons). */
  readonly busy   = signal(false);
  /** Compte interne : suppression refusée par l'API (inconnu tant que la carte n'est pas chargée). */
  readonly isInterne = signal(false);

  @ViewChild('avatarInput') avatarInput?: ElementRef<HTMLInputElement>;

  /* ─── Formulaires ────────────────────────────────────── */
  readonly avatarError = signal<string | null>(null);

  readonly editingDisplayName = signal(false);
  readonly displayNameError   = signal<string | null>(null);
  newDisplayName = '';

  readonly editingUsername = signal(false);
  readonly usernameError   = signal<string | null>(null);
  newUsername      = '';
  usernamePassword = '';

  readonly emailError = signal<string | null>(null);
  /** Hors prod : token du lien de vérification du dernier email ajouté. */
  readonly devEmailToken = signal<{ email: string; token: string } | null>(null);
  newEmail = '';

  readonly passwordError = signal<string | null>(null);
  currentPassword = '';
  newPassword     = '';
  confirmPassword = '';

  readonly deleteError = signal<string | null>(null);
  deletePassword   = '';
  deleteUnderstood = false;

  async ngOnInit() {
    const me = this.me();
    if (!me) return;
    const res = await this.auth.request<{ type: 'public' | 'interne' }>(`/useritium/dashboard/get-user-card/${me.id}`);
    if (res.success && res.data) this.isInterne.set(res.data.type === 'interne');
  }

  /* ─── Photo ──────────────────────────────────────────── */

  pickAvatar() {
    this.avatarInput?.nativeElement.click();
  }

  async onAvatarSelected(e: Event) {
    const input = e.target as HTMLInputElement;
    const file  = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.avatarError.set(null);

    if (!AVATAR_TYPES.includes(file.type)) {
      this.avatarError.set(this.t('Accepted formats: JPEG, PNG or WebP.', 'Formats acceptés : JPEG, PNG ou WebP.'));
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      this.avatarError.set(this.t('The picture must not exceed 2 MB.', 'La photo ne doit pas dépasser 2 Mo.'));
      return;
    }

    await this.run(() => this.account.uploadAvatar(file), this.avatarError,
      this.t('Profile picture updated.', 'Photo de profil mise à jour.'));
  }

  async removeAvatar() {
    const ok = await this.confirm.confirm({
      title:        this.t('Remove the picture?', 'Retirer la photo ?'),
      message:      this.t('Your default avatar will be shown instead.', 'Votre avatar par défaut sera affiché à la place.'),
      icon:         'ri-image-close-line',
      confirmLabel: this.t('Remove', 'Retirer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;
    this.avatarError.set(null);
    await this.run(() => this.account.deletePp(), this.avatarError,
      this.t('Profile picture removed.', 'Photo de profil retirée.'));
  }

  /* ─── Nom affiché ────────────────────────────────────── */

  startEditDisplayName() {
    this.newDisplayName = this.me()?.displayName ?? '';
    this.displayNameError.set(null);
    this.editingDisplayName.set(true);
  }

  async saveDisplayName(e: Event) {
    e.preventDefault();
    const value = this.newDisplayName.trim();
    if (value.length > DISPLAY_NAME_MAX) {
      this.displayNameError.set(this.t(`${DISPLAY_NAME_MAX} characters maximum.`, `${DISPLAY_NAME_MAX} caractères maximum.`));
      return;
    }
    const ok = await this.run(() => this.account.updateDisplayName(value || null), this.displayNameError,
      this.t('Display name updated.', 'Nom affiché mis à jour.'));
    if (ok) this.editingDisplayName.set(false);
  }

  /* ─── Pseudo ─────────────────────────────────────────── */

  startEditUsername() {
    this.newUsername      = this.me()?.username ?? '';
    this.usernamePassword = '';
    this.usernameError.set(null);
    this.editingUsername.set(true);
  }

  async saveUsername(e: Event) {
    e.preventDefault();
    const username = this.newUsername.trim();
    if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
      this.usernameError.set(this.t(
        `The username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters long.`,
        `Le pseudo doit faire entre ${USERNAME_MIN} et ${USERNAME_MAX} caractères.`,
      ));
      return;
    }
    if (!this.usernamePassword) {
      this.usernameError.set(this.t('Enter your current password.', 'Saisissez votre mot de passe actuel.'));
      return;
    }
    const confirmed = await this.confirm.confirm({
      title:        this.t('Change your username?', 'Changer de pseudo ?'),
      message:      this.t(
        'Your other devices will be signed out. You will sign in with the new username.',
        'Vos autres appareils seront déconnectés. Vous vous connecterez avec le nouveau pseudo.',
      ),
      icon:         'ri-at-line',
      confirmLabel: this.t('Change', 'Changer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
    });
    if (!confirmed) return;

    const ok = await this.run(() => this.account.updateUsername(username, this.usernamePassword), this.usernameError,
      this.t('Username updated.', 'Pseudo mis à jour.'));
    this.usernamePassword = '';
    if (ok) this.editingUsername.set(false);
  }

  /* ─── Emails ─────────────────────────────────────────── */

  /** Email par défaut : à remplacer d'abord ; dernier email : impossible à supprimer. */
  canDeleteEmail(email: IDashEmail): boolean {
    return !email.isDefault && (this.me()?.emails.length ?? 0) > 1;
  }

  async addEmail(e: Event) {
    e.preventDefault();
    const email = this.newEmail.trim();
    if (!email) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.emailError.set(this.t('Enter a valid e-mail address.', 'Saisissez une adresse email valide.'));
      return;
    }
    this.emailError.set(null);
    this.busy.set(true);
    const res = await this.account.addEmail(email);
    this.busy.set(false);
    if (!res.success) {
      this.emailError.set(apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')));
      return;
    }
    this.newEmail = '';
    const token = res.data?.verificationToken;
    this.devEmailToken.set(IS_DEV && token ? { email, token } : null);
    this.snackbar.show({
      type:    'success',
      icon:    'ri-mail-send-line',
      message: this.t('E-mail added: confirm it with the link you received.', 'Email ajouté : confirmez-le avec le lien reçu.'),
    });
  }

  async setDefaultEmail(email: IDashEmail) {
    this.emailError.set(null);
    await this.run(() => this.account.setDefaultEmail(email.id), this.emailError,
      this.t('Default e-mail updated.', 'Email par défaut mis à jour.'));
  }

  async deleteEmail(email: IDashEmail) {
    const ok = await this.confirm.confirm({
      title:        this.t('Remove this e-mail?', 'Supprimer cet email ?'),
      message:      email.email,
      icon:         'ri-delete-bin-line',
      confirmLabel: this.t('Remove', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;
    this.emailError.set(null);
    if (this.devEmailToken()?.email === email.email) this.devEmailToken.set(null);
    await this.run(() => this.account.deleteEmail(email.id), this.emailError,
      this.t('E-mail removed.', 'Email supprimé.'));
  }

  /* ─── Mot de passe ───────────────────────────────────── */

  async savePassword(e: Event) {
    e.preventDefault();
    this.passwordError.set(null);
    if (!this.currentPassword) {
      this.passwordError.set(this.t('Enter your current password.', 'Saisissez votre mot de passe actuel.'));
      return;
    }
    if (this.newPassword.length < PASSWORD_MIN) {
      this.passwordError.set(this.t(
        `The new password must be at least ${PASSWORD_MIN} characters long.`,
        `Le nouveau mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`,
      ));
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.passwordError.set(this.t('Passwords do not match.', 'Les mots de passe ne correspondent pas.'));
      return;
    }
    const confirmed = await this.confirm.confirm({
      title:        this.t('Change your password?', 'Changer de mot de passe ?'),
      message:      this.t(
        'All your devices will be signed out, including this one.',
        'Tous vos appareils seront déconnectés, y compris celui-ci.',
      ),
      icon:         'ri-lock-password-line',
      confirmLabel: this.t('Change', 'Changer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
    });
    if (!confirmed) return;

    this.busy.set(true);
    const res = await this.account.updatePassword(this.currentPassword, this.newPassword);
    this.busy.set(false);
    this.currentPassword = '';
    if (!res.success) {
      this.passwordError.set(apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')));
      return;
    }
    // Toutes les sessions sont invalidées et aucun nouveau token n'est renvoyé.
    this.auth.logout(this.t('Password changed, please sign in again.', 'Mot de passe modifié, reconnectez-vous.'));
    this.router.navigateByUrl('/');
  }

  /* ─── Sessions ───────────────────────────────────────── */

  async logoutAllDevices() {
    const ok = await this.confirm.confirm({
      title:        this.t('Sign out everywhere?', 'Déconnecter tous les appareils ?'),
      message:      this.t(
        'Every session of your account will be closed, including this one.',
        'Toutes les sessions de votre compte seront fermées, y compris celle-ci.',
      ),
      icon:         'ri-logout-box-r-line',
      confirmLabel: this.t('Sign out', 'Déconnecter'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;
    this.busy.set(true);
    const res = await this.account.logoutAllDevices();
    this.busy.set(false);
    if (!res.success) {
      this.snackbar.show({ type: 'danger', message: apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')) });
      return;
    }
    this.auth.logout(this.t('All your devices have been signed out.', 'Tous vos appareils ont été déconnectés.'));
    this.router.navigateByUrl('/');
  }

  /* ─── Suppression du compte ──────────────────────────── */

  async deleteAccount(e: Event) {
    e.preventDefault();
    this.deleteError.set(null);
    if (!this.deletePassword || !this.deleteUnderstood) return;
    const ok = await this.confirm.confirm({
      title:        this.t('Delete your account permanently?', 'Supprimer définitivement votre compte ?'),
      message:      this.t(
        'Your account, e-mails and picture will be erased. This cannot be undone.',
        'Votre compte, vos emails et votre photo seront effacés. C\'est irréversible.',
      ),
      icon:         'ri-delete-bin-2-line',
      confirmLabel: this.t('Delete my account', 'Supprimer mon compte'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;

    this.busy.set(true);
    const res = await this.account.deleteAccount(this.deletePassword);
    this.busy.set(false);
    this.deletePassword = '';
    if (!res.success) {
      this.deleteError.set(apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')));
      return;
    }
    this.auth.logout(res.message || this.t('Account permanently deleted.', 'Compte supprimé définitivement.'));
    this.router.navigateByUrl('/');
  }

  /* ─── Utilitaires ────────────────────────────────────── */

  date(iso: string | null): string {
    return iso ? new Date(iso).toLocaleDateString(this.lang() === 'en' ? 'en-GB' : 'fr-FR') : '';
  }

  /** Lance une action ; en échec, affiche le message de l'API dans `error`, sinon un snackbar. */
  private async run(action: () => Promise<IApiResponse<unknown>>, error: { set(v: string | null): void }, success: string): Promise<boolean> {
    this.busy.set(true);
    const res = await action();
    this.busy.set(false);
    if (!res.success) {
      error.set(apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')));
      return false;
    }
    this.snackbar.show({ type: 'success', icon: 'ri-check-line', message: success });
    return true;
  }

  private t(en: string, fr: string): string {
    return this.lang() === 'en' ? en : fr;
  }
}
