import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideTyroUiSso } from 'tyrolium-ui';
import { routes } from './app.routes';
import { PUBLIC_PATHS } from './config/public-paths';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // SSO Useritium v3 de tyrolium-ui (TyroUiUserCurrentService) : remplace TyroUiAuthService
    // pour le layout, et le relais v2 (thème et langue suivent le compte).
    provideTyroUiSso({ publicPaths: PUBLIC_PATHS }),
  ],
};
