import { Component, computed, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import {
  TyroUiAlert, TyroUiButton, TyroUiConfirmService, TyroUiLangService, TyroUiPageHeader, TyroUiSkeleton,
  TyroUiSnackbarService, TyroUiTextField,
} from 'tyrolium-ui';
import { apiErrorMessage, IApiResponse } from '../../config/api';
import {
  INote, INoteLabel, INotePatch, isNoteEmpty, NOTE_LIMITS, NoteService, NoteType, NoteView,
} from '../../services/note.service';
import { NoteCard, NoteCardAction } from './note-card/note-card';
import { Portal } from '../../shared/portal';
import { INoteDraft, NoteEditor, NoteEditorAction } from './note-editor/note-editor';

/** Délai d'enregistrement automatique (limite API : 100 requêtes / minute). */
const SAVE_DELAY = 500;
const SEARCH_DELAY = 300;

@Component({
  selector: 'page-notes',
  imports: [
    TyroUiPageHeader, TyroUiTextField, TyroUiButton, TyroUiSkeleton, TyroUiAlert, NoteCard, NoteEditor, Portal,
  ],
  templateUrl: './notes.html',
  styleUrls: ['../../shared/note-colors.css', './notes.css'],
})
export class Notes implements OnInit, OnDestroy {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly api      = inject(NoteService);
  private readonly snackbar = inject(TyroUiSnackbarService);
  private readonly confirm  = inject(TyroUiConfirmService);

  readonly LIMITS = NOTE_LIMITS;

  /* ─── Filtres ────────────────────────────────────────── */
  readonly view    = signal<NoteView>('active');
  readonly labelId = signal<number | null>(null);
  readonly search  = signal('');

  /* ─── Données ────────────────────────────────────────── */
  readonly loading = signal(true);
  readonly error   = signal<string | null>(null);
  readonly notes   = signal<INote[]>([]);
  readonly labels  = signal<INoteLabel[]>([]);

  readonly pinned = computed(() => this.view() === 'active' ? this.notes().filter(n => n.isPinned) : []);
  readonly others = computed(() => this.view() === 'active' ? this.notes().filter(n => !n.isPinned) : this.notes());
  readonly currentLabel = computed(() => this.labels().find(l => l.id === this.labelId()) ?? null);

  /* ─── Création ───────────────────────────────────────── */
  readonly composing   = signal(false);
  readonly composeType = signal<NoteType>('text');
  /** Change à chaque ouverture pour recréer un éditeur vierge. */
  readonly composeKey  = signal(0);
  @ViewChild('composer') composer?: NoteEditor;

  /* ─── Édition ────────────────────────────────────────── */
  readonly editing = signal<INote | null>(null);
  readonly editDraft = computed<INoteDraft | null>(() => {
    const n = this.editing();
    return n ? toDraft(n) : null;
  });

  /* ─── Étiquettes ─────────────────────────────────────── */
  readonly labelsOpen   = signal(false);
  readonly newLabel     = signal('');
  readonly labelError   = signal<string | null>(null);

  private readonly pending = new Map<number, INotePatch>();
  private readonly timers  = new Map<number, ReturnType<typeof setTimeout>>();
  private searchTimer?: ReturnType<typeof setTimeout>;

  async ngOnInit() {
    await Promise.all([this.load(), this.loadLabels()]);
  }

  ngOnDestroy() {
    // Rien ne doit se perdre en quittant la page.
    for (const id of [...this.pending.keys()]) this.flush(id);
    clearTimeout(this.searchTimer);
  }

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }

  /* ═══ Chargement ═══════════════════════════════════════ */

  async load() {
    this.loading.set(true);
    this.error.set(null);
    const res = await this.api.getAll({
      view:   this.view(),
      label:  this.labelId() ?? undefined,
      search: this.search().trim() || undefined,
    });
    if (res.success) this.notes.set(res.data ?? []);
    else this.error.set(apiErrorMessage(res, this.t('Unable to load your notes.', 'Impossible de charger vos notes.')));
    this.loading.set(false);
  }

  async loadLabels() {
    const res = await this.api.getLabels();
    if (res.success) this.labels.set(res.data ?? []);
  }

  select(view: NoteView, labelId: number | null = null) {
    this.closeComposer();
    this.view.set(view);
    this.labelId.set(labelId);
    this.load();
  }

  onSearch(value: string) {
    this.search.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), SEARCH_DELAY);
  }

  /* ═══ Création ═════════════════════════════════════════ */

  openComposer(type: NoteType) {
    this.composeType.set(type);
    this.composeKey.update(k => k + 1);
    this.composing.set(true);
  }

  composeDraft(): INoteDraft {
    return {
      title: '', content: '', type: this.composeType(), items: [], color: 'default',
      isPinned: false, isArchived: false, labelIds: this.labelId() ? [this.labelId()!] : [],
    };
  }

  /** Fermer la zone de création enregistre la note si elle n'est pas vide. */
  async closeComposer() {
    const editor = this.composer;
    if (!this.composing() || !editor) return;
    this.composing.set(false);
    const d = editor.snapshot();
    if (isNoteEmpty(d)) return;

    const res = await this.api.create({
      type: d.type, title: d.title.trim() || null, color: d.color, isPinned: d.isPinned, isArchived: d.isArchived,
      labelIds: d.labelIds,
      ...(d.type === 'text' ? { content: d.content } : { items: d.items }),
    });
    if (!this.ok(res, this.t('Unable to create the note.', 'Impossible de créer la note.')) || !res.data) return;

    const note = res.data;
    if (this.matchesView(note)) this.notes.update(list => [note, ...list]);
    if (note.isArchived) this.toast('ri-archive-line', this.t('Note archived.', 'Note archivée.'));
    this.loadLabels();
  }

  /* ═══ Modification (auto-save) ═════════════════════════ */

  open(note: INote) {
    this.closeComposer();
    this.editing.set(note);
  }

  /**
   * Clic sur le fond d'une fenêtre (pas sur son contenu).
   * Ne rien renvoyer : un « false » ferait appeler preventDefault() et bloquerait le focus des champs.
   */
  onBackdrop(e: MouseEvent, which: 'editor' | 'labels'): void {
    if (e.target !== e.currentTarget) return;
    if (which === 'editor') this.closeEditor();
    else this.labelsOpen.set(false);
  }

  closeEditor() {
    const note = this.editing();
    this.editing.set(null);
    if (note) this.flush(note.id);
  }

  /** Applique le patch tout de suite à l'écran, l'envoie à l'API après un court délai. */
  patch(note: INote, patch: INotePatch, immediate = false) {
    this.notes.update(list => list.map(n => (n.id === note.id ? this.applyLocal(n, patch) : n)));
    this.pending.set(note.id, { ...this.pending.get(note.id), ...patch });
    clearTimeout(this.timers.get(note.id));
    if (immediate) this.flush(note.id);
    else this.timers.set(note.id, setTimeout(() => this.flush(note.id), SAVE_DELAY));
  }

  private async flush(id: number) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    const patch = this.pending.get(id);
    if (!patch) return;
    this.pending.delete(id);

    const current = this.notes().find(n => n.id === id);
    // Une note vidée n'est pas enregistrable (422) : on garde la dernière version.
    if (current && isNoteEmpty(current)) {
      this.toast('ri-error-warning-line', this.t('An empty note cannot be saved.', 'Une note vide ne peut pas être enregistrée.'), 'warning');
      this.load();
      return;
    }

    const res = await this.api.update(id, patch);
    if (!this.ok(res, this.t('Unable to save the note.', 'Impossible d\'enregistrer la note.'))) {
      this.load();
      return;
    }
    const saved = res.data!;
    // Ne pas écraser une saisie en cours sur la même note.
    if (!this.pending.has(id)) {
      this.notes.update(list => list.map(n => (n.id === id ? saved : n)));
    }
    if (patch.labelIds) this.loadLabels();
  }

  /** Reflète un patch localement (avant la réponse de l'API). */
  private applyLocal(n: INote, p: INotePatch): INote {
    const next: INote = { ...n };
    if (p.title !== undefined)   next.title = p.title || null;
    if (p.content !== undefined) next.content = p.content || null;
    if (p.items !== undefined)   next.items = p.items.filter(i => i.text.trim() !== '');
    if (p.color !== undefined)   next.color = p.color;
    if (p.labelIds !== undefined) next.labels = this.labels().filter(l => p.labelIds!.includes(l.id));
    if (p.isPinned !== undefined) {
      next.isPinned = p.isPinned;
      if (p.isPinned) next.isArchived = false;
    }
    if (p.isArchived !== undefined) {
      next.isArchived = p.isArchived;
      if (p.isArchived) next.isPinned = false;
    }
    return next;
  }

  /* ═══ Actions ══════════════════════════════════════════ */

  onCardAction(note: INote, a: NoteCardAction) {
    if (a === 'pin') {
      const pinned = !note.isPinned;
      this.patch(note, { isPinned: pinned }, true);
      if (pinned && this.view() === 'archived') this.dropFromView(note, this.t('Note unarchived and pinned.', 'Note désarchivée et épinglée.'));
      return;
    }
    this.run(note, a);
  }

  onEditorAction(note: INote, a: NoteEditorAction) {
    // Les modifications en attente partent avec l'action (patch fusionné ou flush avant suppression).
    this.editing.set(null);
    this.run(note, a);
  }

  private async run(note: INote, a: NoteEditorAction) {
    switch (a) {
      case 'archive':
        this.patch(note, { isArchived: true }, true);
        this.dropFromView(note, this.t('Note archived.', 'Note archivée.'), 'ri-archive-line');
        break;
      case 'unarchive':
        this.patch(note, { isArchived: false }, true);
        this.dropFromView(note, this.t('Note unarchived.', 'Note désarchivée.'), 'ri-inbox-unarchive-line');
        break;
      case 'trash': {
        await this.flush(note.id);
        const res = await this.api.trash(note.id);
        if (!this.ok(res, this.t('Unable to delete the note.', 'Impossible de supprimer la note.'))) return;
        this.dropFromView(note, this.t('Note moved to the trash.', 'Note placée dans la corbeille.'), 'ri-delete-bin-line');
        this.loadLabels();
        break;
      }
      case 'restore': {
        const res = await this.api.restore(note.id);
        if (!this.ok(res, this.t('Unable to restore the note.', 'Impossible de restaurer la note.'))) return;
        this.dropFromView(note, this.t('Note restored.', 'Note restaurée.'), 'ri-arrow-go-back-line');
        this.loadLabels();
        break;
      }
      case 'forever': {
        const confirmed = await this.confirm.confirm({
          title:        this.t('Delete forever?', 'Supprimer définitivement ?'),
          message:      this.t('This note will be permanently deleted. This cannot be undone.', 'Cette note sera supprimée pour de bon. Impossible de revenir en arrière.'),
          icon:         'ri-delete-bin-2-line',
          confirmLabel: this.t('Delete', 'Supprimer'),
          cancelLabel:  this.t('Cancel', 'Annuler'),
          type:         'danger',
        });
        if (!confirmed) return;
        const res = await this.api.deleteForever(note.id);
        if (!this.ok(res, this.t('Unable to delete the note.', 'Impossible de supprimer la note.'))) return;
        this.dropFromView(note, this.t('Note deleted forever.', 'Note supprimée définitivement.'), 'ri-delete-bin-2-line');
        break;
      }
    }
  }

  async emptyTrash() {
    const confirmed = await this.confirm.confirm({
      title:        this.t('Empty the trash?', 'Vider la corbeille ?'),
      message:      this.t('All notes in the trash will be permanently deleted.', 'Toutes les notes de la corbeille seront supprimées pour de bon.'),
      icon:         'ri-delete-bin-2-line',
      confirmLabel: this.t('Empty trash', 'Vider la corbeille'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!confirmed) return;
    const res = await this.api.emptyTrash();
    if (!this.ok(res, this.t('Unable to empty the trash.', 'Impossible de vider la corbeille.'))) return;
    this.notes.set([]);
    const n = res.data?.deleted ?? 0;
    this.toast('ri-delete-bin-2-line', this.t(`${n} note(s) deleted forever.`, `${n} note(s) supprimée(s) définitivement.`));
  }

  toggleItem(note: INote, index: number) {
    const items = note.items.map((it, i) => (i === index ? { ...it, checked: !it.checked } : it));
    this.patch(note, { items });
  }

  /* ═══ Gestion des étiquettes ═══════════════════════════ */

  onLabelCreated() { this.loadLabels(); }

  async createLabel() {
    const name = this.newLabel().trim();
    if (!name) return;
    this.labelError.set(null);
    const res = await this.api.createLabel(name);
    if (!res.success) {
      this.labelError.set(apiErrorMessage(res, this.t('Unable to create the label.', 'Impossible de créer l\'étiquette.')));
      return;
    }
    this.newLabel.set('');
    this.loadLabels();
  }

  async renameLabel(label: INoteLabel, input: HTMLInputElement) {
    const name = input.value.trim();
    if (!name || name === label.name) { input.value = label.name; return; }
    this.labelError.set(null);
    const res = await this.api.renameLabel(label.id, name);
    if (!res.success) {
      input.value = label.name;
      this.labelError.set(apiErrorMessage(res, this.t('Unable to rename the label.', 'Impossible de renommer l\'étiquette.')));
      return;
    }
    await this.loadLabels();
    this.notes.update(list => list.map(n => ({ ...n, labels: n.labels.map(l => (l.id === label.id ? { ...l, name } : l)) })));
  }

  async deleteLabel(label: INoteLabel) {
    const confirmed = await this.confirm.confirm({
      title:        this.t('Delete this label?', 'Supprimer cette étiquette ?'),
      message:      this.t(`"${label.name}" will be removed from your notes. The notes themselves are kept.`, `« ${label.name} » sera retirée de vos notes. Les notes, elles, sont conservées.`),
      icon:         'ri-price-tag-3-line',
      confirmLabel: this.t('Delete', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!confirmed) return;
    const res = await this.api.deleteLabel(label.id);
    if (!this.ok(res, this.t('Unable to delete the label.', 'Impossible de supprimer l\'étiquette.'))) return;
    this.notes.update(list => list.map(n => ({ ...n, labels: n.labels.filter(l => l.id !== label.id) })));
    await this.loadLabels();
    if (this.labelId() === label.id) this.select('active');
  }

  /* ═══ Utilitaires ══════════════════════════════════════ */

  /** La note a-t-elle sa place dans la vue affichée ? */
  private matchesView(n: INote): boolean {
    if (this.view() === 'trash') return !!n.trashedAt;
    if (n.trashedAt) return false;
    if (this.view() === 'archived' ? !n.isArchived : n.isArchived) return false;
    if (this.labelId() && !n.labels.some(l => l.id === this.labelId())) return false;
    return true;
  }

  private dropFromView(note: INote, message: string, icon = 'ri-check-line') {
    this.notes.update(list => list.filter(n => n.id !== note.id));
    this.toast(icon, message);
  }

  private toast(icon: string, message: string, type: 'default' | 'success' | 'warning' | 'danger' = 'default') {
    this.snackbar.show({ icon, message, type, duration: 3000 });
  }

  /** Affiche l'erreur de l'API (429 : trop de requêtes). */
  private ok(res: IApiResponse<unknown>, fallback: string): boolean {
    if (res.success) return true;
    const message = res.code === 429
      ? this.t('Too many requests: try again in a moment.', 'Trop de requêtes : réessayez dans un instant.')
      : apiErrorMessage(res, fallback);
    this.toast('ri-error-warning-line', message, 'danger');
    return false;
  }
}

function toDraft(n: INote): INoteDraft {
  return {
    title: n.title ?? '', content: n.content ?? '', type: n.type, items: n.items, color: n.color,
    isPinned: n.isPinned, isArchived: n.isArchived, labelIds: n.labels.map(l => l.id),
    updatedAt: n.updatedAt, trashed: !!n.trashedAt,
  };
}

