import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import {
  ITyroUiDashNavItem, TyroUiConfirmModal, TyroUiDashboardLayout, TyroUiLangService, TyroUiSkeleton, TyroUiSnackbar, TyroUiUserCurrentService,
} from 'tyrolium-ui';
import { PUBLIC_PATHS } from './app.routes';
import { Login } from './pages/auth/login/login';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TyroUiDashboardLayout, TyroUiSkeleton, TyroUiConfirmModal, TyroUiSnackbar, Login],
  templateUrl: './app.html',
  styleUrl: './app.css',
  encapsulation: ViewEncapsulation.None,
})
export class App {
  readonly auth = inject(TyroUiUserCurrentService);

  constructor() {
    // Anciens jetons du Dashboard (avant le SSO de tyrolium-ui, clé tyro-sso-refresh) : effacés.
    for (const key of ['useritium-dashboard-refresh', 'useritium-dashboard-token']) localStorage.removeItem(key);
  }
  private readonly lang   = inject(TyroUiLangService).lang;
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects),
    ),
    { initialValue: location.pathname },
  );

  /** Inscription, vérification d'email, mot de passe : affichées sans session et hors layout. */
  readonly isPublicPage = computed(() => PUBLIC_PATHS.includes(this.url().split(/[?#]/)[0]));

  readonly PROJECT_NAME    = 'Useritium';
  readonly PROJECT_LOGO    = 'assets/tyrolium-ui/projects/Useritium.png';
  readonly PROJECT_LOGO_WHITE    = 'assets/tyrolium-ui/projects/Useritium-White.png';
  readonly PROJECT_UTILITY = 'Dashboard';

  readonly navItems = computed<ITyroUiDashNavItem[]>(() => {
    const en = this.lang() === 'en';
    return [
      { label: en ? 'Home' : 'Accueil', icon: 'ri-home-5-line', link: '/' },
      {
        label: en ? 'Productivity' : 'Productivité', icon: 'ri-flashlight-line', category: true, open: true,
        children: [
          { label: 'Notes',                     icon: 'ri-sticky-note-line', link: '/notes' },
          { label: en ? 'Tasks' : 'Tâches',     icon: 'ri-task-line',        link: '/tasks' },
          { label: 'Cloud',                     icon: 'ri-cloud-line',       link: '/cloud' },
        ],
      },
      {
        // Prestations en premier : c'est le cœur de Tyrolium.
        label: en ? 'Customer area' : 'Espace client', icon: 'ri-store-2-line', category: true, open: true,
        children: [
          { label: en ? 'Services' : 'Prestations', icon: 'ri-briefcase-4-line', link: '/prestations' },
          { label: en ? 'Websites' : 'Sites web',   icon: 'ri-global-line',      link: '/web-sites' },
          { label: en ? 'Servers' : 'Serveurs',     icon: 'ri-server-line',      link: '/servers' },
        ],
      },
      {
        label: en ? 'Settings' : 'Paramètres', icon: 'ri-settings-3-line', category: true, open: true,
        children: [
          { label: en ? 'My account' : 'Mon compte',             icon: 'ri-user-settings-line', link: '/account' },
          { label: en ? 'External connections' : 'Connexions externes', icon: 'ri-links-line', link: '/connections' },
          { label: en ? 'Billing' : 'Facturation',               icon: 'ri-bank-card-line',     link: '/billing' },
        ],
      },
    ];
  });
}
