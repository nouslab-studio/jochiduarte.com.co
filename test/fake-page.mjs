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
    add: (name) => this.classes.add(name),
    remove: (name) => this.classes.delete(name),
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

/** A <details>: as in a browser, it tells that it opened or closed a little after it did. */
class FakeDetails extends FakeElement {
  #isOpen = false;

  get open() {
    return this.#isOpen;
  }

  set open(isOpen) {
    if (isOpen === this.#isOpen) return;
    this.#isOpen = isOpen;
    queueMicrotask(() => this.dispatchEvent(new Event('toggle')));
  }
}

/** A film that starts at once, and ends when it is told to. */
export class FakeFilm extends FakeElement {
  src = '';
  plays = [];

  async play() {
    this.plays.push(this.src);
  }

  pause() {}

  end() {
    this.dispatchEvent(new Event('ended'));
  }
}

/** ROSE, with what she says, what she can be asked and what is announced. */
export function fakeRose() {
  const says = ['greets', 'hands-over', 'introduces-herself'];
  const words = Object.fromEntries(says.map((name) => [`.${name}`, new FakeElement({ textContent: name })]));
  const talk = new FakeElement({ scrollTop: 0 });
  const portrait = new FakeElement({ getBoundingClientRect: () => ({ top: 0 }), animate: () => {} });
  const option = (hash) => new FakeElement({ hash, scrollIntoView: () => {} });
  const [cv, message, lab, who, site] = ['', '#message', '#lab', '', ''].map(option);
  const icon = new FakeElement();
  const films = [new FakeFilm(), new FakeFilm()];
  const one = {
    '.rose-icon': icon,
    '.rose-talk': talk,
    '.rose-portrait': portrait,
    '.rose-says': new FakeElement({ offsetTop: 200, querySelector: (selector) => words[selector] }),
    '.asks-who': who,
    '.asks-site': site,
  };
  const all = { '.rose-option': [cv, message, lab, who, site], video: films };
  const inside = new Set([icon, talk, ...all['.rose-option']]);
  const rose = new FakeDetails({
    querySelector: (selector) => one[selector],
    querySelectorAll: (selector) => all[selector],
    contains: (element) => inside.has(element),
  });
  return { rose, heard: new FakeElement(), icon, talk, films, cv, message, lab, who, site };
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
