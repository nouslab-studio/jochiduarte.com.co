import { describe, expect, it } from 'vitest';
import {
  joinSite,
  listBlockedScripts,
  listBroken,
  listHeavy,
  listLeaks,
  listWrongCvs,
  weigh,
} from './publish-folder.mjs';

const CV = 'assets/cv/jose-luis-duarte-cv.pdf';
const files = (entries) => new Map(Object.entries(entries).map(([path, text]) => [path, Buffer.from(text)]));

const HOME =
  '<link href="styles.css"><script src="main.js"></script><a href="privacy/"></a><a href="/assets/cv/jose-luis-duarte-cv.pdf"></a>';
const PRIVACY =
  '<script src="privacy.js"></script><a href="mailto:me@example.com"></a><a href="tel:+573000000001">+57 300 000 0001</a>';

const built = (changes = {}) =>
  files({
    'index.html': HOME,
    'main.js': 'home',
    'privacy.js': 'me@example.com +573000000001',
    'styles.css': '',
    'privacy/index.html': PRIVACY,
    'es/index.html': HOME,
    'es/main.js': 'casa',
    'es/privacy.js': 'me@example.com +573000000001',
    'es/styles.css': '',
    'es/privacy/index.html': PRIVACY,
    'index.csr.html': '',
    'es/index.csr.html': '',
    [CV]: 'cv',
    [`es/${CV}`]: 'cv',
    ...changes,
  });

const join = (changes = {}) =>
  joinSite({
    built: built(changes.built),
    copied: new Set([CV]),
    moved: new Map(),
    before: new Map(),
    ...changes.parts,
  });

describe('joinSite', () => {
  it('leaves once what both languages share, and out what only a server uses', () => {
    const paths = [...join().keys()];
    expect(paths).toContain(CV);
    expect(paths).not.toContain(`es/${CV}`);
    expect(paths.filter((path) => path.endsWith('.csr.html'))).toEqual([]);
    expect(paths).toContain('es/main.js');
  });

  it('gives the CV in its two addresses', () => {
    const site = join();
    expect(listWrongCvs(site, Buffer.from('cv'))).toEqual([]);
    expect(listWrongCvs(site, Buffer.from('another'))).toHaveLength(2);
  });

  it('adds the pages of the old addresses, and never over a page of the site', () => {
    const site = join({ parts: { moved: new Map([['en/index.html', 'moved']]) } });
    expect(site.get('en/index.html').toString()).toBe('moved');
    expect(() => join({ parts: { moved: new Map([['es/index.html', 'moved']]) } })).toThrow('es/index.html');
  });

  it('keeps the files of the site of before, and never over those of this one', () => {
    const before = files({ 'js/main.js': 'before', 'cv/jose-luis-duarte-cv.pdf': 'old cv' });
    const site = join({ parts: { before } });
    expect(site.get('assets/js/main.js').toString()).toBe('before');
    expect(site.get(CV).toString()).toBe('cv');
  });
});

describe('listBroken', () => {
  it('finds nothing in a whole site', () => {
    expect(listBroken(join())).toEqual([]);
  });

  it.each([
    ['a script', { 'es/index.html': '<script src="gone.js"></script>' }, 'es/gone.js'],
    ['one size of a picture', { 'index.html': '<img srcset="/scene/a.webp 1w, /scene/b.webp 2w">' }, 'scene/b.webp'],
    [
      'the picture of a shared link',
      { 'index.html': '<meta content="https://jochiduarte.com.co/share/en.jpg">' },
      'share/en.jpg',
    ],
    [
      'what the styles name',
      { 'index.html': '<style>a{background:url(/scene/blind.webp)}</style>' },
      'scene/blind.webp',
    ],
  ])('finds %s that is not there', (_, changes, path) => {
    expect(listBroken(join({ built: changes })).join()).toContain(path);
  });

  it('finds a page that is not there', () => {
    const site = join();
    site.delete('es/privacy/index.html');
    expect(listBroken(site)).toContain('there is no es/privacy/index.html');
  });
});

describe('listLeaks', () => {
  it('lets the e-mail and the phone be in the privacy page', () => {
    expect(listLeaks(join())).toEqual([]);
  });

  it.each([
    ['the main screen', { 'index.html': `${HOME}+573000000001` }, 'index.html'],
    ['the main screen, as it is read', { 'index.html': `${HOME}+57 300 000 0001` }, 'index.html'],
    ['the main screen, without its country', { 'es/index.html': `${HOME}(300)&nbsp;000-0001` }, 'es/index.html'],
    ['the code of the main screen', { 'es/main.js': 'me@example.com' }, 'es/main.js'],
    ['code that no page names', { 'chunk.js': '+573000000001' }, 'chunk.js'],
  ])('finds them in %s', (_, changes, path) => {
    expect(listLeaks(join({ built: changes }))).toEqual([`${path} has the e-mail or the phone`]);
  });

  it('finds them in the page of an old address and in a file of the site of before', () => {
    const moved = new Map([['en/index.html', 'me@example.com']]);
    const site = join({ parts: { moved, before: files({ 'js/main.js': '300 000 0001' }) } });
    expect(listLeaks(site)).toEqual([
      'en/index.html has the e-mail or the phone',
      'assets/js/main.js has the e-mail or the phone',
    ]);
  });

  it('leaves the CV, which has the e-mail, to be compared with the approved one', () => {
    expect(listLeaks(join({ built: { [CV]: 'mailto:me@example.com' } }))).toEqual([]);
  });

  it('says so when it does not know what to look for', () => {
    expect(listLeaks(join({ built: { 'privacy/index.html': '' } }))).toHaveLength(1);
  });
});

describe('listBlockedScripts', () => {
  it('lets the files of the site and the data of Angular be', () => {
    const data = '<script id="ng-state" type="application/json">{}</script>';
    expect(listBlockedScripts(join({ built: { 'index.html': `${HOME}${data}` } }))).toEqual([]);
  });

  it('finds the scripts that the policy of the page blocks', () => {
    const scripts = '<script type="text/javascript" id="a">start()</script><script>start()</script>';
    const found = listBlockedScripts(join({ built: { 'es/index.html': `${HOME}${scripts}` } }));
    expect(found).toEqual(['es/index.html has a script inside, and its policy blocks it']);
  });
});

describe('weigh and listHeavy', () => {
  it('adds up what one visitor downloads', () => {
    const scene = { 'scene/backdrop-tall.webp': '12345', 'scene/jochi.webp': '123', 'scene/shutter-wide.webp': '1' };
    const gestures = { 'gestures/a.mov': '1234', 'gestures/a.webm': '12', 'gestures/b.webm': '1' };
    const weights = weigh(join({ built: { ...scene, ...gestures } }));
    expect(weights).toEqual({ phoneLayers: 8, computerLayers: 4, gestures: 4, codeAndLetters: 4 });
  });

  it('says what is over its limit', () => {
    expect(listHeavy({ a: 10, b: 11 }, { a: 10, b: 10 })).toEqual(['b weighs 11 bytes, and its limit is 10']);
  });
});
