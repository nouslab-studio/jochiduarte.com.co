import { LocationStrategy, TrailingSlashPathLocationStrategy } from '@angular/common';
import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withI18nSupport, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { keepWrittenPage } from './keep-written-page';

/** What Angular needs to start in the browser. The pages arrive already written: hydration keeps them as they are. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withNavigationErrorHandler(keepWrittenPage)),
    // Angular would write scripts inside the page to wake it up by parts, and the policy of the page blocks them. Here
    // nothing needs it: choosing works without Angular, and the pause button waits for it.
    provideClientHydration(withI18nSupport(), withNoIncrementalHydration()),
    // GitHub Pages serves /privacy/ from its folder: the address keeps its slash.
    { provide: LocationStrategy, useClass: TrailingSlashPathLocationStrategy },
  ],
};
