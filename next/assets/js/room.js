import { moveWithArrows } from './arrow-keys.js';

const GREETING_MS = 2800;

/** The room with the light on and its three signs. */
export class Room {
  #texts;
  #stage;
  #greeting = document.getElementById('greeting');
  #signs = [...document.querySelectorAll('.sign')];
  // One place inside the room and another below it: the styles show the one that fits the screen.
  #answers = document.querySelectorAll('[data-answer]');
  #leaving = 0;

  constructor({ texts, stage }) {
    this.#texts = texts;
    this.#stage = stage;
    for (const sign of document.querySelectorAll('button.sign')) {
      sign.addEventListener('click', () => this.say(texts.notYet));
    }
  }

  /** Whoever came through the door is greeted first; whoever arrives by the address finds the signs at once. */
  show(isGuest) {
    this.say('');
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
  }

  say(text) {
    for (const answer of this.#answers) answer.textContent = text;
  }

  onKey(event) {
    if (!this.#stage.classList.contains('is-greeting')) moveWithArrows(event, this.#signs);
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
