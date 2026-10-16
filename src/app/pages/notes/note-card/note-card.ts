import { Component, computed, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { TyroUiLangService } from 'tyrolium-ui';
import { INote, NoteColor } from '../../../services/note.service';
import { ColorPalette } from '../../../shared/color-palette/color-palette';

/** Cases visibles sur la carte avant « + n ». */
const ITEMS_PREVIEW = 8;

export type NoteCardAction = 'pin' | 'archive' | 'unarchive' | 'trash' | 'restore' | 'forever';

/** Aperçu d'une note dans la grille ; un clic ouvre l'éditeur. */
@Component({
  selector: 'app-note-card',
  imports: [ColorPalette],
  templateUrl: './note-card.html',
  styleUrls: ['../../../shared/note-colors.css', './note-card.css'],
})
export class NoteCard {
  readonly lang = inject(TyroUiLangService).lang;

  @Input({ required: true }) set note(n: INote) { this.n.set(n); }
  @Output() opened  = new EventEmitter<void>();
  @Output() action  = new EventEmitter<NoteCardAction>();
  @Output() color   = new EventEmitter<NoteColor>();
  /** Case cochée / décochée directement depuis la carte (index réel). */
  @Output() toggled = new EventEmitter<number>();

  readonly n = signal<INote>(null!);
  readonly paletteOpen = signal(false);

  readonly trashed = computed(() => !!this.n().trashedAt);
  readonly visibleItems = computed(() => this.n().items
    .map((item, index) => ({ item, index }))
    .filter(e => !e.item.checked)
    .slice(0, ITEMS_PREVIEW));
  readonly moreUnchecked = computed(() => this.n().items.filter(i => !i.checked).length - this.visibleItems().length);
  readonly checkedCount  = computed(() => this.n().items.filter(i => i.checked).length);
  readonly isEmpty = computed(() => { const n = this.n(); return !n.title && !n.content && !n.items.length; });

  purge(): string {
    const at = this.n().purgeAt;
    if (!at) return '';
    return new Intl.DateTimeFormat(this.lang() === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'medium' }).format(new Date(at));
  }

  /** Les boutons ne doivent pas ouvrir l'éditeur. */
  act(e: Event, a: NoteCardAction) {
    e.stopPropagation();
    this.action.emit(a);
  }

  togglePalette(e: Event) {
    e.stopPropagation();
    this.paletteOpen.update(o => !o);
  }

  pick(c: NoteColor) {
    this.paletteOpen.set(false);
    this.color.emit(c);
  }

  toggle(e: Event, index: number) {
    e.stopPropagation();
    if (!this.trashed()) this.toggled.emit(index);
  }
}
