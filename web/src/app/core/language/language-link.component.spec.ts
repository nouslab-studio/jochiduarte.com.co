import { TestBed } from '@angular/core/testing';
import { clearTranslations, loadTranslations } from '@angular/localize';
import spanish from '../../../locale/messages.es.json';
import { type Language, LANGUAGE, type PagePath } from '../config/language';
import { LanguageLinkComponent } from './language-link.component';

const renderLink = async (language: Language, path?: PagePath) => {
  TestBed.configureTestingModule({ providers: [{ provide: LANGUAGE, useValue: language }] });
  const fixture = TestBed.createComponent(LanguageLinkComponent);
  if (path !== undefined) fixture.componentRef.setInput('path', path);
  await fixture.whenStable();
  const host = fixture.nativeElement as HTMLElement;
  const link = host.querySelector('a');
  if (!link) throw new Error('There is no link.');
  return { host, link };
};

describe('LanguageLinkComponent', () => {
  afterEach(() => clearTranslations());

  it.each([
    { language: 'en', path: undefined, address: '/es/', other: 'es' },
    { language: 'en', path: '', address: '/es/', other: 'es' },
    { language: 'en', path: 'privacy/', address: '/es/privacy/', other: 'es' },
    { language: 'es', path: undefined, address: '/', other: 'en' },
    { language: 'es', path: '', address: '/', other: 'en' },
    { language: 'es', path: 'privacy/', address: '/privacy/', other: 'en' },
  ] as const)('leads from $language, with the path $path, to $address', async ({ language, path, address, other }) => {
    const { link } = await renderLink(language, path);
    expect(link.getAttribute('href')).toBe(address);
    expect(link.getAttribute('hreflang')).toBe(other);
    expect(link.getAttribute('lang')).toBe(other);
  });

  it('says the whole name of the other language, and nothing else', async () => {
    const { link } = await renderLink('en');
    expect(link.textContent?.trim()).toBe('Español');
  });

  it('says it in English in the Spanish site', async () => {
    loadTranslations({ 'language.other': spanish.translations['language.other'] });
    // Angular reads the texts of a component once: a change to it makes it read them again.
    TestBed.overrideComponent(LanguageLinkComponent, { set: { providers: [] } });
    const { link } = await renderLink('es');
    expect(link.textContent?.trim()).toBe('English');
  });

  it('has the id by which the script of the language keeps the choice, and the classes of the design', async () => {
    const { link } = await renderLink('en');
    expect(link.id).toBe('other-language');
    expect(link.className).toBe('button language');
  });

  it('hides the world from screen readers', async () => {
    const { link } = await renderLink('en');
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('adds no box of its own to the row where it stands', async () => {
    const { host } = await renderLink('en');
    expect(getComputedStyle(host).display).toBe('contents');
  });
});
