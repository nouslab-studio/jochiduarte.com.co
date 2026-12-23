import assert from 'node:assert/strict';
import test from 'node:test';
import { Entrance } from '../src/js/entrance.js';
import { Room } from '../src/js/room.js';
import { FakeElement, fakeMessage, fakePlace } from './fake-page.mjs';

const LINE = 'sudo open cv';
const WHOLE_LINE_MS = 1200;
const IDLE_MS = 12000;
const GREETING_MS = 2800;
const WALK_MS = 650;
const ENTRANCE_TEXTS = { line: LINE, idle: 'idle', denied: 'denied', unknown: 'unknown', room: 'dark room' };
const PLACE_IDS = ['command', 'caret', 'enter', 'take-cv', 'hint', 'greeting'];
const PAGE_IDS = ['texts', 'stage', 'view', 'light', 'other-language'];
const ROOM_TEXTS = { greeting: 'greeting', room: 'lit room' };

function fakePage() {
  const byId = new Map([...PLACE_IDS, ...PAGE_IDS].map((id) => [id, new FakeElement()]));
  const [cv, message, lab] = ['', '#message', '#lab'].map((hash) => new FakeElement({ hash }));
  const [inRoom, below] = [new FakeElement(), new FakeElement()];
  for (const [id, element] of Object.entries(fakeMessage())) byId.set(id, element);
  for (const id of ['sent', 'lab', 'wrong-door', 'privacy']) byId.set(id, fakePlace());
  const all = {
    '.sign': [cv, message, lab],
    'a[download]': [cv, byId.get('take-cv')],
    '[data-answer]': [inRoom, below],
  };
  const body = new FakeElement();
  FakeElement.focused = null;
  globalThis.document = {
    body,
    getElementById: (id) => byId.get(id),
    querySelectorAll: (selector) => all[selector],
  };
  const takeCv = byId.get('take-cv');
  return { ...Object.fromEntries(byId), body, takeCv, signs: all['.sign'], answers: all['[data-answer]'] };
}

/** The whole page, with the scripts that join its places. */
async function openPage(t, start = '') {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const elements = fakePage();
  const visitor = new EventTarget();
  const texts = { cv: { downloaded: 'yours' }, entrance: ENTRANCE_TEXTS, message: { says: 'says' }, room: ROOM_TEXTS };
  elements.texts.textContent = JSON.stringify(texts);
  Object.assign(globalThis, {
    addEventListener: visitor.addEventListener.bind(visitor),
    location: { hash: start },
    matchMedia: () => ({ matches: false }),
  });
  // Each address loads the scripts again, as a browser does.
  await import(`../src/js/main.js?from=${encodeURIComponent(start)}`);
  const goTo = (address) => {
    globalThis.location.hash = address;
    visitor.dispatchEvent(new Event('hashchange'));
  };
  /** Presses Enter and says if the browser is left to do its part, such as following a link. */
  const pressEnter = (target, repeat = false) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Enter', repeat });
    Object.defineProperty(event, 'target', { value: target });
    return visitor.dispatchEvent(event);
  };
  return { ...elements, goTo, pressEnter };
}

function openEntrance(t, { isCalm = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const page = fakePage();
  const onEnter = t.mock.fn();
  const entrance = new Entrance({ texts: ENTRANCE_TEXTS, calm: { matches: isCalm }, onEnter });
  entrance.show({ isReturn: false });
  const press = (key, target, more) => entrance.onKey({ key, target, preventDefault: () => {}, ...more });
  const send = (text) => {
    page.command.value = text;
    page.command.dispatchEvent(new Event('input'));
    press('Enter', page.command);
  };
  return { ...page, entrance, entries: () => onEnter.mock.callCount(), press, send };
}

function openRoom(t, isGuest, { isCalm = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = fakePage();
  const stage = new FakeElement();
  globalThis.location = { hash: '#room' };
  const room = new Room({ texts: ROOM_TEXTS, stage, calm: { matches: isCalm } });
  room.show({ isGuest });
  /** Touches a sign and says if the browser is left to follow the link. */
  const touch = (sign, more) => sign.dispatchEvent(Object.assign(new Event('click', { cancelable: true }), more));
  return { ...page, room, stage, touch };
}

test('the line writes itself, or is there at once with reduced motion', (t) => {
  const { command } = openEntrance(t);
  assert.equal(command.value, '');
  t.mock.timers.tick(WHOLE_LINE_MS / 2);
  assert.ok(command.value.length > 0 && LINE.startsWith(command.value) && command.value !== LINE);
  t.mock.timers.tick(WHOLE_LINE_MS / 2);
  assert.equal(command.value, LINE);
  t.mock.timers.reset();
  assert.equal(openEntrance(t, { isCalm: true }).command.value, LINE);
});

test('Enter and the button open the door, once', (t) => {
  const { command, enter, entries, press } = openEntrance(t);
  press('Enter', command);
  assert.equal(entries(), 1);
  press('Enter', enter);
  assert.equal(entries(), 1);
  enter.dispatchEvent(new Event('click'));
  assert.equal(entries(), 2);
});

test('Enter opens the door from the page itself, but not from the CV link, which downloads', (t) => {
  const { body, entries, press, takeCv } = openEntrance(t);
  const preventDefault = t.mock.fn();
  press('Enter', takeCv, { preventDefault });
  assert.equal(entries(), 0);
  assert.equal(preventDefault.mock.callCount(), 0);
  press('Enter', body);
  assert.equal(entries(), 1);
});

test('whoever comes back finds the door at hand, and whoever arrives is left alone', (t) => {
  const { enter, entrance } = openEntrance(t);
  assert.equal(FakeElement.focused, null);
  entrance.hide();
  entrance.show({ isReturn: true });
  assert.equal(FakeElement.focused, enter);
});

test('the door is at hand too for whoever arrived at another place', async (t) => {
  const { enter, goTo, signs, stage } = await openPage(t, '#room');
  assert.equal(FakeElement.focused, signs[0]);
  goTo('');
  assert.equal(stage.classes.has('is-lit'), false);
  assert.equal(FakeElement.focused, enter);
});

test('the arrows go through the line, the door and the CV', (t) => {
  const { command, enter, press, takeCv } = openEntrance(t);
  press('ArrowDown', command);
  assert.equal(FakeElement.focused, enter);
  press('ArrowDown', enter);
  assert.equal(FakeElement.focused, takeCv);
  press('ArrowDown', takeCv);
  assert.equal(FakeElement.focused, command);
});

test('a wrong command gets its answer and the door stays shut', (t) => {
  const { command, entries, hint, send } = openEntrance(t);
  send('open cv');
  assert.equal(hint.textContent, 'denied');
  assert.equal(command.value, 'open cv');
  send('ls');
  assert.equal(hint.textContent, 'unknown');
  t.mock.timers.tick(WHOLE_LINE_MS);
  assert.equal(command.value, LINE);
  assert.equal(entries(), 0);
});

test('whoever waits is asked, unless they have left', (t) => {
  const { command, entrance, hint } = openEntrance(t);
  t.mock.timers.tick(IDLE_MS - 1);
  command.dispatchEvent(new Event('input'));
  t.mock.timers.tick(IDLE_MS - 1);
  assert.equal(hint.textContent, '');
  t.mock.timers.tick(1);
  assert.equal(hint.textContent, 'idle');
  entrance.show({ isReturn: true });
  entrance.hide();
  t.mock.timers.tick(IDLE_MS);
  assert.equal(hint.textContent, '');
});

test('a guest is greeted first and finds the signs after', (t) => {
  const { greeting, room, signs, stage } = openRoom(t, true);
  assert.equal(greeting.textContent, 'greeting');
  room.onKey({ key: 'ArrowRight', target: signs[0], preventDefault: () => {} });
  assert.equal(FakeElement.focused, null);
  t.mock.timers.tick(GREETING_MS);
  assert.equal(greeting.textContent, '');
  assert.equal(stage.classes.has('is-greeting'), false);
  assert.equal(FakeElement.focused, signs[0]);
});

test('whoever arrives by the address finds the signs at once', (t) => {
  const { greeting, signs } = openRoom(t, false);
  assert.equal(greeting.textContent, '');
  assert.equal(FakeElement.focused, signs[0]);
});

test('leaving during the greeting cancels it', (t) => {
  const { greeting, room } = openRoom(t, true);
  room.hide();
  assert.equal(greeting.textContent, '');
  t.mock.timers.tick(GREETING_MS);
  assert.equal(FakeElement.focused, null);
});

test('the monitor and the window are walked up to before they open', (t) => {
  for (const place of ['message', 'lab']) {
    const { room, signs, stage, touch } = openRoom(t, false);
    const sign = signs.find(({ hash }) => hash === `#${place}`);
    assert.equal(touch(sign), false);
    assert.equal(stage.dataset.walk, place);
    t.mock.timers.tick(WALK_MS - 1);
    assert.equal(globalThis.location.hash, '#room');
    t.mock.timers.tick(1);
    assert.equal(globalThis.location.hash, `#${place}`);
    room.hide();
    assert.equal('walk' in stage.dataset, false);
    t.mock.timers.reset();
  }
});

test('leaving during the walk cancels it', (t) => {
  const { room, signs, touch } = openRoom(t, false);
  touch(signs[1]);
  room.hide();
  t.mock.timers.tick(WALK_MS);
  assert.equal(globalThis.location.hash, '#room');
});

test('with reduced motion, or in another tab, the link opens without a walk, and so does the CV', (t) => {
  const { signs, stage, touch } = openRoom(t, false);
  assert.equal(touch(signs[0]), true);
  for (const key of ['metaKey', 'ctrlKey', 'shiftKey']) assert.equal(touch(signs[1], { [key]: true }), true, key);
  assert.equal('walk' in stage.dataset, false);
  t.mock.timers.reset();
  const calm = openRoom(t, false, { isCalm: true });
  assert.equal(calm.touch(calm.signs[1]), true);
  assert.equal('walk' in calm.stage.dataset, false);
});

test('what was answered in the room is gone on the next visit', (t) => {
  const { answers, room } = openRoom(t, false);
  const said = () => answers.map(({ textContent }) => textContent);
  room.say('yours');
  assert.deepEqual(said(), ['yours', 'yours']);
  room.hide();
  assert.deepEqual(said(), ['', '']);
});

test('whoever takes the CV is answered where they are, and holding Enter takes it once', async (t) => {
  const { answers, command, goTo, hint, pressEnter, stage, takeCv, view, ...places } = await openPage(t);
  const otherLanguage = globalThis.document.getElementById('other-language');
  assert.equal(otherLanguage.hash, '');
  takeCv.dispatchEvent(new Event('click'));
  assert.equal(hint.textContent, 'yours');
  t.mock.timers.tick(IDLE_MS);
  assert.equal(hint.textContent, 'idle');
  assert.deepEqual([pressEnter(takeCv), pressEnter(takeCv, true)], [true, false]);
  command.value = 'ls';
  pressEnter(command);
  pressEnter(command, true);
  assert.equal(hint.textContent, 'unknown');
  goTo('#room');
  assert.equal(otherLanguage.hash, '#room');
  assert.deepEqual([pressEnter(takeCv), pressEnter(takeCv, true)], [true, false]);
  takeCv.dispatchEvent(new Event('click'));
  assert.deepEqual(
    answers.map(({ textContent }) => textContent),
    ['yours', 'yours'],
  );
  // The places that fill the screen leave that to the device, but they are lit and keep their place in the language.
  for (const place of ['message', 'sent', 'lab', 'wrong-door', 'privacy']) {
    goTo(`#${place}`);
    assert.equal(FakeElement.focused, places[place].heading, place);
    assert.equal(stage.classes.has('is-lit'), true);
    assert.equal(view.alt, 'lit room');
    assert.equal(otherLanguage.hash, `#${place}`);
    takeCv.dispatchEvent(new Event('click'));
    assert.equal(hint.textContent, 'unknown');
  }
  const writing = new FakeElement({ tagName: 'TEXTAREA' });
  assert.deepEqual([pressEnter(writing), pressEnter(writing, true)], [true, true]);
  goTo('');
  assert.equal(stage.classes.has('is-lit'), false);
  assert.equal(view.alt, 'dark room');
  assert.equal(otherLanguage.hash, '');
  assert.equal(FakeElement.focused, places.enter);
});
