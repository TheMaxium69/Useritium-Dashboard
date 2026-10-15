import { Routes } from '@angular/router';
import { TyroUiNotFound } from 'tyrolium-ui';

import { Home }           from './pages/home/home';
import { Account }        from './pages/account/account';
import { Messages }       from './pages/workspace/messages/messages';
import { Notes }          from './pages/workspace/notes/notes';
import { Documents }      from './pages/workspace/documents/documents';
import { Cloud }          from './pages/workspace/cloud/cloud';
import { Prestations }    from './pages/products/prestations/prestations';
import { Servers }        from './pages/products/servers/servers';
import { Games }          from './pages/products/games/games';
import { Tyroserv }       from './pages/services/tyroserv/tyroserv';
import { Gamenium }       from './pages/services/gamenium/gamenium';
import { Register }       from './pages/auth/register/register';
import { ForgotPassword } from './pages/auth/forgot-password/forgot-password';
import { ResetPassword }  from './pages/auth/reset-password/reset-password';
import { VerifyEmail }    from './pages/auth/verify-email/verify-email';

/** Pages accessibles sans session, affichées hors du layout (voir app.html). */
export const PUBLIC_PATHS = ['/register', '/forgot-password', '/reset-password', '/verify-email'];

export const routes: Routes = [
  { path: '',                     component: Home },
  { path: 'account',              component: Account },
  { path: 'workspace/messages',   component: Messages },
  { path: 'workspace/notes',      component: Notes },
  { path: 'workspace/documents',  component: Documents },
  { path: 'workspace/cloud',      component: Cloud },
  { path: 'products/prestations', component: Prestations },
  { path: 'products/servers',     component: Servers },
  { path: 'products/games',       component: Games },
  { path: 'services/tyroserv',    component: Tyroserv },
  { path: 'services/gamenium',    component: Gamenium },

  { path: 'register',             component: Register },
  { path: 'forgot-password',      component: ForgotPassword },
  { path: 'reset-password',       component: ResetPassword },
  { path: 'verify-email',         component: VerifyEmail },

  { path: '**',                   component: TyroUiNotFound },
];
