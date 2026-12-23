const GREETING_MS = 2800;

/** The room with the light on. */
export class Room {
  #texts;
  #stage;
  #greeting = document.getElementById('greeting');
  #leaving = 0;

  constructor({ texts, stage }) {
    this.#texts = texts;
    this.#stage = stage;
  }

  /** Whoever came through the door is greeted; whoever arrives by the address is not. */
  show(isGuest) {
    this.#greet(isGuest);
    if (isGuest) this.#leaving = setTimeout(() => this.#greet(false), GREETING_MS);
  }

  hide() {
    clearTimeout(this.#leaving);
    this.#greet(false);
  }

  #greet(isGreeting) {
    this.#stage.classList.toggle('is-greeting', isGreeting);
    this.#greeting.textContent = isGreeting ? this.#texts.greeting : '';
  }
}
