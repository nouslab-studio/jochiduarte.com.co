const CLIPS = new URL('../video/', import.meta.url);

/** The clip, as an address that the browser already has whole: Safari does not play from every server otherwise. */
async function fetchClip(gesture) {
  const response = await fetch(new URL(`${gesture}.mp4`, CLIPS));
  if (!response.ok) throw new Error(`The clip ${gesture} answered ${response.status}`);
  return URL.createObjectURL(await response.blob());
}

/**
 * ROSE's gestures. Each one starts and ends in the picture that is under it, is seen once and leaves her still. Without
 * them she stays still and answers all the same, so a failure here stops nothing.
 */
export class Face {
  #films;
  #fetchClip;
  #requests = new Map();
  #clips = new Map();
  #gesture = null;
  #shown = null;
  #turn = 0;

  constructor(films, fetchFile = fetchClip) {
    this.#films = films;
    this.#fetchClip = fetchFile;
    for (const film of films) film.addEventListener('ended', () => this.#finish(film));
  }

  /** Brings the clip of a gesture, once. */
  load(gesture) {
    if (!this.#requests.has(gesture)) this.#requests.set(gesture, this.#request(gesture));
    return this.#requests.get(gesture);
  }

  /** Makes a gesture. The same one is not started over, and of several only the last one is seen. */
  async act(gesture) {
    if (gesture === this.#gesture) return;
    this.#gesture = gesture;
    this.#turn += 1;
    const turn = this.#turn;
    // With the clip here nothing is waited for: in Low Power Mode, Safari only starts a film inside the tap.
    if (!this.#clips.has(gesture)) await this.load(gesture);
    if (turn !== this.#turn) return;
    if (this.#clips.has(gesture)) await this.#play(this.#clips.get(gesture), turn);
    else this.#gesture = null;
  }

  /** Nobody is looking: she goes back to being still. */
  rest() {
    this.#turn += 1;
    this.#gesture = null;
    for (const film of this.#films) {
      film.pause();
      film.classList.remove('is-playing');
    }
  }

  async #request(gesture) {
    try {
      this.#clips.set(gesture, await this.#fetchClip(gesture));
    } catch {
      this.#requests.delete(gesture);
    }
  }

  async #play(clip, turn) {
    const [film, before] = this.#films;
    film.src = clip;
    try {
      await film.play();
    } catch {
      // The device refuses, to save battery: the picture under the film is still there.
      if (turn === this.#turn) this.rest();
      return;
    }
    if (turn !== this.#turn) return;
    this.#films = [before, film];
    this.#shown = this.#gesture;
    film.classList.add('is-playing');
    before.classList.remove('is-playing');
  }

  #finish(film) {
    if (!film.classList.contains('is-playing')) return;
    film.classList.remove('is-playing');
    // Another one may be about to start.
    if (this.#gesture === this.#shown) this.#gesture = null;
  }
}
