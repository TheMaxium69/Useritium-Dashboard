import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FAKE_USER, FAKE_PRESTATIONS, FAKE_SERVERS } from '../../data/fake-data';

@Component({
  selector: 'page-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  user        = FAKE_USER;
  prestations = FAKE_PRESTATIONS;
  servers     = FAKE_SERVERS;

  get avatarUrl(): string {
    const letter = (this.user.displayname || this.user.username).charAt(0).toUpperCase();
    return this.user.pp
      ? `https://dashboard.useritium.fr/uploads/pp/${this.user.pp}`
      : `https://tyrolium.fr/generate-pp/?c=183153&l=${letter}`;
  }

  get hasProducts(): boolean {
    return this.prestations.length > 0 || this.servers.length > 0;
  }
}
