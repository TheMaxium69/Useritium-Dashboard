import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import {
  ITyroUiDashNavItem, TyroUiConfirmModal, TyroUiDashboardLayout, TyroUiSkeleton, TyroUiSnackbar,
} from 'tyrolium-ui';
import { PUBLIC_PATHS } from './app.routes';
import { Login } from './pages/auth/login/login';
import { DashAuthService } from './services/dash-auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TyroUiDashboardLayout, TyroUiSkeleton, TyroUiConfirmModal, TyroUiSnackbar, Login],
  templateUrl: './app.html',
  styleUrl: './app.css',
  encapsulation: ViewEncapsulation.None,
})
export class App {
  readonly auth = inject(DashAuthService);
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

  readonly navItems: ITyroUiDashNavItem[] = [
    { label: 'Dashboard',  icon: 'ri-home-4-line',         link: '/' },
    { label: 'Compte',     icon: 'ri-shield-user-line',    link: '/account' },
    {
      label: 'Workspace', icon: 'ri-archive-drawer-line',  open: false,
      children: [
        { label: 'Messagerie', icon: 'ri-mail-line',        link: '/workspace/messages' },
        { label: 'Notes',      icon: 'ri-sticky-note-line', link: '/workspace/notes' },
        { label: 'Documents',  icon: 'ri-file-line',        link: '/workspace/documents' },
        { label: 'Cloud',      icon: 'ri-cloud-line',       link: '/workspace/cloud' },
      ],
    },
    {
      label: 'Produits', icon: 'ri-price-tag-3-line', open: false,
      children: [
        { label: 'Prestations', icon: 'ri-hand-coin-line', link: '/products/prestations' },
        { label: 'Serveurs',    icon: 'ri-server-line',    link: '/products/servers' },
        { label: 'Jeux',        icon: 'ri-gamepad-line',   link: '/products/games' },
      ],
    },
    {
      label: 'Services', icon: 'ri-stack-line', open: false,
      children: [
        { label: 'TyroServ', icon: 'ri-sword-line',      iconImg: 'assets/tyrolium-ui/projects/TyroServ.png',       link: '/services/tyroserv' },
        { label: 'Gamenium', icon: 'ri-controller-line', iconImg: 'assets/tyrolium-ui/projects/Gamenium-White.png', link: '/services/gamenium' },
      ],
    },
  ];
}
