import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../config/app-config';
import { LANGUAGE, type Language } from '../config/language';
import type { PageHead } from './page-head';
import { PageHeadService } from './page-head.service';

const HOME: PageHead = { title: 'Jochi Duarte', description: 'Who he is.', path: '' };

const PRIVACY: PageHead = { title: 'Privacy · Jochi Duarte', description: 'What is kept.', path: 'privacy/' };

const SITE = 'https://site.test';

const ALT =
  'At night, a workshop with its shutter half open and warm light inside. I’m sitting at the entrance with my bass, ' +
  'and next to me is Django, a gray French bulldog wearing headphones.';

const setUp = (language: Language = 'en') => {
  TestBed.configureTestingModule({
    providers: [
      { provide: LANGUAGE, useValue: language },
      { provide: APP_CONFIG, useValue: { siteAddress: SITE } },
    ],
  });
  return { service: TestBed.inject(PageHeadService), document: TestBed.inject(DOCUMENT) };
};

/** Every tag of the head that names or links something, as `name=content`, in no particular order. */
const readTags = (document: Document): string[] => {
  const metas = [...document.head.querySelectorAll('meta[name], meta[property]')].map(
    (meta) => `${meta.getAttribute('name') ?? meta.getAttribute('property')}=${meta.getAttribute('content')}`,
  );
  const links = [...document.head.querySelectorAll('link[rel]')].map((link) => {
    const language = link.getAttribute('hreflang');
    return `${link.getAttribute('rel')}${language ? ` ${language}` : ''}=${link.getAttribute('href')}`;
  });
  return [...metas, ...links].sort();
};

const expectedTags = (page: PageHead, language: Language): string[] => {
  const english = `${SITE}/${page.path}`;
  const spanish = `${SITE}/es/${page.path}`;
  const url = language === 'es' ? spanish : english;
  return [
    `description=${page.description}`,
    `canonical=${url}`,
    `alternate en=${english}`,
    `alternate es=${spanish}`,
    `alternate x-default=${english}`,
    'og:type=website',
    `og:url=${url}`,
    'og:site_name=Jochi Duarte',
    `og:title=${page.title}`,
    `og:description=${page.description}`,
    `og:locale=${language === 'es' ? 'es_CO' : 'en_US'}`,
    `og:image=${SITE}/share/${language}.jpg`,
    'og:image:type=image/jpeg',
    'og:image:width=1200',
    'og:image:height=630',
    `og:image:alt=${ALT}`,
    'twitter:card=summary_large_image',
  ].sort();
};

describe('PageHeadService', () => {
  afterEach(() => {
    const head = TestBed.inject(DOCUMENT).head;
    head.querySelectorAll('title, meta, link').forEach((tag) => tag.remove());
  });

  it.each([
    ['home', 'en', HOME],
    ['home', 'es', HOME],
    ['privacy page', 'en', PRIVACY],
    ['privacy page', 'es', PRIVACY],
  ] as const)('writes every tag of the %s in %s', (_name, language, page) => {
    const { service, document } = setUp(language);

    service.write(page);

    expect(document.title).toBe(page.title);
    expect(readTags(document)).toEqual(expectedTags(page, language));
  });

  it('leaves one of each when the same page is written twice', () => {
    const { service, document } = setUp();

    service.write(HOME);
    service.write(HOME);

    expect(document.head.querySelectorAll('title')).toHaveLength(1);
    expect(readTags(document)).toEqual(expectedTags(HOME, 'en'));
  });

  it('leaves nothing of a page on the one written after it', () => {
    const { service, document } = setUp();

    service.write(HOME);
    service.write(PRIVACY);

    expect(document.title).toBe(PRIVACY.title);
    expect(readTags(document)).toEqual(expectedTags(PRIVACY, 'en'));
  });

  it('keeps the tags of the head that are not its own', () => {
    const { service, document } = setUp();
    document.head.insertAdjacentHTML(
      'beforeend',
      '<meta name="theme-color" content="#0b1a21"><link rel="icon" href="/favicon.svg">',
    );

    service.write(HOME);

    expect(readTags(document)).toEqual(
      [...expectedTags(HOME, 'en'), 'theme-color=#0b1a21', 'icon=/favicon.svg'].sort(),
    );
  });
});
