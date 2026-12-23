import assert from 'node:assert/strict';
import test from 'node:test';
import { Entrance } from '../src/js/entrance.js';
import { Room } from '../src/js/room.js';

const LINE = 'sudo open cv';
const WHOLE_LINE_MS = 1200;
const IDLE_MS = 12000;
const GREETING_MS = 2800;
const ENTRANCE_TEXTS = { line: LINE, idle: 'idle', denied: 'denied', unknown: 'unknown' };
const ROOM_TEXTS = { greeting: 'greeting', notYet: 'not yet' };

/** The little that the places need from an element of the page. */
class FakeElement extends EventTarget {
  value = '';
  textContent = '';
  style = { setProperty: () => {} };
  classes = new Set();
  classList = {
    contains: (name) => this.classes.has(name),
    toggle: (name, isOn) => (isOn ? this.classes.add(name) : this.classes.delete(name)),
  };

  focus() {
    FakeElement.focused = this;
  }
}

function fakePage() {
  const byId = new Map(['command', 'caret', 'enter', 'hint', 'greeting'].map((id) => [id, new FakeElement()]));
  const all = { '.sign': [1, 2, 3].map(() => new FakeElement()), '[data-answer]': [1, 2].map(() => new FakeElement()) };
  FakeElement.focused = null;
  globalThis.document = { getElementById: (id) => byId.get(id), querySelectorAll: (selector) => all[selector] };
  return { ...Object.fromEntries(byId), signs: all['.sign'], answers: all['[data-answer]'] };
}

function openEntrance(t, { isCalm = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const page = fakePage();
  const onEnter = t.mock.fn();
  const entrance = new Entrance({ texts: ENTRANCE_TEXTS, calm: { matches: isCalm }, onEnter });
  entrance.show();
  const press = (key, target, more) => entrance.onKey({ key, target, preventDefault: () => {}, ...more });
  const send = (text) => {
    page.command.value = text;
    page.command.dispatchEvent(new Event('input'));
    press('Enter', page.command);
  };
  return { ...page, entrance, entries: () => onEnter.mock.callCount(), press, send };
}

function openRoom(t, isGuest) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = fakePage();
  const stage = new FakeElement();
  const room = new Room({ texts: ROOM_TEXTS, stage });
  room.show(isGuest);
  return { ...page, room, stage };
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
  press('Enter', command, { repeat: true });
  press('Enter', enter);
  assert.equal(entries(), 1);
  enter.dispatchEvent(new Event('click'));
  assert.equal(entries(), 2);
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
  entrance.show();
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

test('every sign answers, and the answer is gone on the next visit', (t) => {
  const { answers, room, signs } = openRoom(t, false);
  const said = () => answers.map(({ textContent }) => textContent);
  for (const sign of signs) {
    room.show(false);
    assert.deepEqual(said(), ['', '']);
    sign.dispatchEvent(new Event('click'));
    assert.deepEqual(said(), ['not yet', 'not yet']);
  }
});
