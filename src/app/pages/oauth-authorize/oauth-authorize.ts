import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  TyroUiAlert, TyroUiBentoCard, TyroUiButton, TyroUiChip, TyroUiLangService, TyroUiPageHeader,
  TyroUiSkeleton, TyroUiUserCurrentService,
} from 'tyrolium-ui';
import { apiErrorMessage } from '../../config/api';
import { IOAuthAuthorizeInfo, OAuthService } from '../../services/oauth.service';

@Component({
  selector: 'page-oauth-authorize',
  imports: [TyroUiPageHeader, TyroUiBentoCard, TyroUiButton, TyroUiChip, TyroUiAlert, TyroUiSkeleton],
  templateUrl: './oauth-authorize.html',
  styleUrl: './oauth-authorize.css',
})
export class OAuthAuthorize implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  readonly auth = inject(TyroUiUserCurrentService);
  private readonly route = inject(ActivatedRoute);
  private readonly oauth = inject(OAuthService);

  readonly loading    = signal(true);
  readonly submitting = signal(false);
  readonly error      = signal<string | null>(null);
  readonly info       = signal<IOAuthAuthorizeInfo | null>(null);

  private clientId            = '';
  private redirectUri         = '';
  private scope: string | null = null;
  private state: string | null = null;
  private codeChallenge: string | null = null;
  private codeChallengeMethod: string | null = null;

  async ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    this.clientId            = q.get('client_id') ?? '';
    this.redirectUri         = q.get('redirect_uri') ?? '';
    this.scope               = q.get('scope');
    this.state               = q.get('state');
    this.codeChallenge       = q.get('code_challenge');
    this.codeChallengeMethod = q.get('code_challenge_method');

    if (!this.clientId || !this.redirectUri) {
      this.error.set(
        this.lang() === 'en'
          ? 'Missing client_id or redirect_uri in authorization request.'
          : 'Paramètres client_id ou redirect_uri manquants dans la demande d\'autorisation.',
      );
      this.loading.set(false);
      return;
    }

    const res = await this.oauth.getAuthorizeInfo(this.clientId, this.redirectUri, this.scope);
    if (res.success && res.data) {
      this.info.set(res.data);
    } else {
      this.error.set(apiErrorMessage(
        res,
        this.lang() === 'en' ? 'Invalid OAuth2 authorization request.' : 'Demande d\'autorisation OAuth2 invalide.',
      ));
    }
    this.loading.set(false);
  }

  async approve() {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set(null);
    try {
      const res = await this.oauth.approve({
        clientId:            this.clientId,
        redirectUri:         this.redirectUri,
        scope:               this.scope,
        state:               this.state,
        codeChallenge:       this.codeChallenge,
        codeChallengeMethod: this.codeChallengeMethod,
      });
      if (res.success && res.data?.redirectUrl) {
        window.location.href = res.data.redirectUrl;
        return;
      }
      this.error.set(apiErrorMessage(
        res,
        this.lang() === 'en' ? 'Unable to authorize this application.' : 'Impossible d\'autoriser cette application.',
      ));
    } finally {
      this.submitting.set(false);
    }
  }

  deny() {
    const data = this.info();
    if (!data) return;
    const sep   = data.redirectUri.includes('?') ? '&' : '?';
    const query = new URLSearchParams({ error: 'access_denied' });
    if (this.state) query.set('state', this.state);
    window.location.href = `${data.redirectUri}${sep}${query}`;
  }
}
