import { Component, computed, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { TyroUiLangService } from 'tyrolium-ui';
import { formatDue, ITask, PRIORITIES, todayIso } from '../../../services/task.service';
import { TaskStore } from '../task-store';

/** Ligne de tâche : case, titre, échéance, sous-tâches, étiquettes, projet. */
@Component({
  selector: 'app-task-row',
  templateUrl: './task-row.html',
  styleUrls: ['../../../shared/note-colors.css', '../task-shared.css', './task-row.css'],
})
export class TaskRow {
  readonly lang = inject(TyroUiLangService).lang;
  private readonly store = inject(TaskStore);

  @Input({ required: true }) set task(t: ITask) { this.tk.set(t); }
  /** Affiche le projet de la tâche (vues transverses). */
  @Input() showProject = false;
  @Output() opened  = new EventEmitter<void>();
  @Output() toggled = new EventEmitter<void>();
  /** Coche d'une sous-tâche depuis la liste dépliée. */
  @Output() subToggled = new EventEmitter<ITask>();

  readonly tk = signal<ITask>(null!);
  readonly expanded = signal(false);

  readonly prio = computed(() => PRIORITIES[this.tk().priority]);
  readonly project = computed(() => this.store.projects().find(p => p.id === this.tk().projectId) ?? null);
  readonly isToday = computed(() => this.tk().dueDate === todayIso());

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }
  due() { return formatDue(this.tk().dueDate, this.lang()); }

  toggle(e: Event) { e.stopPropagation(); this.toggled.emit(); }

  expand(e: Event) { e.stopPropagation(); this.expanded.update(x => !x); }

  toggleSub(e: Event, s: ITask) { e.stopPropagation(); this.subToggled.emit(s); }
}
