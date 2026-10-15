import { Component } from '@angular/core';
import { FAKE_MESSAGES, DashMessage } from '../../../data/fake-data';

@Component({
  selector: 'page-messages',
  imports: [],
  templateUrl: './messages.html',
  styleUrl: './messages.css',
})
export class Messages {
  messages: DashMessage[] = FAKE_MESSAGES;

  get unreadCount(): number {
    return this.messages.filter(m => !m.read).length;
  }
}
