import { inject, Injectable } from '@angular/core';
import { IApiResponse } from '../config/api';
import { TyroUiUserCurrentService } from 'tyrolium-ui';
import { NoteColor } from './note.service';

/** Même palette que les notes. */
export type TaskColor = NoteColor;
/** 0 aucune, 1 basse, 2 moyenne, 3 haute, 4 urgente. */
export type TaskPriority = 0 | 1 | 2 | 3 | 4;
export type TaskRepeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ITaskLabel { id: number; name: string; color: TaskColor; taskCount?: number; }

export interface ITask {
  id:          number;
  title:       string;
  description: string | null;
  isDone:      boolean;
  completedAt: string | null;
  priority:    TaskPriority;
  /** Jour entier « YYYY-MM-DD ». */
  dueDate:     string | null;
  /** Ouverte et échéance passée (fuseau Europe/Paris). */
  isOverdue:   boolean;
  repeat:      TaskRepeat;
  position:    number;
  parentId:    number | null;
  projectId:   number | null;
  columnId:    number | null;
  labels:      ITaskLabel[];
  subtaskCount:     number;
  subtaskDoneCount: number;
  /** Absent sur le tableau kanban (get-board). */
  subtasks?:   ITask[];
  createdAt:   string;
  updatedAt:   string;
}

export interface ITaskOverview { inbox: number; completed: number; today: number; overdue: number; upcoming: number; }

export interface ITaskFilters {
  project?:  'none' | 'any' | number;
  status?:   'open' | 'done' | 'all';
  due?:      'today' | 'overdue' | 'upcoming' | 'nodate';
  priority?: TaskPriority;
  label?:    number;
  search?:   string;
  sort?:     'manual' | 'dueDate' | 'priority' | 'createdAt';
}

export interface ITaskCreate {
  title:        string;
  description?: string | null;
  priority?:    TaskPriority;
  dueDate?:     string | null;
  repeat?:      TaskRepeat;
  labelIds?:    number[];
  position?:    number;
  projectId?:   number;
  columnId?:    number;
  parentId?:    number;
}

export interface ITaskPatch {
  title?:       string;
  description?: string | null;
  priority?:    TaskPriority;
  dueDate?:     string | null;
  repeat?:      TaskRepeat;
  labelIds?:    number[];
  isDone?:      boolean;
}

export interface ITaskMove {
  position?:  number;
  columnId?:  number;
  projectId?: number | null;
  parentId?:  number;
}

export interface ITaskColumn {
  id:        number;
  projectId: number;
  name:      string;
  color:     TaskColor;
  position:  number;
  /** Indicatif : l'API ne bloque jamais un dépôt. */
  wipLimit:  number | null;
  /** Colonne « terminée » : y déposer une carte la termine. */
  isDone:    boolean;
  taskCount: number;
}

export interface ITaskProject {
  id:          number;
  name:        string;
  description: string | null;
  color:       TaskColor;
  isArchived:  boolean;
  position:    number;
  openCount:   number;
  doneCount:   number;
  columns?:    ITaskColumn[];
  createdAt:   string;
  updatedAt:   string;
}

export interface ITaskBoard {
  project: ITaskProject;
  columns: (ITaskColumn & { tasks: ITask[] })[];
}

export const TASK_LIMITS = {
  TITLE_MAX:        255,
  DESCRIPTION_MAX:  10000,
  SUBTASKS_MAX:     50,
  LABELS_PER_TASK:  10,
  LABELS_MAX:       50,
  LABEL_NAME_MAX:   50,
  PROJECTS_MAX:     50,
  PROJECT_NAME_MAX: 100,
  COLUMNS_MAX:      12,
  COLUMN_NAME_MAX:  50,
} as const;

const PAGE_LIMIT = 100;
const TASK    = '/useritium/task';
const PROJECT = '/useritium/task-project';

/** Tâches, étiquettes et projets kanban du compte connecté (le serveur filtre sur le token). */
@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly auth = inject(TyroUiUserCurrentService);

  private json(method: string, body?: unknown): RequestInit {
    return body === undefined ? { method } : { method, body: JSON.stringify(body) };
  }

  /* ─── Tâches ────────────────────────────────────────── */

  /** Tâches racines (sous-tâches dans `subtasks`), toutes pages confondues. */
  async getAll(filters: ITaskFilters = {}): Promise<IApiResponse<ITask[]>> {
    const tasks: ITask[] = [];
    for (let page = 1; ; page++) {
      const query = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== '') query.set(key, String(value));
      }
      const res = await this.auth.request<ITask[]>(`${TASK}/get-all-task?${query}`);
      if (!res.success) return res;
      tasks.push(...(res.data ?? []));
      if (page >= (res.meta?.pagination?.pages ?? 1)) return { ...res, data: tasks };
    }
  }

  getOne(id: number)                 { return this.auth.request<ITask>(`${TASK}/get-one-task/${id}`); }
  getOverview()                      { return this.auth.request<ITaskOverview>(`${TASK}/get-overview`); }
  create(task: ITaskCreate)          { return this.auth.request<ITask>(`${TASK}/post-create-task`, this.json('POST', task)); }
  /** meta.recurred = true : tâche récurrente reportée au lieu d'être fermée. */
  update(id: number, p: ITaskPatch)  { return this.auth.request<ITask>(`${TASK}/put-update-task/${id}`, this.json('PUT', p)); }
  move(id: number, m: ITaskMove)     { return this.auth.request<ITask>(`${TASK}/post-move-task/${id}`, this.json('POST', m)); }
  /** Définitif, sous-tâches comprises. */
  delete(id: number)                 { return this.auth.request<null>(`${TASK}/delete-task/${id}`, this.json('DELETE')); }
  deleteCompleted(project: 'none' | number = 'none') {
    return this.auth.request<{ deleted: number }>(`${TASK}/delete-completed-task?project=${project}`, this.json('DELETE'));
  }

  /* ─── Étiquettes ────────────────────────────────────── */

  getLabels()                                    { return this.auth.request<ITaskLabel[]>(`${TASK}/get-all-label`); }
  createLabel(name: string, color?: TaskColor)   { return this.auth.request<ITaskLabel>(`${TASK}/post-create-label`, this.json('POST', { name, color })); }
  updateLabel(id: number, p: { name?: string; color?: TaskColor }) {
    return this.auth.request<ITaskLabel>(`${TASK}/put-update-label/${id}`, this.json('PUT', p));
  }
  deleteLabel(id: number)                        { return this.auth.request<null>(`${TASK}/delete-label/${id}`, this.json('DELETE')); }

  /* ─── Projets ───────────────────────────────────────── */

  getProjects(archived = false) { return this.auth.request<ITaskProject[]>(`${PROJECT}/get-all-project?archived=${archived}`); }
  getBoard(id: number)          { return this.auth.request<ITaskBoard>(`${PROJECT}/get-board/${id}`); }
  createProject(p: { name: string; description?: string | null; color?: TaskColor }) {
    return this.auth.request<ITaskProject>(`${PROJECT}/post-create-project`, this.json('POST', p));
  }
  updateProject(id: number, p: { name?: string; description?: string | null; color?: TaskColor; isArchived?: boolean }) {
    return this.auth.request<ITaskProject>(`${PROJECT}/put-update-project/${id}`, this.json('PUT', p));
  }
  moveProject(id: number, position: number) {
    return this.auth.request<ITaskProject>(`${PROJECT}/post-move-project/${id}`, this.json('POST', { position }));
  }
  /** `tasks` obligatoire si le projet contient des cartes. */
  deleteProject(id: number, tasks?: 'delete' | 'keep') {
    return this.auth.request<null>(`${PROJECT}/delete-project/${id}${tasks ? `?tasks=${tasks}` : ''}`, this.json('DELETE'));
  }

  /* ─── Colonnes ──────────────────────────────────────── */

  createColumn(projectId: number, c: { name: string; color?: TaskColor; wipLimit?: number | null; isDone?: boolean; position?: number }) {
    return this.auth.request<ITaskColumn>(`${PROJECT}/post-create-column/${projectId}`, this.json('POST', c));
  }
  updateColumn(id: number, c: { name?: string; color?: TaskColor; wipLimit?: number | null; isDone?: boolean }) {
    return this.auth.request<ITaskColumn>(`${PROJECT}/put-update-column/${id}`, this.json('PUT', c));
  }
  moveColumn(id: number, position: number) {
    return this.auth.request<ITaskColumn>(`${PROJECT}/post-move-column/${id}`, this.json('POST', { position }));
  }
  /** `moveTo` obligatoire si la colonne contient des cartes. */
  deleteColumn(id: number, moveTo?: number) {
    return this.auth.request<null>(`${PROJECT}/delete-column/${id}${moveTo ? `?moveTo=${moveTo}` : ''}`, this.json('DELETE'));
  }
}

/* ─── Affichage ──────────────────────────────────────── */

export const PRIORITIES: { value: TaskPriority; fr: string; en: string; color: string; icon: string }[] = [
  { value: 0, fr: 'Aucune',  en: 'None',   color: 'var(--dash-text-muted)', icon: 'ri-flag-line' },
  { value: 1, fr: 'Basse',   en: 'Low',    color: '#3b82f6', icon: 'ri-flag-fill' },
  { value: 2, fr: 'Moyenne', en: 'Medium', color: '#f59e0b', icon: 'ri-flag-fill' },
  { value: 3, fr: 'Haute',   en: 'High',   color: '#f97316', icon: 'ri-flag-fill' },
  { value: 4, fr: 'Urgente', en: 'Urgent', color: '#ef4444', icon: 'ri-alarm-warning-fill' },
];

export const REPEATS: { value: TaskRepeat; fr: string; en: string }[] = [
  { value: 'none',    fr: 'Ne se répète pas', en: 'Does not repeat' },
  { value: 'daily',   fr: 'Tous les jours',   en: 'Every day' },
  { value: 'weekly',  fr: 'Toutes les semaines', en: 'Every week' },
  { value: 'monthly', fr: 'Tous les mois',    en: 'Every month' },
  { value: 'yearly',  fr: 'Tous les ans',     en: 'Every year' },
];

/** Date du jour au format API (fuseau local). */
export function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** « Aujourd'hui », « Demain », « Hier » ou date courte. */
export function formatDue(iso: string | null, lang: string): string {
  if (!iso) return '';
  const en = lang === 'en';
  if (iso === todayIso())   return en ? 'Today' : 'Aujourd\'hui';
  if (iso === todayIso(1))  return en ? 'Tomorrow' : 'Demain';
  if (iso === todayIso(-1)) return en ? 'Yesterday' : 'Hier';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const sameYear = y === new Date().getFullYear();
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(date);
}
