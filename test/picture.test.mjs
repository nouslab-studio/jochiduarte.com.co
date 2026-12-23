import assert from 'node:assert/strict';
import test from 'node:test';
import { waitForPicture } from '../src/js/picture.js';

const loadingPicture = () => Object.assign(new EventTarget(), { complete: false });

test('a picture that is already there needs no wait', async () => {
  await waitForPicture({ complete: true });
});

test('the wait ends when the picture arrives or fails', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const type of ['load', 'error']) {
    const picture = loadingPicture();
    const wait = waitForPicture(picture);
    picture.dispatchEvent(new Event(type));
    await wait;
  }
});

test('a slow network does not keep the visitor at the door', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let hasEnded = false;
  const wait = waitForPicture(loadingPicture()).then(() => (hasEnded = true));
  t.mock.timers.tick(4999);
  await Promise.resolve();
  assert.equal(hasEnded, false);
  t.mock.timers.tick(1);
  await wait;
});
