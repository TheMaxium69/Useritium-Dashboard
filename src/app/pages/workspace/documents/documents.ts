import { Component } from '@angular/core';
import { FAKE_DOCUMENTS } from '../../../data/fake-data';

@Component({
  selector: 'page-documents',
  imports: [],
  templateUrl: './documents.html',
  styleUrl: './documents.css',
})
export class Documents {
  documents = FAKE_DOCUMENTS;
}
