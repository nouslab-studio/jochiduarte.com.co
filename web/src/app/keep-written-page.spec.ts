import { ApplicationRef, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withNavigationErrorHandler } from '@angular/router';
import { keepWrittenPage } from './keep-written-page';

const CUT = new TypeError('Importing a module script failed.');

/** Opens a page whose code is cut half way, and says whether Angular ends up with nothing pending. */
const openCutPage = async (platform: 'browser' | 'server') => {
  TestBed.configureTestingModule({
    providers: [
      { provide: PLATFORM_ID, useValue: platform },
      provideRouter(
        [{ path: 'cut', loadComponent: () => Promise.reject(CUT) }],
        withNavigationErrorHandler(keepWrittenPage),
      ),
    ],
  });
  const error = await TestBed.inject(Router)
    .navigateByUrl('/cut')
    .catch((reason: unknown) => reason);
  const isDone = await Promise.race([
    TestBed.inject(ApplicationRef)
      .whenStable()
      .then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 50)),
  ]);
  return { error, isDone };
};

describe('keepWrittenPage', () => {
  it('leaves Angular waiting when the code of the page is cut, so that it erases nothing', async () => {
    expect(await openCutPage('browser')).toEqual({ error: CUT, isDone: false });
  });

  it('holds nothing when the site is built', async () => {
    expect(await openCutPage('server')).toEqual({ error: CUT, isDone: true });
  });
});
