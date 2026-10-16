import { Component, computed, effect, HostListener, inject, input, output, signal, untracked } from '@angular/core';
import {
  ITyroUiSelectItem, TyroUiAlert, TyroUiButton, TyroUiConfirmService, TyroUiLangService, TyroUiSelect, TyroUiSkeleton,
  TyroUiSnackbarService,
} from 'tyrolium-ui';
import { apiErrorMessage, IApiResponse } from '../../../config/api';
import { NoteColor } from '../../../services/note.service';
import {
  formatDue, ITask, ITaskBoard, ITaskColumn, PRIORITIES, TASK_LIMITS, TaskService, todayIso,
} from '../../../services/task.service';
import { ColorPalette } from '../../../shared/color-palette/color-palette';
import { Portal } from '../../../shared/portal';
import { TaskDetail } from '../task-detail/task-detail';
import { TaskStore } from '../task-store';

type BoardColumn = ITaskBoard['columns'][number];

/** Tableau kanban d'un projet : colonnes personnalisables, cartes glissées-déposées. */
@Component({
  selector: 'app-task-board',
  imports: [TyroUiButton, TyroUiSelect, TyroUiSkeleton, TyroUiAlert, ColorPalette, Portal, TaskDetail],
  templateUrl: './task-board.html',
  styleUrls: ['../../../shared/note-colors.css', '../task-shared.css', './task-board.css'],
})
export class TaskBoard {
  readonly lang = inject(TyroUiLangService).lang;
  readonly store = inject(TaskStore);
  private readonly api      = inject(TaskService);
  private readonly snackbar = inject(TyroUiSnackbarService);
  private readonly confirm  = inject(TyroUiConfirmService);

  readonly projectId = input.required<number>();
  /** Le projet a été supprimé ou archivé : la page revient à la boîte de réception. */
  readonly left = output<void>();

  readonly LIMITS = TASK_LIMITS;
  readonly PRIORITIES = PRIORITIES;

  readonly loading = signal(true);
  readonly error   = signal<string | null>(null);
  readonly board   = signal<ITaskBoard | null>(null);
  readonly opened  = signal<ITask | null>(null);

  /** Menus ouverts (un seul à la fois). */
  readonly menu = signal<string | null>(null);
  readonly renamingProject = signal(false);
  readonly renamingColumn  = signal<number | null>(null);
  readonly addingIn        = signal<number | null>(null);
  readonly addingColumn    = signal(false);

  /* Dialogues de suppression. */
  readonly deleteColumnOf = signal<BoardColumn | null>(null);
  readonly moveTo         = signal<string>('');
  readonly deleteProjectOpen = signal(false);

  /* Glisser-déposer. */
  readonly drag = signal<{ id: number; from: number } | null>(null);
  readonly drop = signal<{ col: number; index: number } | null>(null);

  readonly project = computed(() => this.board()?.project ?? null);
  /** Compteurs à jour (la barre latérale est rafraîchie après chaque modification). */
  readonly counts = computed(() => {
    const p = this.store.projects().find(x => x.id === this.projectId()) ?? this.project();
    return { open: p?.openCount ?? 0, done: p?.doneCount ?? 0 };
  });
  readonly columns = computed(() => this.board()?.columns ?? []);
  readonly cardCount = computed(() => this.columns().reduce((n, c) => n + c.tasks.length, 0));

  constructor() {
    effect(() => {
      this.projectId();
      untracked(() => {
        this.board.set(null);
        this.opened.set(null);
        this.menu.set(null);
        this.load();
      });
    });
  }

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }
  due(iso: string | null) { return formatDue(iso, this.lang()); }
  isToday(iso: string | null) { return iso === todayIso(); }

  async load(silent = false) {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    const res = await this.api.getBoard(this.projectId());
    if (res.success && res.data) this.board.set(res.data);
    else this.error.set(apiErrorMessage(res, this.t('Unable to load the project.', 'Impossible de charger le projet.')));
    this.loading.set(false);
  }

  /* ═══ Projet ═══════════════════════════════════════════ */

  async renameProject(input: HTMLInputElement) {
    this.renamingProject.set(false);
    const name = input.value.trim();
    const p = this.project();
    if (!p || !name || name === p.name) return;
    await this.saveProject({ name });
  }

  async setProjectColor(color: NoteColor) {
    this.menu.set(null);
    await this.saveProject({ color });
  }

  private async saveProject(patch: { name?: string; color?: NoteColor; isArchived?: boolean }) {
    const res = await this.api.updateProject(this.projectId(), patch);
    if (!this.ok(res, this.t('Unable to update the project.', 'Impossible de modifier le projet.'))) return false;
    this.board.update(b => (b ? { ...b, project: { ...b.project, ...res.data! } } : b));
    this.store.refreshProjects();
    return true;
  }

  async archiveProject() {
    this.menu.set(null);
    const ok = await this.confirm.confirm({
      title:        this.t('Archive this project?', 'Archiver ce projet ?'),
      message:      this.t('It will be hidden from the menu and will no longer accept new cards. Its cards are kept.', 'Il sera masqué du menu et n\'acceptera plus de nouvelles cartes. Ses cartes sont conservées.'),
      icon:         'ri-archive-line',
      confirmLabel: this.t('Archive', 'Archiver'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
    });
    if (!ok || !(await this.saveProject({ isArchived: true }))) return;
    this.toast(this.t('Project archived.', 'Projet archivé.'), 'default', 'ri-archive-line');
    this.left.emit();
  }

  async askDeleteProject() {
    this.menu.set(null);
    if (this.cardCount() > 0) { this.deleteProjectOpen.set(true); return; }
    const ok = await this.confirm.confirm({
      title:        this.t('Delete this project?', 'Supprimer ce projet ?'),
      message:      this.t('The project and its columns will be deleted for good.', 'Le projet et ses colonnes seront supprimés pour de bon.'),
      icon:         'ri-delete-bin-2-line',
      confirmLabel: this.t('Delete', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (ok) this.deleteProject();
  }

  async deleteProject(tasks?: 'delete' | 'keep') {
    this.deleteProjectOpen.set(false);
    const res = await this.api.deleteProject(this.projectId(), tasks);
    if (!this.ok(res, this.t('Unable to delete the project.', 'Impossible de supprimer le projet.'))) return;
    this.toast(tasks === 'keep'
      ? this.t('Project deleted, its cards are back in the inbox.', 'Projet supprimé, ses cartes sont dans la boîte de réception.')
      : this.t('Project deleted.', 'Projet supprimé.'), 'default', 'ri-delete-bin-2-line');
    this.store.refreshCounts();
    this.left.emit();
  }

  /* ═══ Colonnes ═════════════════════════════════════════ */

  /** Position du menu ouvert (placé dans <body> : le défilement des colonnes le couperait). */
  readonly menuPos = signal<{ top: number; left: number }>({ top: 0, left: 0 });

  toggleMenu(key: string, e?: Event) {
    if (this.menu() === key) { this.menu.set(null); return; }
    if (e) {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const width = 240;
      const height = 440;
      this.menuPos.set({
        top:  r.bottom + height > innerHeight ? Math.max(8, innerHeight - height) : r.bottom + 6,
        left: Math.min(Math.max(8, r.right - width), innerWidth - width - 8),
      });
    }
    this.menu.set(key);
  }

  async renameColumn(col: BoardColumn, input: HTMLInputElement) {
    this.renamingColumn.set(null);
    const name = input.value.trim();
    if (!name || name === col.name) return;
    await this.saveColumn(col, { name });
  }

  async saveColumn(col: BoardColumn, patch: { name?: string; color?: NoteColor; wipLimit?: number | null; isDone?: boolean }) {
    const res = await this.api.updateColumn(col.id, patch);
    if (!this.ok(res, this.t('Unable to update the column.', 'Impossible de modifier la colonne.'))) return;
    if (patch.isDone !== undefined) {
      // Les cartes de la colonne viennent d'être terminées ou rouvertes.
      await this.load(true);
      this.store.refreshCounts();
    } else {
      this.patchColumn(col.id, res.data!);
    }
  }

  setWip(col: BoardColumn, value: string) {
    const n = Number(value);
    const wipLimit = value.trim() === '' || !n ? null : Math.min(999, Math.max(1, Math.round(n)));
    if (wipLimit !== col.wipLimit) this.saveColumn(col, { wipLimit });
  }

  async moveColumn(col: BoardColumn, delta: number) {
    const to = col.position + delta;
    if (to < 0 || to >= this.columns().length) return;
    this.board.update(b => {
      if (!b) return b;
      const cols = [...b.columns];
      const from = cols.findIndex(c => c.id === col.id);
      const [moved] = cols.splice(from, 1);
      cols.splice(to, 0, moved);
      return { ...b, columns: cols.map((c, i) => ({ ...c, position: i })) };
    });
    const res = await this.api.moveColumn(col.id, to);
    if (!this.ok(res, this.t('Unable to move the column.', 'Impossible de déplacer la colonne.'))) this.load(true);
  }

  async addColumn(input: HTMLInputElement) {
    const name = input.value.trim();
    if (!name) { this.addingColumn.set(false); return; }
    input.value = '';
    // La nouvelle colonne se place avant les colonnes « terminées » s'il y en a.
    const firstDone = this.columns().findIndex(c => c.isDone);
    const res = await this.api.createColumn(this.projectId(), { name, ...(firstDone >= 0 ? { position: firstDone } : {}) });
    if (!this.ok(res, this.t('Unable to add the column.', 'Impossible d\'ajouter la colonne.'))) return;
    await this.load(true);
  }

  async askDeleteColumn(col: BoardColumn) {
    this.menu.set(null);
    if (this.columns().length <= 1) {
      this.toast(this.t('A project keeps at least one column.', 'Un projet garde au moins une colonne.'), 'warning', 'ri-error-warning-line');
      return;
    }
    if (col.tasks.length) {
      this.moveTo.set(String(this.columns().find(c => c.id !== col.id)!.id));
      this.deleteColumnOf.set(col);
      return;
    }
    const ok = await this.confirm.confirm({
      title:        this.t('Delete this column?', 'Supprimer cette colonne ?'),
      message:      this.t(`"${col.name}" is empty and will be deleted.`, `« ${col.name} » est vide et sera supprimée.`),
      icon:         'ri-delete-bin-2-line',
      confirmLabel: this.t('Delete', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (ok) this.deleteColumn(col);
  }

  async deleteColumn(col: BoardColumn, moveTo?: number) {
    this.deleteColumnOf.set(null);
    const res = await this.api.deleteColumn(col.id, moveTo);
    if (!this.ok(res, this.t('Unable to delete the column.', 'Impossible de supprimer la colonne.'))) return;
    await this.load(true);
    this.store.refreshCounts();
  }

  otherColumns(col: BoardColumn): ITyroUiSelectItem[] {
    return this.columns().filter(c => c.id !== col.id).map(c => ({
      value: String(c.id), label: c.name, icon: c.isDone ? 'ri-checkbox-circle-line' : 'ri-layout-column-line',
    }));
  }

  private patchColumn(id: number, c: ITaskColumn) {
    this.board.update(b => (b ? { ...b, columns: b.columns.map(x => (x.id === id ? { ...x, ...c, tasks: x.tasks } : x)) } : b));
  }

  /* ═══ Cartes ═══════════════════════════════════════════ */

  async addCard(col: BoardColumn, input: HTMLInputElement | HTMLTextAreaElement) {
    const title = input.value.trim();
    if (!title) return;
    input.value = '';
    const res = await this.api.create({ title, columnId: col.id });
    if (!this.ok(res, this.t('Unable to add the card.', 'Impossible d\'ajouter la carte.'))) { input.value = title; return; }
    this.board.update(b => (b ? {
      ...b,
      columns: b.columns.map(c => (c.id === col.id ? { ...c, tasks: [...c.tasks, res.data!], taskCount: c.taskCount + 1 } : c)),
    } : b));
    this.store.refreshCounts();
  }

  async toggleCard(card: ITask, e: Event) {
    e.stopPropagation();
    const res = await this.api.update(card.id, { isDone: !card.isDone });
    if (!this.ok(res, this.t('Unable to update the card.', 'Impossible de modifier la carte.'))) return;
    if ((res.meta as { recurred?: boolean } | null)?.recurred) {
      this.toast(this.t(`Recurring task moved to ${this.due(res.data!.dueDate).toLowerCase()}.`, `Tâche récurrente reportée à ${this.due(res.data!.dueDate).toLowerCase()}.`), 'success', 'ri-repeat-line');
    }
    // Terminer une carte peut la faire changer de colonne.
    await this.load(true);
    this.store.refreshCounts();
  }

  /** Déplacement sans glisser (menu de la carte, tactile et clavier). */
  async moveCardTo(card: ITask, columnId: number) {
    this.menu.set(null);
    if (card.columnId === columnId) return;
    await this.moveCard(card.id, columnId, Number.MAX_SAFE_INTEGER);
  }

  private async moveCard(id: number, columnId: number, position: number) {
    // Déplacement optimiste, puis l'état réel (une colonne « terminée » termine la carte).
    this.board.update(b => {
      if (!b) return b;
      let card: ITask | undefined;
      const cols = b.columns.map(c => {
        const i = c.tasks.findIndex(t => t.id === id);
        if (i < 0) return c;
        card = c.tasks[i];
        return { ...c, tasks: c.tasks.filter(t => t.id !== id) };
      });
      if (!card) return b;
      return {
        ...b,
        columns: cols.map(c => {
          if (c.id !== columnId) return c;
          const tasks = [...c.tasks];
          tasks.splice(Math.min(position, tasks.length), 0, { ...card!, columnId, isDone: c.isDone });
          return { ...c, tasks };
        }),
      };
    });
    const res = await this.api.move(id, { columnId, position });
    this.ok(res, this.t('Unable to move the card.', 'Impossible de déplacer la carte.'));
    await this.load(true);
    this.store.refreshCounts();
  }

  onDragStart(e: DragEvent, card: ITask, col: BoardColumn) {
    this.menu.set(null);
    this.drag.set({ id: card.id, from: col.id });
    e.dataTransfer?.setData('text/plain', String(card.id));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  /** Survol d'une carte : on dépose avant ou après elle. */
  onCardOver(e: DragEvent, col: BoardColumn, index: number) {
    if (!this.drag()) return;
    e.preventDefault();
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.drop.set({ col: col.id, index: e.clientY < r.top + r.height / 2 ? index : index + 1 });
  }

  /** Survol du vide de la colonne : on dépose à la fin. */
  onColumnOver(e: DragEvent, col: BoardColumn) {
    if (!this.drag()) return;
    e.preventDefault();
    const d = this.drop();
    if (!d || d.col !== col.id) this.drop.set({ col: col.id, index: col.tasks.length });
  }

  async onDrop(e: DragEvent) {
    e.preventDefault();
    const drag = this.drag();
    const drop = this.drop();
    this.onDragEnd();
    if (!drag || !drop) return;
    const col = this.columns().find(c => c.id === drop.col);
    if (!col) return;
    let index = drop.index;
    // Même colonne : l'index se calcule sans la carte déplacée.
    if (drag.from === drop.col) {
      const from = col.tasks.findIndex(t => t.id === drag.id);
      if (from < index) index--;
      if (from === index) return;
    }
    await this.moveCard(drag.id, drop.col, index);
  }

  onDragEnd() {
    this.drag.set(null);
    this.drop.set(null);
  }

  isDropAt(col: BoardColumn, index: number) {
    const d = this.drop();
    return !!this.drag() && !!d && d.col === col.id && d.index === index;
  }

  /* ═══ Détail ═══════════════════════════════════════════ */

  onChanged(t: ITask) {
    this.board.update(b => (b ? {
      ...b,
      columns: b.columns.map(c => ({ ...c, tasks: c.tasks.map(x => (x.id === t.id ? { ...x, ...t, subtasks: undefined } : x)) })),
    } : b));
  }

  onClosed() {
    this.opened.set(null);
    this.load(true);
  }

  /* ═══ Utilitaires ══════════════════════════════════════ */

  @HostListener('document:mousedown', ['$event'])
  onDocMouseDown(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('.kb-popover, .kb-menu-btn')) this.menu.set(null);
  }

  private toast(message: string, type: 'default' | 'success' | 'warning' | 'danger' = 'default', icon = 'ri-check-line') {
    this.snackbar.show({ message, type, icon, duration: 3000 });
  }

  private ok(res: IApiResponse<unknown>, fallback: string): boolean {
    if (res.success) return true;
    this.toast(res.code === 429
      ? this.t('Too many requests: try again in a moment.', 'Trop de requêtes : réessayez dans un instant.')
      : apiErrorMessage(res, fallback), 'danger', 'ri-error-warning-line');
    return false;
  }
}
