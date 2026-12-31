import { readFile } from 'node:fs/promises';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const script = await readFile(new URL('../public/loading.js', import.meta.url), 'utf8');
/** A script that never ends fails its test instead of holding it. */
const SCRIPT_TIMEOUT_MS = 1000;

/** An image that is still on its way, unless it is told that it already ended. */
function fakeImage({ complete = false, naturalWidth = 0 } = {}) {
  const listeners = {};
  return {
    complete,
    naturalWidth,
    addEventListener: (type, listener) => (listeners[type] = listener),
    fire: (type) => listeners[type]?.({ type }),
  };
}

const arrived = () => fakeImage({ complete: true, naturalWidth: 1536 });
const failed = () => fakeImage({ complete: true, naturalWidth: 0 });

/** Runs the script on a page with these images, before the page is read, as the browser does. */
function openPage(images) {
  const states = new Set();
  const listeners = {};
  const document = {
    documentElement: { classList: { add: (name) => states.add(name), remove: (name) => states.delete(name) } },
    querySelectorAll: (selector) => (selector === '.scene img' ? images : []),
    addEventListener: (type, listener) => (listeners[type] = listener),
  };
  const context = { document };
  runInNewContext(script, context, { timeout: SCRIPT_TIMEOUT_MS });
  const finishReading = async () => {
    // Not DOMContentLoaded, which waits for the rest of the code: without it the veil would stay.
    listeners.readystatechange();
    await nextTurn();
  };
  return { states, context, finishReading };
}

it('puts the veil at once, before the page is read', () => {
  const { states } = openPage([fakeImage()]);

  expect([...states]).toEqual(['loading']);
});

it('takes the veil away when the last image arrives, and not before', async () => {
  const images = [fakeImage(), arrived(), fakeImage()];
  const { states, finishReading } = openPage(images);
  await finishReading();
  images[0].fire('load');
  await nextTurn();
  expect([...states]).toEqual(['loading']);

  images[2].fire('load');
  await nextTurn();

  expect([...states]).toEqual([]);
});

it('takes the scene and the veil away as soon as an image fails', async () => {
  const images = [fakeImage(), fakeImage()];
  const { states, finishReading } = openPage(images);
  await finishReading();

  images[1].fire('error');
  await nextTurn();

  expect([...states]).toEqual(['no-scene']);
});

it('knows of an image that had failed before it listened', async () => {
  const { states, finishReading } = openPage([arrived(), failed()]);

  await finishReading();

  expect([...states]).toEqual(['no-scene']);
});

it('knows of the images that had arrived before it listened', async () => {
  const { states, finishReading } = openPage([arrived(), arrived()]);

  await finishReading();

  expect([...states]).toEqual([]);
});

it('takes the veil away at once on a page with no scene', async () => {
  const { states, finishReading } = openPage([]);

  await finishReading();

  expect([...states]).toEqual([]);
});

it('leaves no name of its own in the page', () => {
  const { context } = openPage([]);

  expect(Object.keys(context)).toEqual(['document']);
});
