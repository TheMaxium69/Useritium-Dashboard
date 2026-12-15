import { Routes } from '@angular/router';
import { TyroUiNotFound } from 'tyrolium-ui';

import { Home }           from './pages/home/home';
import { Account }        from './pages/account/account';
import { Prestations }    from './pages/prestations/prestations';
import { Servers }        from './pages/servers/servers';
import { WebSites }       from './pages/web-sites/web-sites';
import { Notes }          from './pages/notes/notes';
import { Tasks }          from './pages/tasks/tasks';
import { Cloud }          from './pages/cloud/cloud';
import { Billing }        from './pages/billing/billing';
import { Connections }    from './pages/connections/connections';
import { OAuthAuthorize } from './pages/oauth-authorize/oauth-authorize';
import { Register }       from './pages/auth/register/register';
import { ForgotPassword } from './pages/auth/forgot-password/forgot-password';
import { ResetPassword }  from './pages/auth/reset-password/reset-password';
import { VerifyEmail }    from './pages/auth/verify-email/verify-email';

export { PUBLIC_PATHS } from './config/public-paths';

export const routes: Routes = [
  { path: '',                     component: Home, pathMatch: 'full' },
  { path: 'account',              component: Account },
  { path: 'connections',          component: Connections },
  { path: 'oauth/authorize',      component: OAuthAuthorize },
  { path: 'billing',              component: Billing },
  { path: 'cloud',                component: Cloud },
  { path: 'prestations',          component: Prestations },
  { path: 'servers',              component: Servers },
  { path: 'web-sites',            component: WebSites },
  { path: 'notes',                component: Notes },
  { path: 'tasks',                component: Tasks, data: { view: 'inbox' } },
  { path: 'tasks/today',          component: Tasks, data: { view: 'today' } },
  { path: 'tasks/upcoming',       component: Tasks, data: { view: 'upcoming' } },
  { path: 'tasks/overdue',        component: Tasks, data: { view: 'overdue' } },
  { path: 'tasks/done',           component: Tasks, data: { view: 'done' } },
  { path: 'tasks/label/:id',      component: Tasks, data: { view: 'label' } },
  { path: 'tasks/project/:id',    component: Tasks, data: { view: 'project' } },

  { path: 'register',             component: Register },
  { path: 'forgot-password',      component: ForgotPassword },
  { path: 'reset-password',       component: ResetPassword },
  { path: 'verify-email',         component: VerifyEmail },

  { path: '**',                   component: TyroUiNotFound },
];
