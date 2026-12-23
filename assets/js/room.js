import { moveWithArrows } from './arrow-keys.js?v=e5bab616';

const GREETING_MS = 2800;
const WALK_MS = 650;

export const ROOM_ADDRESS = '#room';

/** The room with the light on and its three signs. */
export class Room {
  #texts;
  #stage;
  #calm;
  #greeting = document.getElementById('greeting');
  #signs = [...document.querySelectorAll('.sign')];
  // One place inside the room and another below it: the styles show the one that fits the screen.
  #answers = document.querySelectorAll('[data-answer]');
  #leaving = 0;

  constructor({ texts, stage, calm }) {
    this.#texts = texts;
    this.#stage = stage;
    this.#calm = calm;
    for (const sign of this.#signs) {
      if (sign.hash) sign.addEventListener('click', (event) => this.#walkTo(sign, event));
    }
  }

  /** Whoever came through the door is greeted first; whoever arrives by the address finds the signs at once. */
  show({ isGuest }) {
    if (!isGuest) {
      this.#offerSigns();
      return;
    }
    this.#greet(true);
    this.#leaving = setTimeout(() => this.#offerSigns(), GREETING_MS);
  }

  hide() {
    clearTimeout(this.#leaving);
    this.#greet(false);
    this.say('');
    delete this.#stage.dataset.walk;
  }

  say(text) {
    for (const answer of this.#answers) answer.textContent = text;
  }

  onKey(event) {
    if (!this.#stage.classList.contains('is-greeting')) moveWithArrows(event, this.#signs);
  }

  /** Walks up to the monitor or the window before it opens. A link that opens in another tab needs no walk. */
  #walkTo(sign, event) {
    if (this.#calm.matches || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    clearTimeout(this.#leaving);
    this.#stage.dataset.walk = sign.hash.slice(1);
    this.#leaving = setTimeout(() => (location.hash = sign.hash), WALK_MS);
  }

  #offerSigns() {
    this.#greet(false);
    this.#signs[0].focus({ preventScroll: true });
  }

  #greet(isGreeting) {
    this.#stage.classList.toggle('is-greeting', isGreeting);
    this.#greeting.textContent = isGreeting ? this.#texts.greeting : '';
  }
}
