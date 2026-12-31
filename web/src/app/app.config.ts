import { LocationStrategy, TrailingSlashPathLocationStrategy } from '@angular/common';
import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withI18nSupport } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

/** What Angular needs to start in the browser. The pages arrive already written: hydration keeps them as they are. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideClientHydration(withI18nSupport()),
    // GitHub Pages serves /privacy/ from its folder: the address keeps its slash.
    { provide: LocationStrategy, useClass: TrailingSlashPathLocationStrategy },
  ],
};
