import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TyroUiAuthCard, TyroUiLangService, TyroUiThemeService } from 'tyrolium-ui';
import { apiErrorMessage, apiFieldErrors, IS_DEV } from '../../../config/api';
import { AccountService, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from '../../../services/account.service';

type Field = 'username' | 'email' | 'password' | 'confirm';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink, TyroUiAuthCard],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly account = inject(AccountService);
  private readonly theme   = inject(TyroUiThemeService);

  readonly IS_DEV = IS_DEV;

  username = '';
  email    = '';
  password = '';
  confirm  = '';
  showPass = false;

  readonly loading     = signal(false);
  readonly error       = signal<string | null>(null);
  readonly fieldErrors = signal<Partial<Record<Field, string>>>({});
  /** Inscription réussie : email à confirmer. */
  readonly done        = signal<{ email: string; devToken?: string } | null>(null);

  async submit(e: Event) {
    e.preventDefault();
    if (this.loading()) return;
    this.error.set(null);

    const errors = this.validate();
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length) return;

    this.loading.set(true);
    const res = await this.account.register(this.username.trim(), this.email.trim(), this.password);
    this.loading.set(false);

    if (!res.success) {
      const byField: Partial<Record<Field, string>> = {};
      for (const err of apiFieldErrors(res)) {
        if (err.field === 'username' || err.field === 'email' || err.field === 'password') byField[err.field] = err.message;
      }
      this.fieldErrors.set(byField);
      if (!Object.keys(byField).length) this.error.set(apiErrorMessage(res, this.t('An error occurred.', 'Une erreur est survenue.')));
      return;
    }

    this.password = '';
    this.confirm  = '';
    this.done.set({ email: this.email.trim(), devToken: res.data?.verificationToken });
  }

  private validate(): Partial<Record<Field, string>> {
    const errors: Partial<Record<Field, string>> = {};
    const username = this.username.trim();
    if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
      errors.username = this.t(
        `The username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters long.`,
        `Le pseudo doit faire entre ${USERNAME_MIN} et ${USERNAME_MAX} caractères.`,
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())) {
      errors.email = this.t('Enter a valid e-mail address.', 'Saisissez une adresse email valide.');
    }
    if (this.password.length < PASSWORD_MIN) {
      errors.password = this.t(
        `At least ${PASSWORD_MIN} characters.`,
        `${PASSWORD_MIN} caractères minimum.`,
      );
    } else if (this.password !== this.confirm) {
      errors.confirm = this.t('Passwords do not match.', 'Les mots de passe ne correspondent pas.');
    }
    return errors;
  }

  private t(en: string, fr: string): string {
    return this.lang() === 'en' ? en : fr;
  }
}
