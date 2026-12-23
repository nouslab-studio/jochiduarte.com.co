import { moveWithArrows } from './arrow-keys.js?v=f9d1c43a';
import { Rose } from './rose.js?v=f9d1c43a';

const GREETING_MS = 2800;
const WALK_MS = 650;

export const ROOM_ADDRESS = '#room';

/** The room with the light on, its three signs and ROSE. */
export class Room {
  #texts;
  #stage;
  #calm;
  #greeting = document.getElementById('greeting');
  #signs = [...document.querySelectorAll('.sign')];
  // One place inside the room and another below it: the styles show the one that fits the screen.
  #answers = document.querySelectorAll('[data-answer]');
  #rose = null;
  #leaving = 0;

  constructor({ texts, stage, calm }) {
    this.#texts = texts;
    this.#stage = stage;
    this.#calm = calm;
    // The page a browser kept from the release before does not have her.
    const rose = document.getElementById('rose');
    if (rose) this.#rose = new Rose({ element: rose, calm, onOpen: () => this.#answer('') });
    for (const link of [...this.#signs, ...(this.#rose?.links ?? [])]) {
      if (link.hash) link.addEventListener('click', (event) => this.#walkTo(link, event));
    }
  }

  /** Whoever came through the door is greeted first; whoever arrives by the address finds the signs at once. */
  show({ isGuest }) {
    this.#rose?.prepare();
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
    this.#answer('');
    this.#rose?.close();
    delete this.#stage.dataset.walk;
  }

  /** Whoever takes the CV with ROSE open is answered by her: they never speak at once. */
  say(text) {
    if (this.#rose?.isOpen) this.#rose.handOver();
    else this.#answer(text);
  }

  onKey(event) {
    if (this.#stage.classList.contains('is-greeting')) return;
    if (this.#rose?.isOpen) this.#rose.onKey(event);
    else moveWithArrows(event, this.#rose ? [...this.#signs, this.#rose.icon] : this.#signs);
  }

  #answer(text) {
    for (const answer of this.#answers) answer.textContent = text;
  }

  /** Walks up to the monitor or the window before it opens. A link that opens in another tab needs no walk. */
  #walkTo(link, event) {
    if (this.#calm.matches || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    clearTimeout(this.#leaving);
    this.#stage.dataset.walk = link.hash.slice(1);
    this.#leaving = setTimeout(() => (location.hash = link.hash), WALK_MS);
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
