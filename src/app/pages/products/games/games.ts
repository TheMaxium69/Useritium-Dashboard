import { Component } from '@angular/core';
import { FAKE_GAMES } from '../../../data/fake-data';

@Component({
  selector: 'page-games',
  imports: [],
  templateUrl: './games.html',
  styleUrl: './games.css',
})
export class Games {
  games = FAKE_GAMES;
}
