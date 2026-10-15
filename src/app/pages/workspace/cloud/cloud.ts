import { Component } from '@angular/core';

@Component({
  selector: 'page-cloud',
  imports: [],
  templateUrl: './cloud.html',
  styleUrl: './cloud.css',
})
export class Cloud {
  storageUsed  = 3.2;
  storageTotal = 10;

  get storagePercent(): number {
    return Math.round((this.storageUsed / this.storageTotal) * 100);
  }

  recentFiles = [
    { name: 'Photos vacances 2024.zip', size: '1.4 Go',  date: '2025-06-10', icon: 'ri-folder-zip-line',  color: '#f59e0b' },
    { name: 'backup-db-2025-06.sql.gz', size: '540 Mo',  date: '2025-06-15', icon: 'ri-database-2-line',  color: '#22c55e' },
    { name: 'documents-perso',          size: '820 Mo',  date: '2025-06-20', icon: 'ri-folder-3-line',    color: '#0533c8' },
    { name: 'media',                    size: '460 Mo',  date: '2025-06-22', icon: 'ri-folder-music-line', color: '#7c3aed' },
  ];
}
