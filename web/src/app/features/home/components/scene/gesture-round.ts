import type { Gesture } from './gestures';

/** How long after the scene has arrived the first gesture starts, in milliseconds. */
export const FIRST_WAIT_MS = 4000;

/** How long after the end of a gesture the next one starts, in milliseconds. */
export const NEXT_WAIT_MS = 9000;

/** How a gesture ends: whole, without a clip that can be shown, or because the device does not let any clip play. */
export type GestureEnd = 'ended' | 'failed' | 'refused';

/** Who shows the clips, one at a time. */
export interface GesturePlayer {
  /** Shows a gesture from its start, and says once how it ended, unless it is stopped before. */
  play(gesture: Gesture, onEnd: (end: GestureEnd) => void): void;
  /** Leaves the clip where it is. */
  hold(): void;
  /** Lets the clip go on from where it was held. */
  resume(): void;
  /** Takes the clip away, without saying that it ended. */
  stop(): void;
}

/** The order of the gestures and the waits between them: one at a time, and from the start again after the last one. */
export class GestureRound {
  private position = 0;
  private wait = FIRST_WAIT_MS;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private phase: 'stopped' | 'waiting' | 'playing' = 'stopped';
  private isHeld = false;

  constructor(
    private gestures: readonly Gesture[],
    private readonly player: GesturePlayer,
  ) {}

  /** Starts the round with the first wait. If it has already started, or there is nothing left to play, it does nothing. */
  start(): void {
    if (this.phase === 'stopped') this.waitFor(FIRST_WAIT_MS);
  }

  /** Ends the wait or the clip there is. `start` begins again, by the same gesture. */
  stop(): void {
    clearTimeout(this.timer);
    if (this.phase === 'playing') this.player.stop();
    this.phase = 'stopped';
  }

  /** Leaves everything where it is, also what is started later, until `release`. */
  hold(): void {
    this.isHeld = true;
    clearTimeout(this.timer);
    if (this.phase === 'playing') this.player.hold();
  }

  /** Goes on: the clip from where it was, and a wait from its start. */
  release(): void {
    if (!this.isHeld) return;
    this.isHeld = false;
    if (this.phase === 'waiting') this.waitFor(this.wait);
    if (this.phase === 'playing') this.player.resume();
  }

  private waitFor(wait: number): void {
    this.phase = this.gestures.length ? 'waiting' : 'stopped';
    this.wait = wait;
    if (this.phase === 'waiting' && !this.isHeld) this.timer = setTimeout(() => this.playNext(), wait);
  }

  private playNext(): void {
    if (this.position >= this.gestures.length) this.position = 0;
    const gesture = this.gestures[this.position];
    this.phase = 'playing';
    this.player.play(gesture, (end) => this.settle(gesture, end));
  }

  private settle(gesture: Gesture, end: GestureEnd): void {
    // The next one takes the place of the one that leaves, so the position only moves after a whole gesture.
    if (end === 'ended') this.position += 1;
    if (end === 'failed') this.gestures = this.gestures.filter((other) => other !== gesture);
    // An iPhone that saves battery refuses all of them: trying again would only spend more.
    if (end === 'refused') this.gestures = [];
    this.waitFor(NEXT_WAIT_MS);
  }
}
