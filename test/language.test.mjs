import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../src/js/language.js', import.meta.url), 'utf8');
const ENGLISH_PAGE = 'https://example.com/';
const SPANISH_PAGE = 'https://example.com/es/';

function fakeStorage(saved) {
  const items = new Map(saved ? [['language', saved]] : []);
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    items,
  };
}

const blockedStorage = () => {
  const refuse = () => {
    throw new Error('blocked');
  };
  return { getItem: refuse, setItem: refuse };
};

/** Runs the script on one of the pages and says where it sends the visitor, what it saves and if the page is seen. */
function openPage({ page = 'en', device = 'en', saved, hash = '', referrer = '', storage = fakeStorage(saved) } = {}) {
  const moves = [];
  const listeners = {};
  const address = page === 'en' ? ENGLISH_PAGE : SPANISH_PAGE;
  const document = {
    documentElement: { lang: page, style: {} },
    referrer,
    addEventListener: (type, listener) => (listeners[type] = listener),
  };
  const location = { href: address + hash, hash, replace: (to) => moves.push(new URL(to, address).href) };
  runInNewContext(script, { document, location, navigator: { language: device }, localStorage: storage, URL });
  const click = (link) => listeners.click({ target: { closest: (selector) => link?.[selector] ?? null } });
  const clickOtherLanguage = (hreflang) => click({ '#other-language': { hreflang } });
  const isHidden = document.documentElement.style.display === 'none';
  return { moves, isHidden, click, clickOtherLanguage, storage };
}

test('the saved choice wins over the language of the device', () => {
  assert.deepEqual(openPage({ device: 'en-US', saved: 'es' }).moves, [SPANISH_PAGE]);
  assert.deepEqual(openPage({ device: 'es-CO', saved: 'en' }).moves, []);
});

test('without a choice, a Spanish device opens in Spanish, with or without region', () => {
  assert.deepEqual(openPage({ device: 'es' }).moves, [SPANISH_PAGE]);
  assert.deepEqual(openPage({ device: 'es-CO' }).moves, [SPANISH_PAGE]);
});

test('the English page is not seen on the way to the Spanish one, and is seen by whoever stays', () => {
  assert.equal(openPage({ device: 'es' }).isHidden, true);
  assert.equal(openPage({ device: 'en' }).isHidden, false);
  assert.equal(openPage({ page: 'es', device: 'es' }).isHidden, false);
});

test('a device in any other language stays in English', () => {
  for (const device of ['en', 'en-GB', 'pt-BR']) assert.deepEqual(openPage({ device }).moves, [], device);
});

test('the Spanish page never moves the visitor', () => {
  assert.deepEqual(openPage({ page: 'es', device: 'en-US', saved: 'en' }).moves, []);
  assert.deepEqual(openPage({ page: 'es', device: 'es-CO' }).moves, []);
});

test('the move keeps the place in the page', () => {
  assert.deepEqual(openPage({ device: 'es', hash: '#room' }).moves, [`${SPANISH_PAGE}#room`]);
});

test('a click on the link to the other language saves it, and a click elsewhere saves nothing', () => {
  for (const [page, other] of [
    ['en', 'es'],
    ['es', 'en'],
  ]) {
    const { click, clickOtherLanguage, storage } = openPage({ page });
    click(null);
    assert.equal(storage.items.size, 0);
    clickOtherLanguage(other);
    assert.deepEqual([...storage.items], [['language', other]]);
  }
});

test('storage that is blocked or missing does not break the page', () => {
  // A missing storage is null here: undefined would bring back the working one.
  for (const storage of [blockedStorage(), null]) {
    const { moves, clickOtherLanguage } = openPage({ device: 'es', storage });
    assert.deepEqual(moves, [SPANISH_PAGE]);
    assert.doesNotThrow(() => clickOtherLanguage('en'));
  }
});

test('without storage, whoever comes from the Spanish page stays in English', () => {
  const options = { device: 'es', referrer: SPANISH_PAGE, storage: blockedStorage() };
  assert.deepEqual(openPage(options).moves, []);
});

test('whoever comes from an old English address stays in English, on a Spanish device or with Spanish saved', () => {
  for (const referrer of [`${ENGLISH_PAGE}en/`, `${ENGLISH_PAGE}en/work/duaal/`]) {
    for (const options of [{ device: 'es-CO' }, { device: 'en', saved: 'es' }]) {
      assert.deepEqual(openPage({ ...options, referrer }).moves, [], referrer);
    }
  }
  assert.deepEqual(openPage({ device: 'es', referrer: `${ENGLISH_PAGE}entrada/` }).moves, [SPANISH_PAGE]);
});
