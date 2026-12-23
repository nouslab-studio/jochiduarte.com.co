import { ROOM_ADDRESS } from './room.js?v=95f727cb';

/** A place that fills the screen, such as the message. The styles show it when the address names it. */
export class Place {
  #element;

  constructor(element) {
    this.#element = element;
  }

  show() {
    this.goToTop();
    this.#element.querySelector('h2').focus({ preventScroll: true });
  }

  hide() {}

  /** Nothing here answers to a download: the device announces it. */
  say() {}

  onKey(event) {
    if (event.key === 'Escape') location.hash = ROOM_ADDRESS;
  }

  goToTop() {
    this.#element.scrollTop = 0;
  }
}
