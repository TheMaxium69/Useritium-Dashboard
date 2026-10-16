import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import {
  ITyroUiSelectItem, TyroUiAlert, TyroUiButton, TyroUiConfirmService, TyroUiLangService, TyroUiSelect, TyroUiSkeleton,
  TyroUiSnackbarService, TyroUiTextField,
} from 'tyrolium-ui';
import { apiErrorMessage, IApiResponse } from '../../../config/api';
import { formatDue, ITask, ITaskCreate, ITaskFilters, TASK_LIMITS, TaskService, todayIso } from '../../../services/task.service';
import { Portal } from '../../../shared/portal';
import { TaskDetail } from '../task-detail/task-detail';
import { TaskRow } from '../task-row/task-row';
import { TaskStore } from '../task-store';

export type TaskView = 'inbox' | 'today' | 'upcoming' | 'overdue' | 'done' | 'label';
type TaskSort = NonNullable<ITaskFilters['sort']>;

const SEARCH_DELAY = 300;

/** Liste de tâches d'une vue (boîte de réception, aujourd'hui, à venir, en retard, terminées, étiquette). */
@Component({
  selector: 'app-task-list',
  imports: [TyroUiTextField, TyroUiSelect, TyroUiButton, TyroUiSkeleton, TyroUiAlert, TaskRow, TaskDetail, Portal],
  templateUrl: './task-list.html',
  styleUrls: ['../task-shared.css', './task-list.css'],
})
export class TaskList {
  readonly lang = inject(TyroUiLangService).lang;
  readonly store = inject(TaskStore);
  private readonly api      = inject(TaskService);
  private readonly snackbar = inject(TyroUiSnackbarService);
  private readonly confirm  = inject(TyroUiConfirmService);

  readonly view    = input.required<TaskView>();
  readonly labelId = input<number | null>(null);

  readonly LIMITS = TASK_LIMITS;

  readonly loading = signal(true);
  readonly error   = signal<string | null>(null);
  readonly tasks   = signal<ITask[]>([]);
  readonly search  = signal('');
  readonly sort    = signal<TaskSort>('manual');
  readonly opened  = signal<ITask | null>(null);

  /* Glisser-déposer (boîte de réception en ordre manuel). */
  readonly dragId   = signal<number | null>(null);
  readonly dropAt   = signal<number | null>(null);
  readonly canReorder = computed(() => this.view() === 'inbox' && this.sort() === 'manual' && !this.search().trim());

  readonly label = computed(() => this.store.labels().find(l => l.id === this.labelId()) ?? null);

  readonly title = computed(() => {
    const en = this.lang() === 'en';
    switch (this.view()) {
      case 'inbox':    return en ? 'Inbox' : 'Boîte de réception';
      case 'today':    return en ? 'Today' : 'Aujourd\'hui';
      case 'upcoming': return en ? 'Upcoming' : 'À venir';
      case 'overdue':  return en ? 'Overdue' : 'En retard';
      case 'done':     return en ? 'Completed' : 'Terminées';
      case 'label':    return this.label()?.name ?? (en ? 'Label' : 'Étiquette');
    }
  });

  readonly icon = computed(() => ({
    inbox: 'ri-inbox-line', today: 'ri-calendar-event-line', upcoming: 'ri-calendar-2-line',
    overdue: 'ri-alarm-warning-line', done: 'ri-checkbox-circle-line', label: 'ri-price-tag-3-line',
  })[this.view()]);

  /** « À venir » : regroupé par jour. */
  readonly groups = computed(() => {
    if (this.view() !== 'upcoming') return [{ key: 'all', title: '', tasks: this.tasks() }];
    const map = new Map<string, ITask[]>();
    for (const t of this.tasks()) map.set(t.dueDate ?? '', [...(map.get(t.dueDate ?? '') ?? []), t]);
    return [...map.entries()].map(([key, tasks]) => ({ key, title: this.dayTitle(key), tasks }));
  });

  readonly sortItems = computed<ITyroUiSelectItem[]>(() => {
    const en = this.lang() === 'en';
    return [
      { value: 'manual',    label: en ? 'Manual order' : 'Ordre manuel', icon: 'ri-drag-move-2-line' },
      { value: 'dueDate',   label: en ? 'Due date' : 'Échéance',        icon: 'ri-calendar-line' },
      { value: 'priority',  label: en ? 'Priority' : 'Priorité',        icon: 'ri-flag-line' },
      { value: 'createdAt', label: en ? 'Newest first' : 'Plus récentes', icon: 'ri-time-line' },
    ];
  });

  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Changement de vue ou d'étiquette : nouvelle liste.
    effect(() => {
      this.view();
      this.labelId();
      untracked(() => {
        this.search.set('');
        this.opened.set(null);
        this.load();
      });
    });
  }

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }

  private filters(): ITaskFilters {
    const search = this.search().trim() || undefined;
    switch (this.view()) {
      case 'inbox':    return { project: 'none', status: 'open', sort: this.sort(), search };
      case 'today':    return { project: 'any', status: 'open', due: 'today', sort: 'priority', search };
      case 'upcoming': return { project: 'any', status: 'open', due: 'upcoming', sort: 'dueDate', search };
      case 'overdue':  return { project: 'any', status: 'open', due: 'overdue', sort: 'dueDate', search };
      case 'done':     return { project: 'none', status: 'done', sort: 'createdAt', search };
      case 'label':    return { project: 'any', status: 'open', label: this.labelId() ?? undefined, sort: 'dueDate', search };
    }
  }

  async load() {
    this.loading.set(true);
    this.error.set(null);
    const res = await this.api.getAll(this.filters());
    if (res.success) this.tasks.set(res.data ?? []);
    else this.error.set(apiErrorMessage(res, this.t('Unable to load your tasks.', 'Impossible de charger vos tâches.')));
    this.loading.set(false);
  }

  onSearch(v: string) {
    this.search.set(v);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), SEARCH_DELAY);
  }

  onSort(v: string) {
    this.sort.set(v as TaskSort);
    this.load();
  }

  /* ═══ Ajout rapide ═════════════════════════════════════ */

  async add(input: HTMLInputElement) {
    const title = input.value.trim();
    if (!title) return;
    input.value = '';
    const body: ITaskCreate = { title };
    if (this.view() === 'today') body.dueDate = todayIso();
    if (this.view() === 'upcoming') body.dueDate = todayIso(1);
    if (this.view() === 'label' && this.labelId()) body.labelIds = [this.labelId()!];
    // Ordre manuel : la nouvelle tâche s'ajoute en bas, comme dans l'affichage.
    const res = await this.api.create(body);
    if (!this.ok(res, this.t('Unable to add the task.', 'Impossible d\'ajouter la tâche.'))) { input.value = title; return; }
    await this.load();
    this.store.refreshCounts();
  }

  /* ═══ Actions ══════════════════════════════════════════ */

  async toggle(task: ITask) {
    const done = !task.isDone;
    this.tasks.update(list => list.map(t => (t.id === task.id ? { ...t, isDone: done } : t)));
    const res = await this.api.update(task.id, { isDone: done });
    if (!this.ok(res, this.t('Unable to update the task.', 'Impossible de modifier la tâche.'))) { this.load(); return; }

    if ((res.meta as { recurred?: boolean } | null)?.recurred) {
      this.tasks.update(list => list.map(t => (t.id === task.id ? { ...res.data!, subtasks: res.data!.subtasks ?? t.subtasks } : t)));
      this.toast(this.t(`Recurring task moved to ${formatDue(res.data!.dueDate, 'en').toLowerCase()}.`, `Tâche récurrente reportée à ${formatDue(res.data!.dueDate, 'fr').toLowerCase()}.`), 'success', 'ri-repeat-line');
      if (this.view() === 'today' || this.view() === 'overdue') this.load();
    } else {
      // Elle quitte la vue (ouvertes ↔ terminées) après une courte animation.
      setTimeout(() => this.tasks.update(list => list.filter(t => t.id !== task.id)), 350);
      this.toast(done ? this.t('Task completed.', 'Tâche terminée.') : this.t('Task reopened.', 'Tâche rouverte.'), 'success', done ? 'ri-checkbox-circle-line' : 'ri-arrow-go-back-line');
    }
    this.store.refreshCounts();
  }

  async toggleSub(parent: ITask, sub: ITask) {
    const done = !sub.isDone;
    const patchList = (d: boolean) => this.tasks.update(list => list.map(t => t.id !== parent.id ? t : {
      ...t,
      subtasks: (t.subtasks ?? []).map(s => (s.id === sub.id ? { ...s, isDone: d } : s)),
      subtaskDoneCount: t.subtaskDoneCount + (d ? 1 : -1),
    }));
    patchList(done);
    const res = await this.api.update(sub.id, { isDone: done });
    if (!this.ok(res, this.t('Unable to update the subtask.', 'Impossible de modifier la sous-tâche.'))) patchList(!done);
  }

  async clearCompleted() {
    const ok = await this.confirm.confirm({
      title:        this.t('Delete completed tasks?', 'Supprimer les tâches terminées ?'),
      message:      this.t('All completed tasks of the inbox will be deleted for good.', 'Toutes les tâches terminées de la boîte de réception seront supprimées pour de bon.'),
      icon:         'ri-delete-bin-2-line',
      confirmLabel: this.t('Delete', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;
    const res = await this.api.deleteCompleted('none');
    if (!this.ok(res, this.t('Unable to delete the tasks.', 'Impossible de supprimer les tâches.'))) return;
    this.tasks.set([]);
    const n = res.data?.deleted ?? 0;
    this.toast(this.t(`${n} task(s) deleted.`, `${n} tâche(s) supprimée(s).`), 'default', 'ri-delete-bin-2-line');
    this.store.refreshCounts();
  }

  /* ═══ Détail ═══════════════════════════════════════════ */

  onChanged(t: ITask) {
    this.tasks.update(list => list.map(x => (x.id === t.id ? { ...x, ...t } : x)));
  }

  onDeleted(id: number) {
    this.opened.set(null);
    this.tasks.update(list => list.filter(t => t.id !== id));
  }

  /** À la fermeture, la liste se recale sur la vue (tâche terminée, déplacée, échéance changée…). */
  onClosed() {
    this.opened.set(null);
    this.load();
  }

  /* ═══ Glisser-déposer ══════════════════════════════════ */

  onDragStart(e: DragEvent, t: ITask) {
    if (!this.canReorder()) return;
    this.dragId.set(t.id);
    e.dataTransfer?.setData('text/plain', String(t.id));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  onDragOver(e: DragEvent, index: number) {
    if (this.dragId() === null) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    this.dropAt.set(e.clientY < r.top + r.height / 2 ? index : index + 1);
  }

  async onDrop(e: DragEvent) {
    e.preventDefault();
    const id = this.dragId();
    const at = this.dropAt();
    this.onDragEnd();
    if (id === null || at === null) return;

    const list = [...this.tasks()];
    const from = list.findIndex(t => t.id === id);
    if (from < 0) return;
    const [moved] = list.splice(from, 1);
    const to = at > from ? at - 1 : at;
    if (to === from) return;
    list.splice(to, 0, moved);
    this.tasks.set(list);

    const res = await this.api.move(id, { position: to });
    if (!this.ok(res, this.t('Unable to move the task.', 'Impossible de déplacer la tâche.'))) this.load();
  }

  onDragEnd() {
    this.dragId.set(null);
    this.dropAt.set(null);
  }

  /* ═══ Utilitaires ══════════════════════════════════════ */

  private dayTitle(iso: string): string {
    if (!iso) return this.t('No date', 'Sans date');
    const label = formatDue(iso, this.lang());
    const [y, m, d] = iso.split('-').map(Number);
    const weekday = new Intl.DateTimeFormat(this.lang() === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long' }).format(new Date(y, m - 1, d));
    return `${label} · ${weekday}`;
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
