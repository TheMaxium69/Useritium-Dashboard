import { ITyroUiApiResponse } from 'tyrolium-ui';
import { isDevMode } from '@angular/core';

/** Hors production : outils de développement (ex. simuler le clic sur un lien reçu par email). */
export const IS_DEV = isDevMode();

/** URL de base de tyrolium-api (Symfony) — Useritium v3. Jamais l'ancienne API Useritium. */
export const API_URL = IS_DEV
  ? 'http://localhost:8000'
  : 'https://api.tyrolium.fr';

/** Enveloppe des réponses de tyrolium-api (celle de TyroUiUserCurrentService). */
export type IApiResponse<T = unknown> = ITyroUiApiResponse<T>;

/** Erreurs de validation (422), une par champ. */
export interface IApiFieldError { field: string; message: string; rule?: string }

/** Erreurs de validation d'une réponse (champ `errors`, typé unknown par la lib). */
export function apiFieldErrors(res: IApiResponse): IApiFieldError[] {
  return Array.isArray(res.errors) ? res.errors as IApiFieldError[] : [];
}

/** meta.pagination des routes de liste (?page=1&limit=20, limit max 100). */
export interface IApiPagination {
  page:  number;
  limit: number;
  total: number;
  pages: number;
}

/** Les chemins d'image de l'API (ex. pp "/uploads/avatars/x.png") sont relatifs à API_URL. */
export function apiAsset(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return /^https?:\/\//.test(path) ? path : `${API_URL}${path}`;
}

/** Message à afficher pour une réponse en échec : 1re erreur de validation, sinon le message de l'API. */
export function apiErrorMessage(res: IApiResponse, fallback: string): string {
  return apiFieldErrors(res)[0]?.message || res.message || fallback;
}
