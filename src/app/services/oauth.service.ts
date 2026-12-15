import { inject, Injectable } from '@angular/core';
import { TyroUiUserCurrentService } from 'tyrolium-ui';

export interface IOAuthScopeInfo {
  name:  string;
  label: string;
}

export interface IOAuthClientSummary {
  clientId:     string;
  name:         string;
  description:  string | null;
  logoUrl:      string | null;
  websiteUrl:   string | null;
  isFirstParty: boolean;
}

export interface IOAuthAuthorizeInfo {
  client:            IOAuthClientSummary;
  redirectUri:       string;
  scopes:            IOAuthScopeInfo[];
  alreadyAuthorized: boolean;
}

export interface IMyConnection {
  id:           number;
  client:       IOAuthClientSummary | null;
  scopes:       IOAuthScopeInfo[];
  authorizedAt: string;
  lastUsedAt:   string;
}

export interface IOAuthApprovePayload {
  clientId:             string;
  redirectUri:          string;
  scope?:               string | null;
  state?:               string | null;
  codeChallenge?:       string | null;
  codeChallengeMethod?: string | null;
}

/** Consentement OAuth2 et gestion des « Connexions externes » du compte connecté. */
@Injectable({ providedIn: 'root' })
export class OAuthService {
  private readonly auth = inject(TyroUiUserCurrentService);

  getAuthorizeInfo(clientId: string, redirectUri: string, scope: string | null) {
    const params = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri });
    if (scope) params.set('scope', scope);
    return this.auth.request<IOAuthAuthorizeInfo>(`/useritium/oauth/get-authorize-info?${params}`);
  }

  approve(payload: IOAuthApprovePayload) {
    return this.auth.request<{ redirectUrl: string }>('/useritium/oauth/post-approve', {
      method: 'POST',
      body:   JSON.stringify(payload),
    });
  }

  getMyConnections() {
    return this.auth.request<IMyConnection[]>('/useritium/dashboard/get-all-my-connection');
  }

  revokeConnection(id: number) {
    return this.auth.request<null>(`/useritium/dashboard/delete-my-connection/${id}`, {
      method: 'DELETE',
    });
  }
}
