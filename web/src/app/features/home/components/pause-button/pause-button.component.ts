import { afterNextRender, ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

/** The button that leaves the scene still, and lets it go on. */
@Component({
  selector: 'app-pause-button',
  templateUrl: './pause-button.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PauseButtonComponent {
  /** Whether the scene is still now: then the button offers to play it. */
  readonly isStill = input.required<boolean>();

  /** Each press. Whoever listens changes the scene. */
  readonly pressed = output();

  /** False until the browser can use the button: the page arrives written, and without scripts it would do nothing. */
  protected readonly isReady = signal(false);

  /** What the button does now, for whoever does not see its drawing. */
  protected readonly label = computed(() =>
    this.isStill() ? $localize`:@@pause.play:Play the scene` : $localize`:@@pause.pause:Pause the scene`,
  );

  constructor() {
    afterNextRender(() => this.isReady.set(true));
  }
}
