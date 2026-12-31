import { InjectionToken } from '@angular/core';

/** A very short clip, with no sound, of something that Jochi or Django does. */
export interface Gesture {
  /** The name of its two files in `public/gestures/`, `<name>.mov` and `<name>.webm`. */
  readonly name: string;
  /** Which layer of the scene it is played over. */
  readonly who: 'jochi' | 'django';
}

/** The gestures of the scene, in the order in which they are played. With none, nothing is asked for. */
export const GESTURES = new InjectionToken<readonly Gesture[]>('GESTURES', {
  providedIn: 'root',
  factory: () => [],
});
