import assert from 'node:assert/strict';
import test from 'node:test';
import { Message } from '../src/js/message.js';
import { FakeElement, fakeMessage } from './fake-page.mjs';

const TEXTS = { says: 'says', missing: 'missing', sending: 'sending', sent: 'sent', failed: 'failed' };
const GOOD = { name: 'Ana', email: 'ana@example.com', text: 'Hi\nthere' };

const answerWith = (status, body) => async () => new Response(body, { status });

/** Opens the message with a service that is not the real one, and keeps what is sent to it. */
function openMessage(service = answerWith(200, '{"success":true}'), elements = fakeMessage()) {
  const requests = [];
  Object.assign(globalThis, {
    document: { getElementById: (id) => elements[id] },
    location: { hash: '#message' },
    FormData: class {
      constructor(form) {
        return form.list();
      }
    },
    fetch: (address, options) => {
      requests.push({ address, ...options });
      return service();
    },
  });
  const [name, email, text] = ['name', 'email', 'text'].map((id) => elements[`message-${id}`]);
  const place = new Message({ element: elements.message, texts: TEXTS });
  place.show();
  return {
    place,
    fields: { name, email, text },
    form: elements['message-form'],
    heading: elements.message.heading,
    otherWay: elements['other-way'],
    requests,
    says: () => elements['message-says'].textContent,
    trap: elements['message-trap'],
  };
}

const write = (fields, values) => {
  for (const [name, value] of Object.entries(values)) fields[name].value = value;
};

/** Sends the form, and waits until the answer has been dealt with if asked to. */
async function send(form, { isWaiting = true } = {}) {
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  if (isWaiting) await new Promise((resolve) => setTimeout(resolve));
}

const listMarked = (fields) =>
  Object.entries(fields)
    .filter(([, { attributes }]) => attributes.get('aria-invalid') === 'true')
    .map(([name]) => name);

test('empty fields are marked, the first one takes the focus and nothing is sent', async () => {
  const { fields, form, requests, says } = openMessage();
  write(fields, { text: '  \n ' });
  await send(form);
  assert.equal(says(), 'missing');
  assert.deepEqual(listMarked(fields), ['name', 'email', 'text']);
  assert.equal(fields.name.attributes.get('aria-describedby'), 'message-name-missing');
  assert.equal(FakeElement.focused, fields.name);
  assert.equal(requests.length, 0);
});

test('an email that is badly written is asked for again, and the rest is not marked', async () => {
  const { fields, form, requests } = openMessage();
  for (const email of ['ana', 'ana@example', '@example.com', 'ana @example.com']) {
    write(fields, { ...GOOD, email });
    await send(form);
    assert.deepEqual(listMarked(fields), ['email'], email);
    assert.equal(FakeElement.focused, fields.email);
  }
  assert.equal(requests.length, 0);
  write(fields, GOOD);
  await send(form);
  assert.deepEqual(listMarked(fields), []);
  assert.equal(fields.email.attributes.has('aria-describedby'), false);
});

test('a message that got there says so and leaves the fields empty', async () => {
  const { fields, form, otherWay, requests, says } = openMessage();
  write(fields, GOOD);
  await send(form);
  assert.equal(says(), 'sent');
  assert.equal(otherWay.hidden, true);
  assert.deepEqual([fields.name.value, fields.email.value, fields.text.value], ['', '', '']);
  const [{ address, method, body, signal }] = requests;
  assert.deepEqual([address, method], ['https://example.com/submit', 'POST']);
  assert.deepEqual(JSON.parse(body), {
    access_key: 'key',
    name: GOOD.name,
    email: GOOD.email,
    message: GOOD.text,
  });
  // A network that never answers is given up on.
  assert.ok(signal instanceof AbortSignal);
});

test('the page of the release before, without the way back, works too', async () => {
  const elements = { ...fakeMessage(), 'message-return': null };
  const { fields, form, says } = openMessage(undefined, elements);
  write(fields, GOOD);
  await send(form);
  assert.equal(says(), 'sent');
});

test('only one message goes at a time, and it is not changed on the way', async () => {
  const { fields, form, requests, says } = openMessage();
  write(fields, GOOD);
  send(form, { isWaiting: false });
  assert.equal(says(), 'sending');
  assert.equal(fields.text.readOnly, true);
  await send(form);
  assert.equal(requests.length, 1);
  assert.equal(says(), 'sent');
  assert.equal(fields.text.readOnly, false);
});

test('a message that did not go stays written, with another way to write', async () => {
  const failures = {
    'no network': () => Promise.reject(new TypeError('Failed to fetch')),
    'too slow': () => Promise.reject(new DOMException('Too slow', 'TimeoutError')),
    'refused by the service': answerWith(400, '{"success":false}'),
    'too many messages': answerWith(429, '{"success":false}'),
    'an error that claims success': answerWith(500, '{"success":true}'),
    'accepted without saying so': answerWith(200, '{}'),
    'not an answer of the service': answerWith(200, '<!doctype html>'),
  };
  for (const [failure, service] of Object.entries(failures)) {
    const { fields, form, otherWay, says } = openMessage(service);
    write(fields, GOOD);
    await send(form);
    assert.equal(says(), 'failed', failure);
    assert.equal(otherWay.hidden, false, failure);
    assert.deepEqual([fields.name.value, fields.email.value, fields.text.value], Object.values(GOOD), failure);
  }
});

test('whoever ticks the trap sends nothing, and is not told that it went', async () => {
  const { fields, form, requests, says, trap } = openMessage();
  write(fields, GOOD);
  trap.checked = true;
  await send(form);
  assert.equal(requests.length, 0);
  assert.equal(says(), 'failed');
});

test('leaving clears the answer but not what was written', async () => {
  const { fields, form, otherWay, place, says } = openMessage(answerWith(500, '{}'));
  write(fields, GOOD);
  await send(form);
  place.hide();
  assert.equal(says(), 'says');
  assert.equal(otherWay.hidden, true);
  assert.equal(fields.text.value, GOOD.text);
});

test('whoever leaves while it is being sent finds the answer on the way back', async () => {
  const { fields, form, place, says } = openMessage();
  write(fields, GOOD);
  send(form, { isWaiting: false });
  place.hide();
  await send(form);
  place.show();
  assert.equal(says(), 'sent');
});

test('the message opens at its heading, and Esc goes back to the room', () => {
  const { heading, place } = openMessage();
  assert.equal(FakeElement.focused, heading);
  place.onKey({ key: 'a' });
  assert.equal(globalThis.location.hash, '#message');
  place.onKey({ key: 'Escape' });
  assert.equal(globalThis.location.hash, '#room');
});
