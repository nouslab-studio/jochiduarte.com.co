import { moveWithArrows } from './arrow-keys.js?v=f9d1c43a';
import { Face } from './face.js?v=f9d1c43a';

const GREETS = 'greets';
const HANDS_OVER = 'hands-over';
const INTRODUCES_HERSELF = 'introduces-herself';
/** What her face does with each thing she says. */
const GESTURES = { [GREETS]: 'listens', [HANDS_OVER]: 'celebrates', [INTRODUCES_HERSELF]: 'speaks' };
const LETTERS = "1em 'Faculty Glyphic'";
/** As long as what arrives takes in the styles. */
const SETTLE_MS = 260;
const ROOM_ABOVE = 12;
/** The way to her site comes right under the finger: the second touch of a quick pair does not follow it. */
const SECOND_TOUCH_MS = 500;

/**
 * ROSE, who floats in a corner of the room. The page opens her and holds all her words, so she works without scripts:
 * here she gets her gestures, and an answer for what she is asked.
 */
export class Rose {
  #element;
  #calm;
  #icon;
  #talk;
  #portrait;
  #words;
  #options;
  #heard = document.getElementById('rose-heard');
  #who;
  #site;
  #askedWhoAt = 0;
  #face;

  constructor({ element, calm, onOpen }) {
    this.#element = element;
    this.#calm = calm;
    this.#icon = element.querySelector('.rose-icon');
    this.#talk = element.querySelector('.rose-talk');
    this.#portrait = element.querySelector('.rose-portrait');
    this.#words = element.querySelector('.rose-says');
    this.#options = [...element.querySelectorAll('.rose-option')];
    this.#who = element.querySelector('.asks-who');
    this.#site = element.querySelector('.asks-site');
    this.#face = new Face([...element.querySelectorAll('video')]);
    element.dataset.says = GREETS;
    element.addEventListener('toggle', () => {
      if (element.open) {
        onOpen();
        // Whoever is quick may have asked already: then she does not go back to greeting.
        if (!this.#heard.textContent) this.#say(GREETS);
        this.#loadGestures();
      } else this.#fallSilent();
    });
    this.#who.addEventListener('click', (event) => this.#introduceHerself(event));
    this.#site.addEventListener('click', (event) => {
      if (event.timeStamp - this.#askedWhoAt < SECOND_TOUCH_MS) event.preventDefault();
    });
    document.addEventListener('pointerdown', ({ target }) => element.contains(target) || this.close());
    // The gestures stop when the page is not seen.
    document.addEventListener('visibilitychange', () => document.hidden && this.#face.rest());
  }

  get isOpen() {
    return this.#element.open;
  }

  get icon() {
    return this.#icon;
  }

  get links() {
    return this.#options.filter(({ hash }) => hash);
  }

  /** Her letters come with the room, so that her words do not change in sight. Without them she uses the device's. */
  prepare() {
    document.fonts.load(LETTERS).catch(() => {});
  }

  close() {
    this.#element.open = false;
  }

  /** The visitor has the CV. */
  handOver() {
    this.#say(HANDS_OVER);
  }

  onKey(event) {
    if (event.key === 'Escape') {
      this.close();
      this.#icon.focus({ preventScroll: true });
      return;
    }
    moveWithArrows(event, this.#shownOptions);
    const option = document.activeElement;
    if (this.#options.includes(option)) option.scrollIntoView({ block: 'nearest' });
  }

  get #shownOptions() {
    const hidden = this.#element.dataset.says === INTRODUCES_HERSELF ? this.#who : this.#site;
    return this.#options.filter((option) => option !== hidden);
  }

  /** The way to her site takes the place of the question, and the focus with it. */
  #introduceHerself(event) {
    const hadFocus = document.activeElement === this.#who;
    this.#askedWhoAt = event.timeStamp;
    this.#say(INTRODUCES_HERSELF);
    if (hadFocus) this.#site.focus({ preventScroll: true });
  }

  #say(words) {
    const before = this.#portrait.getBoundingClientRect().top;
    this.#element.dataset.says = words;
    this.#heard.textContent = this.#words.querySelector(`.${words}`).textContent;
    // Where not everything fits, what she has just said is what is seen.
    this.#talk.scrollTop = words === GREETS ? 0 : this.#words.offsetTop - ROOM_ABOVE;
    if (this.#isStill()) return;
    this.#face.act(GESTURES[words]);
    this.#rideUp(before - this.#portrait.getBoundingClientRect().top);
  }

  /** What she says grows upwards and takes her along. */
  #rideUp(distance) {
    if (!distance) return;
    const steps = { translate: [`0 ${distance}px`, '0 0'] };
    this.#portrait.animate(steps, { duration: SETTLE_MS, easing: 'ease-out' });
  }

  #fallSilent() {
    this.#face.rest();
    this.#heard.textContent = '';
    this.#element.dataset.says = GREETS;
  }

  /** The device asks for less motion, or to spend less data. */
  #isStill() {
    return this.#calm.matches || navigator.connection?.saveData === true;
  }

  /** One at a time, and the one she needs first goes first. */
  async #loadGestures() {
    if (this.#isStill()) return;
    for (const gesture of Object.values(GESTURES)) await this.#face.load(gesture);
  }
}
