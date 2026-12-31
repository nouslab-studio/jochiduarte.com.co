import type { Routes } from '@angular/router';

/**
 * The addresses of the site, the same in each language. From one page to another the browser loads again, with a plain
 * link, so an old tab never asks for code that is gone. An address that is not here never reaches Angular: `404.html`
 * and the pages of the old addresses are written by `scripts/moved.mjs`.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/pages/home/home.page').then(({ HomePage }) => HomePage),
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/privacy/pages/privacy/privacy.page').then(({ PrivacyPage }) => PrivacyPage),
  },
];
