/** The little that the places need from an element of the page. */
export class FakeElement extends EventTarget {
  value = '';
  textContent = '';
  hash = '';
  dataset = {};
  attributes = new Map();
  style = { setProperty: () => {} };
  classes = new Set();
  classList = {
    contains: (name) => this.classes.has(name),
    toggle: (name, isOn) => (isOn ? this.classes.add(name) : this.classes.delete(name)),
  };

  constructor(properties) {
    super();
    Object.assign(this, properties);
  }

  focus() {
    FakeElement.focused = this;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }
}

/** One of the places that fill the screen, with its heading. */
export function fakePlace() {
  const heading = new FakeElement();
  return new FakeElement({ heading, scrollTop: 0, querySelector: () => heading });
}

/** The elements of the message, by their ids. */
export function fakeMessage() {
  const field = (id, name, type) => [id, new FakeElement({ id, name, type, readOnly: false })];
  const elements = Object.fromEntries([
    field('message-name', 'name', 'text'),
    field('message-email', 'email', 'email'),
    field('message-text', 'message', 'textarea'),
  ]);
  const fields = Object.values(elements);
  const form = new FakeElement({ action: 'https://example.com/submit', noValidate: false });
  const hidden = new Map([
    ['access_key', 'key'],
    ['redirect', 'https://example.com/#sent'],
  ]);
  form.list = () => [...hidden, ...fields.map(({ name, value }) => [name, value])];
  return {
    ...elements,
    message: fakePlace(),
    'message-form': form,
    'message-return': new FakeElement({ remove: () => hidden.delete('redirect') }),
    'message-trap': new FakeElement({ checked: false }),
    'message-says': new FakeElement(),
    'other-way': new FakeElement({ hidden: true }),
  };
}
