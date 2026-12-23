import assert from 'node:assert/strict';
import test from 'node:test';
import { Room } from '../src/js/room.js';
import { FakeElement, fakeRose } from './fake-page.mjs';

const WALK_MS = 650;
const SECOND_TOUCH_MS = 500;

/** The page around her, on a device that may want less data. Gives the clips it is asked for, once they arrive. */
function fakePage(t, { signs, answer, rose, heard, savesData, arrival }) {
  const byId = { greeting: new FakeElement(), rose, 'rose-heard': heard };
  const all = { '.sign': signs, '[data-answer]': [answer] };
  const page = Object.assign(new EventTarget(), {
    hidden: false,
    fonts: { load: t.mock.fn(async () => []) },
    getElementById: (id) => byId[id],
    querySelectorAll: (selector) => all[selector],
  });
  Object.defineProperty(page, 'activeElement', { get: () => FakeElement.focused });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async ({ pathname }) => {
    requests.push(pathname.split('/').pop());
    await arrival;
    return new Response('clip');
  });
  const device = { value: { connection: { saveData: savesData } }, configurable: true };
  Object.defineProperty(globalThis, 'navigator', device);
  Object.assign(globalThis, { document: page, location: { hash: '#room' } });
  FakeElement.focused = null;
  return { page, requests };
}

/** Touches something and says if the browser is left to do its part, such as following a link. */
function touch(element, at = 0) {
  const event = new Event('click', { cancelable: true });
  Object.defineProperty(event, 'timeStamp', { value: at });
  return element.dispatchEvent(event);
}

/** The room, with ROSE in it. */
function openRoom(t, { isCalm = false, savesData = false, arrival } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const parts = fakeRose();
  const signs = ['', '#message', '#lab'].map((hash) => new FakeElement({ hash }));
  const answer = new FakeElement();
  const { page, requests } = fakePage(t, { ...parts, signs, answer, savesData, arrival });
  const stage = new FakeElement();
  const room = new Room({ texts: { greeting: 'greeting' }, stage, calm: { matches: isCalm } });
  room.show({ isGuest: false });
  const open = () => {
    parts.rose.open = true;
    return settle();
  };
  const press = (key) => room.onKey({ key, target: FakeElement.focused, preventDefault: () => {} });
  const touchPage = (target) => {
    const event = new Event('pointerdown');
    Object.defineProperty(event, 'target', { value: target });
    page.dispatchEvent(event);
  };
  const says = () => [parts.rose.dataset.says, parts.heard.textContent];
  return { ...parts, room, stage, signs, answer, page, requests, open, press, touchPage, says };
}

/** Leaves time for what happens a little later, such as the notice that she opened. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('she greets whoever opens her, and it is announced each time', async (t) => {
  const { rose, open, says } = openRoom(t);
  assert.deepEqual(says(), ['greets', '']);
  await open();
  assert.deepEqual(says(), ['greets', 'greets']);
  rose.open = false;
  await settle();
  assert.deepEqual(says(), ['greets', '']);
  await open();
  assert.deepEqual(says(), ['greets', 'greets']);
});

test('whoever takes the CV is answered by one voice: hers if she is open, his if she is not', async (t) => {
  const { answer, room, open, says } = openRoom(t);
  room.say('yours');
  assert.equal(answer.textContent, 'yours');
  await open();
  assert.equal(answer.textContent, '');
  room.say('yours');
  assert.equal(answer.textContent, '');
  assert.deepEqual(says(), ['hands-over', 'hands-over']);
});

test('whoever asks at once gets the answer, not the greeting that comes late', async (t) => {
  const { rose, room, says } = openRoom(t);
  rose.open = true;
  room.say('yours');
  await settle();
  assert.deepEqual(says(), ['hands-over', 'hands-over']);
});

test('asked who she is, she says it, and the way to her site takes the place of the question', async (t) => {
  const { rose, site, who, open, press, says } = openRoom(t);
  await open();
  who.focus();
  touch(who);
  assert.deepEqual(says(), ['introduces-herself', 'introduces-herself']);
  assert.equal(FakeElement.focused, site);
  press('Escape');
  await settle();
  assert.equal(rose.open, false);
  await open();
  assert.deepEqual(says(), ['greets', 'greets']);
});

test('the focus goes to her site only from the question', async (t) => {
  const { cv, who, open } = openRoom(t);
  await open();
  cv.focus();
  touch(who);
  assert.equal(FakeElement.focused, cv);
});

test('the second touch of a quick pair does not follow the link that came under the finger', async (t) => {
  const { site, who, open } = openRoom(t);
  await open();
  touch(who, 1000);
  assert.equal(touch(site, 1000 + SECOND_TOUCH_MS - 1), false);
  assert.equal(touch(site, 1000 + SECOND_TOUCH_MS), true);
});

test('the arrows go through what can be asked, without what is hidden', async (t) => {
  const { cv, icon, lab, message, site, who, open, press } = openRoom(t);
  await open();
  icon.focus();
  const goDown = (times) =>
    Array.from({ length: times }, () => {
      press('ArrowDown');
      return FakeElement.focused;
    });
  assert.deepEqual(goDown(5), [cv, message, lab, who, cv]);
  who.focus();
  touch(who);
  assert.deepEqual(goDown(4), [cv, message, lab, site]);
});

test('closed, the arrows reach her after the signs', (t) => {
  const { icon, signs, press } = openRoom(t);
  assert.equal(FakeElement.focused, signs[0]);
  press('ArrowLeft');
  assert.equal(FakeElement.focused, icon);
  press('ArrowRight');
  assert.equal(FakeElement.focused, signs[0]);
});

test('Escape closes her and leaves the focus in her icon, and so does a touch outside, but not one inside', async (t) => {
  const { cv, icon, rose, open, press, touchPage } = openRoom(t);
  await open();
  cv.focus();
  touchPage(cv);
  assert.equal(rose.open, true);
  press('Escape');
  assert.equal(rose.open, false);
  assert.equal(FakeElement.focused, icon);
  await open();
  touchPage(new FakeElement());
  assert.equal(rose.open, false);
});

test('she leads to the message and to the window by the same walk as the signs, and stays in the room', async (t) => {
  const { lab, message, rose, room, stage, open } = openRoom(t);
  for (const link of [message, lab]) {
    room.show({ isGuest: false });
    await open();
    assert.equal(touch(link), false);
    assert.equal(`#${stage.dataset.walk}`, link.hash);
    t.mock.timers.tick(WALK_MS);
    assert.equal(globalThis.location.hash, link.hash);
    room.hide();
    assert.equal(rose.open, false);
  }
});

test('her letters come with the room, and her gestures only when she is opened, one at a time', async (t) => {
  const network = Promise.withResolvers();
  const { page, requests, open } = openRoom(t, { arrival: network.promise });
  assert.equal(page.fonts.load.mock.callCount(), 1);
  assert.deepEqual(requests, []);
  await open();
  await settle();
  assert.deepEqual(requests, ['listens.mp4']);
  network.resolve();
  await settle();
  assert.deepEqual(requests, ['listens.mp4', 'celebrates.mp4', 'speaks.mp4']);
});

test('her gesture stops when the page is not seen', async (t) => {
  const { films, page, open } = openRoom(t);
  const moves = () => films.some(({ classes }) => classes.has('is-playing'));
  await open();
  await settle();
  assert.equal(moves(), true);
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(moves(), false);
});

test('where not everything fits, her answer is brought into sight, and her greeting starts at the top', async (t) => {
  const { rose, talk, who, open } = openRoom(t);
  await open();
  assert.equal(talk.scrollTop, 0);
  touch(who);
  assert.ok(talk.scrollTop > 0);
  rose.open = false;
  await settle();
  await open();
  assert.equal(talk.scrollTop, 0);
});

test('with less motion, or to spend less data, she answers and stays still', async (t) => {
  for (const wish of [{ isCalm: true }, { savesData: true }]) {
    const { films, requests, who, open, says } = openRoom(t, wish);
    await open();
    touch(who);
    await settle();
    assert.deepEqual(says(), ['introduces-herself', 'introduces-herself']);
    assert.deepEqual([requests, ...films.map(({ plays }) => plays)], [[], [], []]);
    t.mock.reset();
    t.mock.timers.reset();
  }
});
