import { inject, Injectable } from '@angular/core';
import { IApiResponse } from '../config/api';
import { TyroUiUserCurrentService } from 'tyrolium-ui';

export type NoteType  = 'text' | 'checklist';
export type NoteView  = 'active' | 'archived' | 'trash';
/** Palette Keep ; « default » = pas de couleur. */
export const NOTE_COLORS = [
  'default', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'darkblue', 'purple', 'pink', 'brown', 'gray',
] as const;
export type NoteColor = typeof NOTE_COLORS[number];

export interface INoteItem { text: string; checked: boolean; }
export interface INoteLabel { id: number; name: string; noteCount?: number; }

export interface INote {
  id:         number;
  title:      string | null;
  content:    string | null;
  /** Fixé à la création. */
  type:       NoteType;
  items:      INoteItem[];
  color:      NoteColor;
  isPinned:   boolean;
  isArchived: boolean;
  trashedAt:  string | null;
  /** Suppression définitive (corbeille + 30 jours). */
  purgeAt:    string | null;
  labels:     INoteLabel[];
  createdAt:  string;
  updatedAt:  string;
}

export interface INoteFilters {
  view?:   NoteView;
  label?:  number;
  color?:  NoteColor;
  type?:   NoteType;
  search?: string;
}

/** Champs modifiables (PUT partiel : seuls les champs envoyés changent). */
export interface INotePatch {
  title?:      string | null;
  content?:    string | null;
  /** Liste complète, dans l'ordre voulu (remplace l'existante). */
  items?:      INoteItem[];
  color?:      NoteColor;
  isPinned?:   boolean;
  isArchived?: boolean;
  /** Remplace la liste d'étiquettes. */
  labelIds?:   number[];
}

export const NOTE_LIMITS = {
  TITLE_MAX:      255,
  CONTENT_MAX:    20000,
  ITEMS_MAX:      200,
  ITEM_TEXT_MAX:  500,
  LABELS_PER_NOTE: 20,
  LABELS_MAX:     50,
  LABEL_NAME_MAX: 50,
} as const;

const PAGE_LIMIT = 100;
const BASE = '/useritium/note';

/** Notes façon Google Keep du compte connecté (le serveur filtre sur le token). */
@Injectable({ providedIn: 'root' })
export class NoteService {
  private readonly auth = inject(TyroUiUserCurrentService);

  /** Toutes les pages d'une vue (le quota est de 1000 notes par compte). */
  async getAll(filters: INoteFilters = {}): Promise<IApiResponse<INote[]>> {
    const notes: INote[] = [];
    for (let page = 1; ; page++) {
      const query = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== '') query.set(key, String(value));
      }
      const res = await this.auth.request<INote[]>(`${BASE}/get-all-note?${query}`);
      if (!res.success) return res;
      notes.push(...(res.data ?? []));
      if (page >= (res.meta?.pagination?.pages ?? 1)) return { ...res, data: notes };
    }
  }

  create(note: INotePatch & { type: NoteType }) {
    return this.auth.request<INote>(`${BASE}/post-create-note`, { method: 'POST', body: JSON.stringify(clean(note)) });
  }

  update(id: number, patch: INotePatch) {
    return this.auth.request<INote>(`${BASE}/put-update-note/${id}`, { method: 'PUT', body: JSON.stringify(clean(patch)) });
  }

  /** Envoie à la corbeille (désépingle). */
  trash(id: number) {
    return this.auth.request<INote>(`${BASE}/delete-note/${id}`, { method: 'DELETE' });
  }

  restore(id: number) {
    return this.auth.request<INote>(`${BASE}/post-restore-note/${id}`, { method: 'POST' });
  }

  /** Uniquement depuis la corbeille. */
  deleteForever(id: number) {
    return this.auth.request<null>(`${BASE}/delete-note-forever/${id}`, { method: 'DELETE' });
  }

  emptyTrash() {
    return this.auth.request<{ deleted: number }>(`${BASE}/delete-empty-trash`, { method: 'DELETE' });
  }

  getLabels() {
    return this.auth.request<INoteLabel[]>(`${BASE}/get-all-label`);
  }

  createLabel(name: string) {
    return this.auth.request<INoteLabel>(`${BASE}/post-create-label`, { method: 'POST', body: JSON.stringify({ name }) });
  }

  renameLabel(id: number, name: string) {
    return this.auth.request<INoteLabel>(`${BASE}/put-update-label/${id}`, { method: 'PUT', body: JSON.stringify({ name }) });
  }

  /** Les notes qui la portaient sont conservées. */
  deleteLabel(id: number) {
    return this.auth.request<null>(`${BASE}/delete-label/${id}`, { method: 'DELETE' });
  }
}

/** Les cases vides sont refusées par l'API (422) : on les retire avant envoi. */
function clean<T extends INotePatch>(patch: T): T {
  if (!patch.items) return patch;
  return { ...patch, items: patch.items.filter(i => i.text.trim() !== '').map(i => ({ text: i.text.trim(), checked: i.checked })) };
}

/** Une note est vide si elle n'a ni titre, ni contenu, ni case remplie. */
export function isNoteEmpty(n: { title?: string | null; content?: string | null; items?: INoteItem[] }): boolean {
  return !n.title?.trim() && !n.content?.trim() && !(n.items ?? []).some(i => i.text.trim() !== '');
}
