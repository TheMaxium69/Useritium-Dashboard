import { Component } from '@angular/core';
import { FAKE_SERVERS } from '../../../data/fake-data';

@Component({
  selector: 'page-servers',
  imports: [],
  templateUrl: './servers.html',
  styleUrl: './servers.css',
})
export class Servers {
  servers = FAKE_SERVERS;

  statusLabel(status: string): string {
    return { online: 'En ligne', offline: 'Hors ligne', maintenance: 'Maintenance' }[status] ?? status;
  }
}
