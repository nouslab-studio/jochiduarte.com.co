import { inject, InjectionToken, LOCALE_ID } from '@angular/core';

/** The languages of the site. */
export type Language = 'en' | 'es';

/** Where each page is, from the home of its language. */
export type PagePath = '' | 'privacy/';

/** Where the home of each language is, from the root of the site. */
export const LANGUAGE_HOMES: Readonly<Record<Language, string>> = { en: '/', es: '/es/' };

/** The language of the page that is open. Each language is built apart, so it never changes while the page is open. */
export const LANGUAGE = new InjectionToken<Language>('LANGUAGE', {
  providedIn: 'root',
  factory: () => (inject(LOCALE_ID).startsWith('es') ? 'es' : 'en'),
});
