import { Component } from '@angular/core';
import { FAKE_NOTES } from '../../../data/fake-data';

@Component({
  selector: 'page-notes',
  imports: [],
  templateUrl: './notes.html',
  styleUrl: './notes.css',
})
export class Notes {
  notes = FAKE_NOTES;
}
