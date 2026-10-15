import { Component } from '@angular/core';
import { FAKE_PRESTATIONS } from '../../../data/fake-data';

@Component({
  selector: 'page-prestations',
  imports: [],
  templateUrl: './prestations.html',
  styleUrl: './prestations.css',
})
export class Prestations {
  prestations = FAKE_PRESTATIONS;

  statusLabel(status: string): string {
    return { active: 'Actif', pending: 'En attente', expired: 'Expiré' }[status] ?? status;
  }
}
