import { Component } from '@angular/core';
import { FAKE_LINKED_SERVICES } from '../../../data/fake-data';

@Component({
  selector: 'page-gamenium',
  imports: [],
  templateUrl: './gamenium.html',
  styleUrl: './gamenium.css',
})
export class Gamenium {
  account = FAKE_LINKED_SERVICES.find(s => s.service === 'Gamenium') ?? null;

  stats = [
    { label: 'Jeux possédés',    value: '12',      icon: 'ri-gamepad-line' },
    { label: 'Achievements',     value: '87',      icon: 'ri-award-line' },
    { label: 'Amis',             value: '23',      icon: 'ri-group-line' },
    { label: 'Dernière activité', value: '2025-06-23', icon: 'ri-time-line' },
  ];
}
