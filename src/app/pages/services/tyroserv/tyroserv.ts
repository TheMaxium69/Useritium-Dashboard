import { Component } from '@angular/core';
import { FAKE_LINKED_SERVICES } from '../../../data/fake-data';

@Component({
  selector: 'page-tyroserv',
  imports: [],
  templateUrl: './tyroserv.html',
  styleUrl: './tyroserv.css',
})
export class Tyroserv {
  account = FAKE_LINKED_SERVICES.find(s => s.service === 'TyroServ') ?? null;

  stats = [
    { label: 'Partie jouées',   value: '1 248', icon: 'ri-sword-line' },
    { label: 'Temps de jeu',    value: '347h',  icon: 'ri-time-line' },
    { label: 'Rang',            value: 'Gold',  icon: 'ri-trophy-line' },
    { label: 'Dernière connexion', value: '2025-06-22', icon: 'ri-login-circle-line' },
  ];
}
