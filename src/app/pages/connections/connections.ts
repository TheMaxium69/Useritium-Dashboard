import { Component, inject, OnInit, signal } from '@angular/core';
import {
  TyroUiAlert, TyroUiBentoCard, TyroUiButton, TyroUiChip, TyroUiConfirmService, TyroUiLangService,
  TyroUiPageHeader, TyroUiSkeleton, TyroUiSnackbarService,
} from 'tyrolium-ui';
import { apiErrorMessage } from '../../config/api';
import { formatDate } from '../../services/client.service';
import { IMyConnection, OAuthService } from '../../services/oauth.service';

@Component({
  selector: 'page-connections',
  imports: [TyroUiPageHeader, TyroUiBentoCard, TyroUiButton, TyroUiChip, TyroUiAlert, TyroUiSkeleton],
  templateUrl: './connections.html',
  styleUrl: './connections.css',
})
export class Connections implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly oauth    = inject(OAuthService);
  private readonly confirm  = inject(TyroUiConfirmService);
  private readonly snackbar = inject(TyroUiSnackbarService);

  readonly loading     = signal(true);
  readonly error       = signal<string | null>(null);
  readonly connections = signal<IMyConnection[]>([]);
  readonly revokingId  = signal<number | null>(null);

  readonly formatDate = formatDate;

  ngOnInit() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    const res = await this.oauth.getMyConnections();
    if (res.success) {
      this.connections.set(res.data ?? []);
    } else {
      this.error.set(apiErrorMessage(
        res,
        this.lang() === 'en' ? 'Unable to load your connected apps.' : 'Impossible de charger tes connexions externes.',
      ));
    }
    this.loading.set(false);
  }

  async revoke(conn: IMyConnection) {
    const en   = this.lang() === 'en';
    const name = conn.client?.name ?? (en ? 'this application' : 'cette application');
    const ok   = await this.confirm.confirm({
      title:        en ? 'Revoke access?' : 'Révoquer l\'accès ?',
      message:      en
        ? `${name} will immediately lose access to your Useritium account.`
        : `${name} perdra immédiatement l'accès à ton compte Useritium.`,
      icon:         'ri-link-unlink',
      confirmLabel: en ? 'Revoke' : 'Révoquer',
      cancelLabel:  en ? 'Cancel' : 'Annuler',
      type:         'danger',
    });
    if (!ok) return;

    this.revokingId.set(conn.id);
    try {
      const res = await this.oauth.revokeConnection(conn.id);
      if (res.success) {
        this.connections.update(list => list.filter(item => item.id !== conn.id));
        this.snackbar.show({ type: 'success', message: en ? 'Access revoked.' : 'Connexion externe révoquée.' });
      } else {
        this.snackbar.show({ type: 'danger', message: apiErrorMessage(res, en ? 'Revocation failed.' : 'Impossible de révoquer cet accès.') });
      }
    } finally {
      this.revokingId.set(null);
    }
  }
}
