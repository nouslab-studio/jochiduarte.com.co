import assert from 'node:assert/strict';
import test from 'node:test';
import { Face } from '../src/js/face.js';
import { FakeFilm } from './fake-page.mjs';

/** Her two films, and a network that brings each clip when it is told to. */
function openFace() {
  const films = [new FakeFilm(), new FakeFilm()];
  const requests = [];
  const face = new Face(films, (gesture) => {
    const request = { gesture, ...Promise.withResolvers() };
    requests.push(request);
    return request.promise;
  });
  const bring = (gesture) => requests.findLast((request) => request.gesture === gesture).resolve(gesture);
  const seen = () => films.filter(({ classes }) => classes.has('is-playing')).map(({ src }) => src);
  const plays = () => films.flatMap((film) => film.plays);
  return { face, films, requests, bring, seen, plays };
}

test('a clip is asked for once, and again only if it did not come', async () => {
  const { face, requests, bring } = openFace();
  const first = face.load('listens');
  face.load('listens');
  assert.equal(requests.length, 1);
  requests[0].reject(new Error('no network'));
  await first;
  const second = face.load('listens');
  assert.equal(requests.length, 2);
  bring('listens');
  await second;
  face.load('listens');
  assert.equal(requests.length, 2);
});

test('without the clip she stays still, and can try again', async () => {
  const { face, requests, bring, seen } = openFace();
  const failed = face.act('listens');
  requests[0].reject(new Error('no network'));
  await failed;
  assert.deepEqual(seen(), []);
  const again = face.act('listens');
  bring('listens');
  await again;
  assert.deepEqual(seen(), ['listens']);
});

test('a clip that is here starts inside the tap, which Low Power Mode asks for', async () => {
  const { face, bring, plays } = openFace();
  const loading = face.load('celebrates');
  bring('celebrates');
  await loading;
  face.act('celebrates');
  assert.deepEqual(plays(), ['celebrates']);
});

test('of several gestures only the last one is seen', async () => {
  const { face, bring, seen, plays } = openFace();
  const gestures = [face.act('listens'), face.act('speaks')];
  bring('speaks');
  bring('listens');
  await Promise.all(gestures);
  assert.deepEqual(plays(), ['speaks']);
  assert.deepEqual(seen(), ['speaks']);
});

test('a gesture is seen once, is not started over, and can be made again when it ends', async () => {
  const { face, films, bring, seen, plays } = openFace();
  const gesture = face.act('listens');
  bring('listens');
  await gesture;
  await face.act('listens');
  assert.deepEqual(plays(), ['listens']);
  films.find(({ classes }) => classes.has('is-playing')).end();
  assert.deepEqual(seen(), []);
  await face.act('listens');
  assert.deepEqual(plays(), ['listens', 'listens']);
});

test('if the device refuses to play, the picture under the film is what is seen', async () => {
  const { face, films, bring, seen } = openFace();
  for (const film of films) film.play = () => Promise.reject(new Error('saving battery'));
  const gesture = face.act('listens');
  bring('listens');
  await gesture;
  assert.deepEqual(seen(), []);
});

test('at rest nothing moves, not even what was on its way', async () => {
  const { face, bring, seen, plays } = openFace();
  const gesture = face.act('listens');
  face.rest();
  bring('listens');
  await gesture;
  assert.deepEqual([seen(), plays()], [[], []]);
});
