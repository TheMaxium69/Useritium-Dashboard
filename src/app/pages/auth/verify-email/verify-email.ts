import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TyroUiAuthCard, TyroUiLangService, TyroUiThemeService } from 'tyrolium-ui';
import { apiErrorMessage } from '../../../config/api';
import { AccountService } from '../../../services/account.service';
import { DashAuthService } from '../../../services/dash-auth.service';

/** Lien reçu par email : /verify-email?token=… (token à usage unique). */
@Component({
  selector: 'app-verify-email',
  imports: [RouterLink, TyroUiAuthCard],
  templateUrl: './verify-email.html',
  styleUrl: './verify-email.css',
})
export class VerifyEmail implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  readonly auth = inject(DashAuthService);
  private readonly account = inject(AccountService);
  private readonly theme   = inject(TyroUiThemeService);

  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';

  readonly state   = signal<'loading' | 'success' | 'error'>('loading');
  readonly message = signal('');

  async ngOnInit() {
    if (!this.token) {
      this.state.set('error');
      this.message.set(this.lang() === 'en'
        ? 'This verification link is incomplete.'
        : 'Ce lien de vérification est incomplet.');
      return;
    }

    const res = await this.account.verifyEmail(this.token);
    if (!res.success) {
      this.state.set('error');
      this.message.set(apiErrorMessage(res, this.lang() === 'en' ? 'An error occurred.' : 'Une erreur est survenue.'));
      return;
    }
    this.state.set('success');
    this.message.set(res.message);
    // Email ajouté depuis le compte : le profil affiché doit refléter la vérification.
    if (this.auth.user()) await this.auth.refreshMe();
  }
}
