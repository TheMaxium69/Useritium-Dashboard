import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { TyroUiLangService } from 'tyrolium-ui';
import { NOTE_COLORS, NoteColor } from '../../services/note.service';

const NAMES: Record<NoteColor, [string, string]> = {
  default:  ['Par défaut', 'Default'],
  red:      ['Rouge', 'Red'],
  orange:   ['Orange', 'Orange'],
  yellow:   ['Jaune', 'Yellow'],
  green:    ['Vert', 'Green'],
  teal:     ['Turquoise', 'Teal'],
  blue:     ['Bleu', 'Blue'],
  darkblue: ['Bleu foncé', 'Dark blue'],
  purple:   ['Violet', 'Purple'],
  pink:     ['Rose', 'Pink'],
  brown:    ['Marron', 'Brown'],
  gray:     ['Gris', 'Gray'],
};

/** Pastilles de couleur (palette Keep, partagée par les notes, les tâches et les projets). */
@Component({
  selector: 'app-color-palette',
  template: `
    <div class="np-grid" role="listbox" [attr.aria-label]="lang() === 'en' ? 'Background colour' : 'Couleur de fond'">
      @for (c of colors; track c) {
        <button type="button" class="np-dot" [class]="'np-dot nt-c-' + c" [class.is-selected]="c === value"
                [attr.title]="name(c)" [attr.aria-label]="name(c)" [attr.aria-selected]="c === value"
                (click)="picked.emit(c)">
          @if (c === 'default') { <i class="ri-drop-line"></i> }
          @if (c === value) { <i class="ri-check-line np-check"></i> }
        </button>
      }
    </div>
  `,
  styleUrls: ['../note-colors.css', './color-palette.css'],
})
export class ColorPalette {
  readonly lang = inject(TyroUiLangService).lang;
  readonly colors = NOTE_COLORS;

  @Input() value: NoteColor = 'default';
  @Output() picked = new EventEmitter<NoteColor>();

  name(c: NoteColor) { return NAMES[c][this.lang() === 'en' ? 1 : 0]; }
}
