import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { TyroSsoService, TyroUiAuthService } from 'tyrolium-ui';
import { routes } from './app.routes';
import { DashAuthService } from './services/dash-auth.service';
import { DashNoSsoService } from './services/dash-no-sso.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Dashboard = Useritium v3 (tyrolium-api), isolé de la v2 utilisée par les autres sites du workspace.
    // Les composants tyrolium-ui (layout) injectent TyroUiAuthService → auth v3 du Dashboard,
    // et le SSO v2 (sso.tyrolium.fr, injecté par les services thème/langue) est neutralisé.
    { provide: TyroUiAuthService, useExisting: DashAuthService },
    { provide: TyroSsoService,    useExisting: DashNoSsoService },
  ],
};
