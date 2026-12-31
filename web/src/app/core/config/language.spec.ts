import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LANGUAGE } from './language';

const readLanguage = (locale: string) => {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }] });
  return TestBed.inject(LANGUAGE);
};

describe('LANGUAGE', () => {
  it.each(['es', 'es-CO'])('is Spanish in the Spanish site: %s', (locale) => {
    expect(readLanguage(locale)).toBe('es');
  });

  it('is English in the English site', () => {
    expect(readLanguage('en')).toBe('en');
  });
});
