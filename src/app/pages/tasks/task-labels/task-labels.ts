import { Component, EventEmitter, HostListener, inject, Output, signal } from '@angular/core';
import { TyroUiAlert, TyroUiButton, TyroUiConfirmService, TyroUiLangService } from 'tyrolium-ui';
import { apiErrorMessage } from '../../../config/api';
import { NoteColor } from '../../../services/note.service';
import { ITaskLabel, TASK_LIMITS, TaskService } from '../../../services/task.service';
import { ColorPalette } from '../../../shared/color-palette/color-palette';
import { TaskStore } from '../task-store';

/**
 * Fenêtre de gestion des étiquettes de tâches (créer, renommer, couleur, supprimer).
 * À afficher avec `appPortal` sur la balise.
 */
@Component({
  selector: 'app-task-labels',
  imports: [TyroUiAlert, TyroUiButton, ColorPalette],
  templateUrl: './task-labels.html',
  styleUrls: ['../../../shared/note-colors.css', '../task-shared.css', './task-labels.css'],
})
export class TaskLabels {
  readonly lang = inject(TyroUiLangService).lang;
  readonly store = inject(TaskStore);
  private readonly api     = inject(TaskService);
  private readonly confirm = inject(TyroUiConfirmService);

  readonly LIMITS = TASK_LIMITS;

  @Output() closed       = new EventEmitter<void>();
  @Output() deletedLabel = new EventEmitter<number>();

  readonly labelError = signal<string | null>(null);
  readonly paletteFor = signal<number | null>(null);

  t(en: string, fr: string) { return this.lang() === 'en' ? en : fr; }

  async createLabel(input: HTMLInputElement) {
    const name = input.value.trim();
    if (!name) return;
    this.labelError.set(null);
    const res = await this.api.createLabel(name);
    if (!res.success) { this.labelError.set(apiErrorMessage(res, this.t('Unable to create the label.', 'Impossible de créer l\'étiquette.'))); return; }
    input.value = '';
    this.store.refreshLabels();
  }

  async renameLabel(l: ITaskLabel, input: HTMLInputElement) {
    const name = input.value.trim();
    if (!name || name === l.name) { input.value = l.name; return; }
    this.labelError.set(null);
    const res = await this.api.updateLabel(l.id, { name });
    if (!res.success) {
      input.value = l.name;
      this.labelError.set(apiErrorMessage(res, this.t('Unable to rename the label.', 'Impossible de renommer l\'étiquette.')));
      return;
    }
    this.store.refreshLabels();
  }

  async setLabelColor(l: ITaskLabel, color: NoteColor) {
    this.paletteFor.set(null);
    const res = await this.api.updateLabel(l.id, { color });
    if (!res.success) { this.labelError.set(apiErrorMessage(res, this.t('Unable to update the label.', 'Impossible de modifier l\'étiquette.'))); return; }
    this.store.refreshLabels();
  }

  async deleteLabel(l: ITaskLabel) {
    const ok = await this.confirm.confirm({
      title:        this.t('Delete this label?', 'Supprimer cette étiquette ?'),
      message:      this.t(`"${l.name}" will be removed from your tasks. The tasks are kept.`, `« ${l.name} » sera retirée de vos tâches. Les tâches sont conservées.`),
      icon:         'ri-price-tag-3-line',
      confirmLabel: this.t('Delete', 'Supprimer'),
      cancelLabel:  this.t('Cancel', 'Annuler'),
      type:         'danger',
    });
    if (!ok) return;
    const res = await this.api.deleteLabel(l.id);
    if (!res.success) { this.labelError.set(apiErrorMessage(res, this.t('Unable to delete the label.', 'Impossible de supprimer l\'étiquette.'))); return; }
    await this.store.refreshLabels();
    this.deletedLabel.emit(l.id);
  }

  onBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape() { this.closed.emit(); }

  @HostListener('document:mousedown', ['$event'])
  onDocMouseDown(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('.tp-palette, .tp-dot-btn')) this.paletteFor.set(null);
  }
}
