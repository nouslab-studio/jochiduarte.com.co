import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const script = await readFile(new URL('../public/language.js', import.meta.url), 'utf8');
const SITE = 'https://example.com';
/** A script that never ends fails its test instead of holding it. */
const SCRIPT_TIMEOUT_MS = 1000;

const refuse = () => {
  throw new Error('blocked');
};

/** The ways a browser has of not letting the site keep anything. */
const BLOCKED_STORAGES = {
  'every call throws': { get: () => ({ getItem: refuse, setItem: refuse }) },
  'the storage itself throws': { get: refuse },
  'there is no storage': { get: () => null },
};

function fakeStorage(saved) {
  const items = new Map(saved ? [['language', saved]] : []);
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
}

/** What the script finds in a browser that opens `address`, and where it writes down what the script does there. */
function fakeBrowser({ address = '/', device = 'en-US', saved, referrer = '', blocked }) {
  const { href, origin, pathname, search, hash } = new URL(address, SITE);
  const page = { moves: [], listeners: {}, style: {}, storage: fakeStorage(saved) };
  const addEventListener = (type, listener) => (page.listeners[type] = listener);
  const replace = (to) => page.moves.push({ to: new URL(to, href).href, isSeen: page.style.display !== 'none' });
  const globals = {
    document: { documentElement: { style: page.style }, referrer, addEventListener },
    location: { href, origin, pathname, search, hash, replace },
    navigator: { language: device },
    addEventListener,
    URL,
  };
  Object.defineProperty(globals, 'localStorage', blocked ?? { get: () => page.storage });
  return { page, globals };
}

/** Opens an address with the script in its head. */
function openPage(options = {}) {
  const { page, globals } = fakeBrowser(options);
  runInContext(script, createContext(globals), { timeout: SCRIPT_TIMEOUT_MS });
  return {
    storage: page.storage,
    movesTo: page.moves.map(({ to }) => to.replace(SITE, '')),
    isSeenWhileLeaving: page.moves.some(({ isSeen }) => isSeen),
    isSeen: () => page.style.display !== 'none',
    /** A touch on something that is inside the elements that `ancestors` names, by their selector. */
    touch: (ancestors) => page.listeners.click({ target: { closest: (selector) => ancestors[selector] ?? null } }),
    bringBack: (persisted) => page.listeners.pageshow?.({ persisted }),
  };
}

const SPANISH_DEVICE = { device: 'es-CO' };
const from = (address) => ({ referrer: SITE + address });

describe('the main screen of the root chooses the language', () => {
  it.each([
    ['a device in Spanish', { device: 'es' }, ['/es/']],
    ['a device in Spanish, with its region', SPANISH_DEVICE, ['/es/']],
    ['a device in English', { device: 'en' }, []],
    ['a device in another language', { device: 'pt-BR' }, []],
    ['Spanish chosen, on a device in English', { saved: 'es' }, ['/es/']],
    ['English chosen, on a device in Spanish', { ...SPANISH_DEVICE, saved: 'en' }, []],
    ['a saved value that is no language, on a device in Spanish', { ...SPANISH_DEVICE, saved: 'fr' }, ['/es/']],
    ['a saved value that is no language, on a device in English', { saved: 'fr' }, []],
    ['its other address, index.html', { ...SPANISH_DEVICE, address: '/index.html' }, ['/es/']],
  ])('%s', (_name, options, expected) => {
    expect(openPage(options).movesTo).toEqual(expected);
  });
});

describe('the other addresses already say their language', () => {
  const addresses = [
    '/es/',
    '/es/index.html',
    '/es/privacy/',
    '/privacy/',
    '/privacy/#privacy',
    '/es/privacy/#privacy',
  ];
  it.each(addresses)('%s never moves the visitor', (address) => {
    for (const options of [SPANISH_DEVICE, { saved: 'es' }, { ...SPANISH_DEVICE, saved: 'en' }]) {
      const page = openPage({ address, ...options });
      expect(page.movesTo).toEqual([]);
      expect(page.isSeen()).toBe(true);
    }
  });
});

describe('whoever has just asked for English stays in it, whatever was chosen before', () => {
  const asked = [
    '/es/',
    '/es/?utm_source=news',
    '/es/index.html',
    '/en/',
    '/en/about/',
    '/en/work/duaal/?utm_source=news',
  ];
  it.each(asked)('from %s', (address) => {
    for (const options of [SPANISH_DEVICE, { saved: 'es' }, { ...SPANISH_DEVICE, saved: 'es' }]) {
      expect(openPage({ ...options, ...from(address) }).movesTo).toEqual([]);
    }
    for (const blocked of Object.values(BLOCKED_STORAGES)) {
      expect(openPage({ ...SPANISH_DEVICE, blocked, ...from(address) }).movesTo).toEqual([]);
    }
  });

  it.each([
    ['another address of the site', from('/entrada/')],
    ['one that only begins like the English ones', from('/english/')],
    ['one that does not exist, through 404.html', from('/nothing/')],
    ['another site', { referrer: 'https://elsewhere.example/es/' }],
    ['another site that names this one', { referrer: `https://elsewhere.example/?from=${SITE}/es/` }],
    ['another site that begins like this one', { referrer: `${SITE}.elsewhere.example/es/` }],
  ])('but not from %s', (_name, options) => {
    expect(openPage({ ...SPANISH_DEVICE, ...options }).movesTo).toEqual(['/es/']);
    expect(openPage({ saved: 'es', ...options }).movesTo).toEqual(['/es/']);
  });
});

describe('whoever was already reading the site in English', () => {
  // The name of Jochi leads from the main screen to itself.
  const englishPages = ['/privacy/', '/privacy/?utm_source=news', '/privacy/index.html', '/', '/?utm_source=news'];
  it.each(englishPages)('stays in it with nothing chosen, from %s', (address) => {
    expect(openPage({ ...SPANISH_DEVICE, ...from(address) }).movesTo).toEqual([]);
    expect(openPage({ ...SPANISH_DEVICE, saved: 'fr', ...from(address) }).movesTo).toEqual([]);
    for (const blocked of Object.values(BLOCKED_STORAGES)) {
      expect(openPage({ ...SPANISH_DEVICE, blocked, ...from(address) }).movesTo).toEqual([]);
    }
  });

  it.each(englishPages)('goes to Spanish if that is what they chose, from %s', (address) => {
    expect(openPage({ saved: 'es', ...from(address) }).movesTo).toEqual(['/es/']);
  });
});

describe('the place and the query of the address', () => {
  it.each([
    ['/#privacy', { device: 'en' }, ['/privacy/']],
    ['/#privacy', SPANISH_DEVICE, ['/es/privacy/']],
    ['/#privacy', { saved: 'es' }, ['/es/privacy/']],
    ['/#privacy', { ...SPANISH_DEVICE, saved: 'en' }, ['/privacy/']],
    ['/#privacy', { ...SPANISH_DEVICE, ...from('/en/privacy/') }, ['/privacy/']],
    ['/es/#privacy', { device: 'en', saved: 'en' }, ['/es/privacy/']],
    ['/es/#privacy', { ...SPANISH_DEVICE, ...from('/') }, ['/es/privacy/']],
    ['/#message', { device: 'en' }, []],
    ['/#message', SPANISH_DEVICE, ['/es/#message']],
    ['/#privacy-of-others', { device: 'en' }, []],
    ['/es/#message', SPANISH_DEVICE, []],
    ['/?utm_source=news', { device: 'en' }, []],
    ['/?utm_source=news', SPANISH_DEVICE, ['/es/?utm_source=news']],
    ['/?utm_source=news#message', SPANISH_DEVICE, ['/es/?utm_source=news#message']],
    ['/?utm_source=news#privacy', { device: 'en' }, ['/privacy/?utm_source=news']],
    ['/es/?utm_source=news#privacy', SPANISH_DEVICE, ['/es/privacy/?utm_source=news']],
  ])('%s with %o', (address, options, expected) => {
    expect(openPage({ address, ...options }).movesTo).toEqual(expected);
  });
});

describe('a touch', () => {
  it.each([
    ['/', 'es'],
    ['/privacy/', 'es'],
    ['/es/', 'en'],
    ['/es/privacy/', 'en'],
  ])('in the button of %s keeps %s, and one outside it keeps nothing', (address, hreflang) => {
    const { touch, storage } = openPage({ address });
    touch({ a: { hreflang: 'fr' } });
    expect([...storage.items]).toEqual([]);
    touch({ '#other-language': { hreflang } });
    expect([...storage.items]).toEqual([['language', hreflang]]);
  });
});

describe('a browser that blocks site data breaks nothing', () => {
  it.each(Object.entries(BLOCKED_STORAGES))('%s', (_name, blocked) => {
    const { movesTo, touch } = openPage({ ...SPANISH_DEVICE, blocked });
    expect(movesTo).toEqual(['/es/']);
    expect(openPage({ device: 'en', blocked }).movesTo).toEqual([]);
    expect(() => touch({ '#other-language': { hreflang: 'en' } })).not.toThrow();
  });
});

describe('the page that is left', () => {
  it.each([
    ['/', SPANISH_DEVICE],
    ['/#privacy', { device: 'en' }],
    ['/es/#privacy', SPANISH_DEVICE],
  ])('%s is not seen while it leaves, and is seen again if the browser brings it back', (address, options) => {
    const page = openPage({ address, ...options });
    expect(page.isSeenWhileLeaving).toBe(false);
    page.bringBack(false);
    expect(page.isSeen()).toBe(false);
    page.bringBack(true);
    expect(page.isSeen()).toBe(true);
  });

  it('is always seen by whoever stays', () => {
    const page = openPage({ device: 'en' });
    expect(page.isSeen()).toBe(true);
    page.bringBack(true);
    expect(page.isSeen()).toBe(true);
  });
});

it('leaves no name of its own for the other scripts', () => {
  const { globals } = fakeBrowser({});
  const context = createContext(globals);
  const before = Object.getOwnPropertyNames(context);
  runInContext(script, context, { timeout: SCRIPT_TIMEOUT_MS });
  expect(Object.getOwnPropertyNames(context)).toEqual(before);
  // A constant outside the block is not a property, but it cannot be declared twice.
  expect(() => runInContext(script, context, { timeout: SCRIPT_TIMEOUT_MS })).not.toThrow();
});
