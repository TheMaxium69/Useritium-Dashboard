import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TyroUiAuthCard, TyroUiLangService, TyroUiThemeService } from 'tyrolium-ui';
import { apiErrorMessage } from '../../../config/api';
import { AccountService, PASSWORD_MIN } from '../../../services/account.service';
import { DashAuthService } from '../../../services/dash-auth.service';

@Component({
  selector: 'app-reset-password',
  imports: [FormsModule, RouterLink, TyroUiAuthCard],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPassword {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly account = inject(AccountService);
  private readonly auth    = inject(DashAuthService);
  private readonly theme   = inject(TyroUiThemeService);

  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';

  password = '';
  confirm  = '';
  showPass = false;

  readonly loading    = signal(false);
  readonly error      = signal<string | null>(null);
  readonly fieldError = signal<string | null>(null);
  readonly done       = signal<string | null>(null);

  async submit(e: Event) {
    e.preventDefault();
    if (this.loading()) return;
    this.error.set(null);
    this.fieldError.set(null);

    if (this.password.length < PASSWORD_MIN) {
      this.fieldError.set(this.t(`At least ${PASSWORD_MIN} characters.`, `${PASSWORD_MIN} caractères minimum.`));
      return;
    }
    if (this.password !== this.confirm) {
      this.fieldError.set(this.t('Passwords do not match.', 'Les mots de passe ne correspondent pas.'));
      return;
    }

    this.loading.set(true);
    const res = await this.account.resetPassword(this.token, this.password);
    this.loading.set(false);

    if (!res.success) {
      this.error.set(apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')));
      return;
    }
    // Toutes les sessions du compte sont invalidées : celle de cet appareil aussi.
    this.auth.logout();
    this.password = '';
    this.confirm  = '';
    this.done.set(res.message);
  }

  private t(en: string, fr: string): string {
    return this.lang() === 'en' ? en : fr;
  }
}
