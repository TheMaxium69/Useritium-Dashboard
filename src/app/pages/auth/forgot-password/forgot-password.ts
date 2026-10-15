import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TyroUiAuthCard, TyroUiLangService, TyroUiThemeService } from 'tyrolium-ui';
import { apiErrorMessage, IS_DEV } from '../../../config/api';
import { AccountService } from '../../../services/account.service';

@Component({
  selector: 'app-forgot-password',
  imports: [FormsModule, RouterLink, TyroUiAuthCard],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPassword {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly account = inject(AccountService);
  private readonly theme   = inject(TyroUiThemeService);

  readonly IS_DEV = IS_DEV;

  identifier = '';

  readonly loading = signal(false);
  readonly error   = signal<string | null>(null);
  /** Message générique de l'API, identique que le compte existe ou non. */
  readonly sent    = signal<{ message: string; devToken?: string } | null>(null);

  async submit(e: Event) {
    e.preventDefault();
    const identifier = this.identifier.trim();
    if (this.loading() || !identifier) return;
    this.error.set(null);
    this.loading.set(true);
    const res = await this.account.forgotPassword(identifier);
    this.loading.set(false);

    if (!res.success) {
      this.error.set(apiErrorMessage(res, this.lang() === 'en' ? 'An error occurred.' : 'Une erreur est survenue.'));
      return;
    }
    this.sent.set({ message: res.message, devToken: res.data?.resetToken });
  }
}
