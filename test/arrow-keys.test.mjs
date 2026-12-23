import assert from 'node:assert/strict';
import test from 'node:test';
import { moveWithArrows } from '../src/js/arrow-keys.js';

/** Presses a key and says which element took the focus, or null if none did. */
function press(event) {
  let focused = null;
  const elements = ['first', 'second', 'third'].map((name) => ({ name, focus: () => (focused = name) }));
  const target = elements.find(({ name }) => name === event.on) ?? {};
  moveWithArrows({ preventDefault: () => {}, ...event, target }, elements);
  return focused;
}

test('the arrows go forward and back, and around the ends', () => {
  assert.equal(press({ key: 'ArrowRight', on: 'first' }), 'second');
  assert.equal(press({ key: 'ArrowDown', on: 'third' }), 'first');
  assert.equal(press({ key: 'ArrowLeft', on: 'first' }), 'third');
  assert.equal(press({ key: 'ArrowUp', on: 'third' }), 'second');
});

test('from anywhere else they go to the first element', () => {
  assert.equal(press({ key: 'ArrowLeft' }), 'first');
});

test('other keys, and the shortcuts of the browser, are left alone', () => {
  assert.equal(press({ key: 'a', on: 'first' }), null);
  assert.equal(press({ key: 'ArrowLeft', altKey: true, on: 'first' }), null);
});
