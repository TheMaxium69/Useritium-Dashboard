import {
  afterNextRender, Component, computed, EventEmitter, HostListener, inject, Injector, Input, OnDestroy, OnInit, Output,
  signal,
} from '@angular/core';
import {
  ITyroUiSelectItem, TyroUiConfirmService, TyroUiLangService, TyroUiSelect, TyroUiSnackbarService,
} from 'tyrolium-ui';
import { apiErrorMessage, IApiResponse } from '../../../config/api';
import {
  formatDue, ITask, ITaskPatch, PRIORITIES, REPEATS, TASK_LIMITS, TaskPriority, TaskRepeat, TaskService, todayIso,
} from '../../../services/task.service';
import { TaskStore } from '../task-store';

const SAVE_DELAY = 500;

/**
 * Fenêtre de détail d'une tâche : tout est enregistré automatiquement.
 * À afficher avec `appPortal` sur la balise, pour couvrir tout l'écran en gardant le thème.
 */
@Component({
  selector: 'app-task-detail',
  imports: [TyroUiSelect],
  templateUrl: './task-detail.html',
  styleUrls: ['../../../shared/note-colors.css', '../task-shared.css', './task-detail.css'],
})
export class TaskDetail implements OnInit, OnDestroy {
  readonly lang = inject(TyroUiLangService).lang;
  readonly store = inject(TaskStore);
  private readonly api      = inject(TaskService);
  private readonly confirm  = inject(TyroUiConfirmService);
  private readonly snackbar = inject(TyroUiSnackbarService);
  private readonly injector = inject(Injector);

  readonly LIMITS = TASK_LIMITS;
  readonly todayIso = todayIso;

  /** Tâche affichée tout de suite ; la version complète (sous-tâches) est rechargée. */
  @Input({ required: true }) set initial(t: ITask) { this.task.set({ ...t, subtasks: t.subtasks ?? [] }); }
  /** Une modification a été enregistrée (la page met sa liste à jour). */
  @Output() changed = new EventEmitter<ITask>();
  @Output() deleted = new EventEmitter<number>();
  @Output() closed  = new EventEmitter<void>();

  readonly task = signal<ITask>(null!);
  readonly loadingSubtasks = signal(true);
  readonly labelMenu = signal(false);
  readonly labelSearch = signal('');

  readonly subtasks = computed(() => this.task().subtasks ?? []);
  readonly doneSubtasks = computed(() => this.subtasks().filter(s => s.isDone).length);
  readonly prio = computed(() => PRIORITIES[this.task().priority]);
  readonly labelIds = computed(() => this.task().labels.map(l => l.id));
  readonly filteredLabels = computed(() => {
    const q = this.labelSearch().trim().toLowerCase();
    return this.store.labels().filter(l => !q || l.name.toLowerCase().includes(q));
  });
  readonly canCreateLabel = computed(() => {
    const q = this.labelSearch().trim();
    return !!q && q.length <= TASK_LIMITS.LABEL_NAME_MAX && !this.store.labels().some(l => l.name.toLowerCase() === q.toLowerCase());
  });

  readonly priorityItems = computed<ITyroUiSelectItem[]>(() => PRIORITIES.map(p => ({
    value: String(p.value), label: this.lang() === 'en' ? p.en : p.fr, icon: p.icon,
  })));
  readonly repeatItems = computed<ITyroUiSelectItem[]>(() => REPEATS.map(r => ({
    value: r.value, label: this.lang() === 'en' ? r.en : r.fr, icon: r.value === 'none' ? 'ri-close-circle-line' : 'ri-repeat-line',
  })));
  readonly projectItems = computed<ITyroUiSelectItem[]>(() => [
    { value: 'none', label: this.lang() === 'en' ? 'Inbox' : 'Boîte de réception', icon: 'ri-inbox-line' },
    ...this.store.projects().map(p => ({ value: String(p.id), label: p.name, icon: 'ri-layout-column-line' })),
  ]);

  private readonly pending = new Map<number, ITaskPatch>();
  private readonly timers  = new Map<number, ReturnType<typeof setTimeout>>();

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }
  formatDue(iso: string | null) { return formatDue(iso, this.lang()); }

  async ngOnInit() {
    const res = await this.api.getOne(this.task().id);
    if (res.success && res.data) this.task.update(t => ({ ...res.data!, title: t.title, description: t.description }));
    this.loadingSubtasks.set(false);
    afterNextRender(() => this.autosize(), { injector: this.injector });
  }

  ngOnDestroy() {
    for (const id of [...this.pending.keys()]) this.flush(id);
  }

  /* ═══ Enregistrement ═══════════════════════════════════ */

  /** Patch de la tâche ouverte (ou d'une de ses sous-tâches) : appliqué à l'écran puis envoyé. */
  patch(id: number, p: ITaskPatch, immediate = false) {
    this.applyLocal(id, p);
    this.pending.set(id, { ...this.pending.get(id), ...p });
    clearTimeout(this.timers.get(id));
    if (immediate) this.flush(id);
    else this.timers.set(id, setTimeout(() => this.flush(id), SAVE_DELAY));
  }

  private applyLocal(id: number, p: ITaskPatch) {
    const apply = (t: ITask): ITask => {
      const next = { ...t, ...p } as ITask;
      if (p.labelIds) next.labels = this.store.labels().filter(l => p.labelIds!.includes(l.id));
      delete (next as Partial<ITaskPatch>).labelIds;
      return next;
    };
    this.task.update(t => (t.id === id ? apply(t) : { ...t, subtasks: (t.subtasks ?? []).map(s => (s.id === id ? apply(s) : s)) }));
  }

  private async flush(id: number) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    const p = this.pending.get(id);
    if (!p) return;
    this.pending.delete(id);
    if (p.title !== undefined && !p.title.trim()) {
      this.toast(this.t('A task needs a title.', 'Une tâche doit avoir un titre.'), 'warning');
      return;
    }

    const res = await this.api.update(id, p);
    if (!this.ok(res, this.t('Unable to save the task.', 'Impossible d\'enregistrer la tâche.'))) return;
    const saved = res.data!;

    if (id === this.task().id) {
      // Ne pas écraser une saisie en cours ; garder les sous-tâches chargées.
      if (!this.pending.has(id)) this.task.update(t => ({ ...saved, subtasks: saved.subtasks ?? t.subtasks }));
      if ((res.meta as { recurred?: boolean } | null)?.recurred) {
        this.toast(this.t(`Recurring task moved to ${this.formatDue(saved.dueDate)}.`, `Tâche récurrente reportée à ${this.formatDue(saved.dueDate).toLowerCase()}.`), 'success');
        // Ses sous-tâches ont été rouvertes.
        const full = await this.api.getOne(id);
        if (full.success && full.data) this.task.set(full.data);
      }
      this.changed.emit({ ...this.task() });
    } else {
      if (!this.pending.has(id)) this.task.update(t => ({ ...t, subtasks: (t.subtasks ?? []).map(s => (s.id === id ? saved : s)) }));
      this.emitWithCounts();
    }
    if (p.isDone !== undefined || p.labelIds || p.dueDate !== undefined) this.store.refreshCounts();
  }

  /** Les compteurs de sous-tâches de la carte suivent les modifications. */
  private emitWithCounts() {
    const t = this.task();
    const subs = t.subtasks ?? [];
    this.changed.emit({ ...t, subtaskCount: subs.length, subtaskDoneCount: subs.filter(s => s.isDone).length });
  }

  /* ═══ Champs ═══════════════════════════════════════════ */

  onTitle(e: Event) { this.patch(this.task().id, { title: (e.target as HTMLInputElement).value }); }

  onDescription(e: Event) {
    const el = e.target as HTMLTextAreaElement;
    this.fit(el);
    this.patch(this.task().id, { description: el.value || null });
  }

  toggleDone() { this.patch(this.task().id, { isDone: !this.task().isDone }, true); }

  setDue(value: string | null) {
    const p: ITaskPatch = { dueDate: value || null };
    // Une tâche récurrente garde une échéance : retirer la date arrête la répétition.
    if (!value && this.task().repeat !== 'none') p.repeat = 'none';
    this.patch(this.task().id, p, true);
  }

  setPriority(v: string) { this.patch(this.task().id, { priority: Number(v) as TaskPriority }, true); }

  setRepeat(v: string) {
    const p: ITaskPatch = { repeat: v as TaskRepeat };
    if (v !== 'none' && !this.task().dueDate) p.dueDate = todayIso();
    this.patch(this.task().id, p, true);
  }

  async setProject(v: string) {
    const t = this.task();
    const projectId = v === 'none' ? null : Number(v);
    if (projectId === t.projectId) return;
    const res = await this.api.move(t.id, { projectId });
    if (!this.ok(res, this.t('Unable to move the task.', 'Impossible de déplacer la tâche.'))) return;
    this.task.update(x => ({ ...x, projectId: res.data!.projectId, columnId: res.data!.columnId, isDone: res.data!.isDone }));
    const name = projectId ? this.store.projects().find(p => p.id === projectId)?.name : this.t('Inbox', 'Boîte de réception');
    this.toast(this.t(`Moved to ${name}.`, `Déplacée vers ${name}.`), 'success');
    this.changed.emit({ ...this.task() });
    this.store.refreshCounts();
  }

  /* ═══ Étiquettes ═══════════════════════════════════════ */

  toggleLabel(id: number) {
    const ids = this.labelIds();
    const has = ids.includes(id);
    if (!has && ids.length >= TASK_LIMITS.LABELS_PER_TASK) return;
    this.patch(this.task().id, { labelIds: has ? ids.filter(x => x !== id) : [...ids, id] }, true);
  }

  async createLabel() {
    if (!this.canCreateLabel()) return;
    const res = await this.api.createLabel(this.labelSearch().trim());
    if (!this.ok(res, this.t('Unable to create the label.', 'Impossible de créer l\'étiquette.'))) return;
    this.labelSearch.set('');
    await this.store.refreshLabels();
    this.toggleLabel(res.data!.id);
  }

  /* ═══ Sous-tâches ══════════════════════════════════════ */

  async addSubtask(input: HTMLInputElement) {
    const title = input.value.trim();
    if (!title || this.subtasks().length >= TASK_LIMITS.SUBTASKS_MAX) return;
    input.value = '';
    const res = await this.api.create({ title, parentId: this.task().id });
    if (!this.ok(res, this.t('Unable to add the subtask.', 'Impossible d\'ajouter la sous-tâche.'))) return;
    this.task.update(t => ({ ...t, subtasks: [...(t.subtasks ?? []), res.data!] }));
    this.emitWithCounts();
  }

  toggleSubtask(s: ITask) { this.patch(s.id, { isDone: !s.isDone }, true); }

  onSubtaskTitle(s: ITask, e: Event) { this.patch(s.id, { title: (e.target as HTMLInputElement).value }); }

  async deleteSubtask(s: ITask) {
    this.pending.delete(s.id);
    clearTimeout(this.timers.get(s.id));
    const res = await this.api.delete(s.id);
    if (!this.ok(res, this.t('Unable to delete the subtask.', 'Impossible de supprimer la sous-tâche.'))) return;
    this.task.update(t => ({ ...t, subtasks: (t.subtasks ?? []).filter(x => x.id !== s.id) }));
    this.emitWithCounts();
  }

  /* ═══ Suppression / fermeture ══════════════════════════ */

  async remove() {
    const t = this.task();
    const ok = await this.confirm.confirm({
      title:        this.t('Delete this task?', 'Supprimer cette tâche ?'),
      message:      t.subtaskCount
        ? this.t(`"${t.title}" and its ${t.subtaskCount} subtask(s) will be deleted for good.`, `« ${t.title} » et ses ${t.subtaskCount} sous-tâche(s) seront supprimées pour de bon.`)
        : this.t(`"${t.title}" will be deleted for good.`, `« ${t.title} » sera supprimée pour de bon.`),
      icon:         'ri-delete-bin-2-line',
      confirmLabel: this.t('Delete', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;
    this.pending.clear();
    const res = await this.api.delete(t.id);
    if (!this.ok(res, this.t('Unable to delete the task.', 'Impossible de supprimer la tâche.'))) return;
    this.toast(this.t('Task deleted.', 'Tâche supprimée.'));
    this.deleted.emit(t.id);
    this.store.refreshCounts();
  }

  close() { this.closed.emit(); }

  onBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.close();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.labelMenu()) this.labelMenu.set(false);
    else this.close();
  }

  @HostListener('document:mousedown', ['$event'])
  onDocMouseDown(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('.td-label-menu, .td-label-btn')) this.labelMenu.set(false);
  }

  /* ═══ Utilitaires ══════════════════════════════════════ */

  createdAt() {
    return new Intl.DateTimeFormat(this.lang() === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'medium' }).format(new Date(this.task().createdAt));
  }

  private autosize() {
    document.querySelectorAll<HTMLTextAreaElement>('.td-desc').forEach(el => this.fit(el));
  }

  private fit(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  private toast(message: string, type: 'default' | 'success' | 'warning' | 'danger' = 'default') {
    this.snackbar.show({ message, type, duration: 3000, icon: type === 'danger' ? 'ri-error-warning-line' : 'ri-check-line' });
  }

  private ok(res: IApiResponse<unknown>, fallback: string): boolean {
    if (res.success) return true;
    this.toast(res.code === 429
      ? this.t('Too many requests: try again in a moment.', 'Trop de requêtes : réessayez dans un instant.')
      : apiErrorMessage(res, fallback), 'danger');
    return false;
  }
}
