import { inject, Injectable, signal } from '@angular/core';
import { ITaskLabel, ITaskOverview, ITaskProject, TaskService } from '../../services/task.service';

/** Données partagées par la barre latérale, la liste et le tableau (compteurs, projets, étiquettes). */
@Injectable({ providedIn: 'root' })
export class TaskStore {
  private readonly api = inject(TaskService);

  readonly overview = signal<ITaskOverview>({ inbox: 0, completed: 0, today: 0, overdue: 0, upcoming: 0 });
  readonly projects = signal<ITaskProject[]>([]);
  readonly labels   = signal<ITaskLabel[]>([]);

  async refreshAll() {
    await Promise.all([this.refreshOverview(), this.refreshProjects(), this.refreshLabels()]);
  }

  async refreshOverview() {
    const res = await this.api.getOverview();
    if (res.success && res.data) this.overview.set(res.data);
  }

  async refreshProjects() {
    const res = await this.api.getProjects();
    if (res.success) this.projects.set(res.data ?? []);
  }

  async refreshLabels() {
    const res = await this.api.getLabels();
    if (res.success) this.labels.set(res.data ?? []);
  }

  /** Après toute modification de tâche : compteurs de la barre latérale et des projets. */
  async refreshCounts() {
    await Promise.all([this.refreshOverview(), this.refreshProjects(), this.refreshLabels()]);
  }
}
