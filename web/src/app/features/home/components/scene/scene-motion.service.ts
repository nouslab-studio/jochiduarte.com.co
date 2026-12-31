import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

/** Whether the visitor left the scene still. It lives here once: the styles, the button and the gestures obey it. */
@Injectable({ providedIn: 'root' })
export class SceneMotionService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly still = signal(false);

  /** True while the visitor has the scene paused. Every visit starts with it moving. */
  readonly isStill = this.still.asReadonly();

  /** Leaves the scene still, or lets it go on, also for the styles: they read the class `still` of the page. */
  toggle(): void {
    this.still.update((isStill) => !isStill);
    this.root.classList.toggle('still', this.still());
  }
}
