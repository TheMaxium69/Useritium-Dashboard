import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TyroUiLangService, TyroUiPageHeader, TyroUiSnackbarService } from 'tyrolium-ui';
import { apiErrorMessage } from '../../config/api';
import { TASK_LIMITS, TaskService } from '../../services/task.service';
import { Portal } from '../../shared/portal';
import { TaskBoard } from './task-board/task-board';
import { TaskLabels } from './task-labels/task-labels';
import { TaskList, TaskView } from './task-list/task-list';
import { TaskStore } from './task-store';

/** Tâches : vues de la liste, étiquettes et projets kanban. */
@Component({
  selector: 'page-tasks',
  imports: [
    RouterLink, RouterLinkActive, TyroUiPageHeader, Portal, TaskList, TaskBoard, TaskLabels,
  ],
  templateUrl: './tasks.html',
  styleUrls: ['../../shared/note-colors.css', './task-shared.css', './tasks.css'],
})
export class Tasks implements OnInit {
  readonly lang = inject(TyroUiLangService).lang;
  readonly store = inject(TaskStore);
  private readonly api      = inject(TaskService);
  private readonly router   = inject(Router);
  private readonly snackbar = inject(TyroUiSnackbarService);
  private readonly route    = inject(ActivatedRoute);

  readonly LIMITS = TASK_LIMITS;

  private readonly data   = toSignal(this.route.data, { initialValue: {} as Record<string, unknown> });
  private readonly params = toSignal(this.route.paramMap);

  readonly view      = computed(() => (this.data()['view'] as TaskView | 'project') ?? 'inbox');
  readonly paramId   = computed(() => Number(this.params()?.get('id')) || null);
  readonly projectId = computed(() => (this.view() === 'project' ? this.paramId() : null));
  readonly labelId   = computed(() => (this.view() === 'label' ? this.paramId() : null));

  readonly addingProject = signal(false);
  readonly labelsOpen    = signal(false);

  readonly views = computed(() => {
    const en = this.lang() === 'en';
    const o = this.store.overview();
    return [
      { link: '/tasks',          icon: 'ri-inbox-line',          label: en ? 'Inbox' : 'Boîte de réception', count: o.inbox,    alert: false, exact: true },
      { link: '/tasks/today',    icon: 'ri-calendar-event-line', label: en ? 'Today' : 'Aujourd\'hui',        count: o.today,    alert: false, exact: false },
      { link: '/tasks/upcoming', icon: 'ri-calendar-2-line',     label: en ? 'Upcoming' : 'À venir',          count: o.upcoming, alert: false, exact: false },
      { link: '/tasks/overdue',  icon: 'ri-alarm-warning-line',  label: en ? 'Overdue' : 'En retard',         count: o.overdue,  alert: o.overdue > 0, exact: false },
      { link: '/tasks/done',     icon: 'ri-checkbox-circle-line', label: en ? 'Completed' : 'Terminées',      count: o.completed, alert: false, exact: false },
    ];
  });

  async ngOnInit() {
    await this.store.refreshAll();
  }

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }

  /* ═══ Projets ══════════════════════════════════════════ */

  async createProject(input: HTMLInputElement) {
    const name = input.value.trim();
    if (!name) { this.addingProject.set(false); return; }
    const res = await this.api.createProject({ name });
    if (!res.success || !res.data) {
      this.toast(apiErrorMessage(res, this.t('Unable to create the project.', 'Impossible de créer le projet.')), 'danger');
      return;
    }
    input.value = '';
    this.addingProject.set(false);
    await this.store.refreshProjects();
    this.router.navigate(['/tasks/project', res.data.id]);
  }

  onLeftProject() {
    this.store.refreshProjects();
    this.router.navigate(['/tasks']);
  }

  /** L'étiquette affichée a été supprimée : retour à la boîte de réception. */
  onLabelDeleted(id: number) {
    if (this.labelId() === id) this.router.navigate(['/tasks']);
  }

  private toast(message: string, type: 'default' | 'success' | 'danger' = 'default') {
    this.snackbar.show({ message, type, duration: 3000, icon: type === 'danger' ? 'ri-error-warning-line' : 'ri-check-line' });
  }
}
