import {
  afterNextRender, AfterViewInit, Component, computed, ElementRef, EventEmitter, HostListener, inject, Injector, input, Input,
  OnInit, Output, signal,
} from '@angular/core';
import { TyroUiCheckbox, TyroUiLangService } from 'tyrolium-ui';
import { apiErrorMessage } from '../../../config/api';
import {
  INoteItem, INoteLabel, INotePatch, NOTE_LIMITS, NoteColor, NoteService, NoteType,
} from '../../../services/note.service';
import { ColorPalette } from '../../../shared/color-palette/color-palette';

/** État éditable d'une note (nouvelle ou existante). */
export interface INoteDraft {
  title:      string;
  content:    string;
  type:       NoteType;
  items:      INoteItem[];
  color:      NoteColor;
  isPinned:   boolean;
  isArchived: boolean;
  labelIds:   number[];
  /** Note existante : dates affichées en pied. */
  updatedAt?: string;
  trashed?:   boolean;
}

export type NoteEditorAction = 'archive' | 'unarchive' | 'trash' | 'restore' | 'forever';

/**
 * Éditeur de note Keep : titre, texte ou liste de cases, couleur, étiquettes, épingle.
 * Chaque modification émet un patch partiel (`changed`) ; la page s'occupe de l'enregistrer.
 */
@Component({
  selector: 'app-note-editor',
  imports: [TyroUiCheckbox, ColorPalette],
  templateUrl: './note-editor.html',
  styleUrls: ['../../../shared/note-colors.css', './note-editor.css'],
})
export class NoteEditor implements OnInit, AfterViewInit {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly notes = inject(NoteService);
  private readonly host  = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  readonly LIMITS = NOTE_LIMITS;

  @Input({ required: true }) draft!: INoteDraft;
  /** Toutes les étiquettes du compte (signal : une étiquette créée doit apparaître aussitôt). */
  readonly labels = input<INoteLabel[]>([]);
  @Input() mode: 'new' | 'edit' = 'edit';
  /** Ferme l'éditeur sur un clic à l'extérieur (zone de création). */
  @Input() closeOnOutside = false;

  @Output() changed      = new EventEmitter<INotePatch>();
  @Output() closed       = new EventEmitter<void>();
  @Output() action       = new EventEmitter<NoteEditorAction>();
  /** Une étiquette a été créée : la page recharge la liste. */
  @Output() labelCreated = new EventEmitter<INoteLabel>();

  readonly title    = signal('');
  readonly content  = signal('');
  readonly type     = signal<NoteType>('text');
  readonly items    = signal<INoteItem[]>([]);
  readonly color    = signal<NoteColor>('default');
  readonly pinned   = signal(false);
  readonly archived = signal(false);
  readonly labelIds = signal<number[]>([]);

  readonly menu         = signal<'color' | 'labels' | null>(null);
  readonly showChecked  = signal(true);
  readonly labelSearch  = signal('');
  readonly labelError   = signal<string | null>(null);

  readonly readonly = computed(() => !!this.draft?.trashed);

  /** Cases avec leur index réel : non cochées puis cochées (comme Keep). */
  readonly unchecked = computed(() => this.items().map((item, index) => ({ item, index })).filter(e => !e.item.checked));
  readonly checked   = computed(() => this.items().map((item, index) => ({ item, index })).filter(e => e.item.checked));

  readonly noteLabels = computed(() => this.labels().filter(l => this.labelIds().includes(l.id)));
  readonly filteredLabels = computed(() => {
    const q = this.labelSearch().trim().toLowerCase();
    return q ? this.labels().filter(l => l.name.toLowerCase().includes(q)) : this.labels();
  });
  readonly canCreateLabel = computed(() => {
    const q = this.labelSearch().trim();
    return !!q && q.length <= NOTE_LIMITS.LABEL_NAME_MAX && !this.labels().some(l => l.name.toLowerCase() === q.toLowerCase());
  });

  ngOnInit() {
    const d = this.draft;
    this.title.set(d.title);
    this.content.set(d.content);
    this.type.set(d.type);
    this.items.set(d.items.map(i => ({ ...i })));
    this.color.set(d.color);
    this.pinned.set(d.isPinned);
    this.archived.set(d.isArchived);
    this.labelIds.set([...d.labelIds]);
  }

  ngAfterViewInit() {
    this.autosizeAll();
    if (this.mode === 'new') {
      setTimeout(() => this.focus(this.type() === 'checklist' ? '.ne-add input' : '.ne-content'));
    }
  }

  /** Brouillon complet (création). */
  snapshot(): INoteDraft {
    return {
      title: this.title(), content: this.content(), type: this.type(), items: this.items(), color: this.color(),
      isPinned: this.pinned(), isArchived: this.archived(), labelIds: this.labelIds(),
    };
  }

  /* ─── Texte ──────────────────────────────────────────── */

  onTitle(e: Event) {
    this.title.set((e.target as HTMLInputElement).value);
    this.changed.emit({ title: this.title() });
  }

  onContent(e: Event) {
    const el = e.target as HTMLTextAreaElement;
    this.autosize(el);
    this.content.set(el.value);
    this.changed.emit({ content: this.content() });
  }

  /** Le type est fixé une fois la note créée : bascule seulement à la création. */
  switchType() {
    if (this.mode !== 'new') return;
    if (this.type() === 'text') {
      const lines = this.content().split('\n').filter(l => l.trim() !== '');
      this.items.set(lines.map(text => ({ text, checked: false })));
      this.type.set('checklist');
    } else {
      this.content.set(this.items().map(i => i.text).filter(t => t.trim()).join('\n'));
      this.items.set([]);
      this.type.set('text');
    }
    setTimeout(() => this.autosizeAll());
  }

  /* ─── Cases ──────────────────────────────────────────── */

  private emitItems() { this.changed.emit({ items: this.items() }); }

  setItemText(index: number, e: Event) {
    const value = (e.target as HTMLInputElement).value;
    this.items.update(list => list.map((it, i) => (i === index ? { ...it, text: value } : it)));
    this.emitItems();
  }

  toggleItem(index: number, checked: boolean) {
    this.items.update(list => list.map((it, i) => (i === index ? { ...it, checked } : it)));
    this.emitItems();
  }

  removeItem(index: number) {
    this.items.update(list => list.filter((_, i) => i !== index));
    this.emitItems();
  }

  /** Entrée : nouvelle case juste après. Retour arrière sur une case vide : la supprime. */
  onItemKey(index: number, e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (this.items().length >= NOTE_LIMITS.ITEMS_MAX) return;
      this.items.update(list => [...list.slice(0, index + 1), { text: '', checked: false }, ...list.slice(index + 1)]);
      this.focusAfterRender(`[data-item="${index + 1}"]`);
    } else if (e.key === 'Backspace' && !(e.target as HTMLInputElement).value) {
      e.preventDefault();
      const prev = this.unchecked().map(u => u.index).filter(i => i < index).pop();
      this.removeItem(index);
      if (prev !== undefined) this.focusAfterRender(`[data-item="${prev}"]`, true);
    }
  }

  /** Taper dans « Élément de liste » crée la case et y place le curseur. */
  onAddItem(e: Event) {
    const input = e.target as HTMLInputElement;
    if (!input.value || this.items().length >= NOTE_LIMITS.ITEMS_MAX) return;
    const text = input.value;
    input.value = '';
    const index = this.items().length;
    this.items.update(list => [...list, { text, checked: false }]);
    this.emitItems();
    this.focusAfterRender(`[data-item="${index}"]`, true);
  }

  /* ─── Barre d'outils ─────────────────────────────────── */

  toggleMenu(menu: 'color' | 'labels') {
    this.menu.update(m => (m === menu ? null : menu));
    this.labelSearch.set('');
    this.labelError.set(null);
  }

  setColor(color: NoteColor) {
    this.color.set(color);
    this.changed.emit({ color });
  }

  togglePin() {
    this.pinned.update(p => !p);
    // Épingler désarchive (comme Keep).
    if (this.pinned()) this.archived.set(false);
    this.changed.emit({ isPinned: this.pinned() });
  }

  toggleLabel(id: number) {
    const has = this.labelIds().includes(id);
    if (!has && this.labelIds().length >= NOTE_LIMITS.LABELS_PER_NOTE) return;
    this.labelIds.update(ids => (has ? ids.filter(x => x !== id) : [...ids, id]));
    this.changed.emit({ labelIds: this.labelIds() });
  }

  async createLabel() {
    const name = this.labelSearch().trim();
    if (!this.canCreateLabel()) return;
    const res = await this.notes.createLabel(name);
    if (!res.success || !res.data) {
      this.labelError.set(apiErrorMessage(res, this.lang() === 'en' ? 'Unable to create the label.' : 'Impossible de créer l\'étiquette.'));
      return;
    }
    this.labelSearch.set('');
    this.labelCreated.emit(res.data);
    if (this.labelIds().length < NOTE_LIMITS.LABELS_PER_NOTE) {
      this.labelIds.update(ids => [...ids, res.data!.id]);
      this.changed.emit({ labelIds: this.labelIds() });
    }
  }

  /** Archiver depuis la création : la note sera créée archivée. */
  archiveToggle() {
    if (this.mode === 'new') {
      this.archived.update(a => !a);
      if (this.archived()) this.pinned.set(false);
      this.close();
      return;
    }
    this.action.emit(this.archived() ? 'unarchive' : 'archive');
  }

  close() {
    this.menu.set(null);
    this.closed.emit();
  }

  @HostListener('document:mousedown', ['$event'])
  onOutside(e: MouseEvent) {
    const inside = this.host.nativeElement.contains(e.target as Node);
    if (!inside) {
      this.menu.set(null);
      if (this.closeOnOutside) this.close();
    } else if (!(e.target as HTMLElement).closest('.nt-popover, .ne-menu-btn')) {
      this.menu.set(null);
    }
  }

  @HostListener('keydown.escape')
  onEscape() {
    if (this.menu()) this.menu.set(null);
    else this.close();
  }

  /* ─── Utilitaires ────────────────────────────────────── */

  formatDate(iso?: string) {
    if (!iso) return '';
    return new Intl.DateTimeFormat(this.lang() === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  }

  /** Attend que la case ajoutée soit affichée avant d'y placer le curseur. */
  private focusAfterRender(selector: string, atEnd = false) {
    afterNextRender(() => this.focus(selector, atEnd), { injector: this.injector });
  }

  private focus(selector: string, atEnd = false) {
    const el = this.host.nativeElement.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | null;
    if (!el) return;
    el.focus();
    if (atEnd) el.setSelectionRange(el.value.length, el.value.length);
  }

  private autosize(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  private autosizeAll() {
    this.host.nativeElement.querySelectorAll('textarea').forEach((t: HTMLTextAreaElement) => this.autosize(t));
  }
}
