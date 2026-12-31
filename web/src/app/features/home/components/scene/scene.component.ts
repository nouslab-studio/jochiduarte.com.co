import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { watchGesturePermission } from './gesture-permission';
import { GestureRound } from './gesture-round';
import { GestureVideoPlayer } from './gesture-video-player';
import { GESTURES } from './gestures';

/** The workshop at night, by layers, with the name on its shutter and the short gestures of Jochi and Django. */
@Component({
  selector: 'app-scene',
  templateUrl: './scene.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SceneComponent {
  /** Whether the visitor left the scene still: the gestures stop where they are. */
  readonly isStill = input(false);

  /** His name, the same in every language. */
  protected readonly name = { first: 'Jochi', last: 'Duarte' };

  private readonly gestures = inject(GESTURES);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly jochiVideo = viewChild.required<ElementRef<HTMLVideoElement>>('jochiVideo');
  private readonly djangoVideo = viewChild.required<ElementRef<HTMLVideoElement>>('djangoVideo');
  private readonly isTabHidden = signal(false);

  constructor() {
    if (this.gestures.length) afterNextRender(() => this.startGestures());
  }

  private startGestures(): void {
    const player = new GestureVideoPlayer({
      jochi: this.jochiVideo().nativeElement,
      django: this.djangoVideo().nativeElement,
    });
    const round = new GestureRound(this.gestures, player);
    const life = new AbortController();
    this.destroyRef.onDestroy(() => {
      life.abort();
      round.stop();
    });

    const readTab = () => this.isTabHidden.set(document.hidden);
    readTab();
    document.addEventListener('visibilitychange', readTab, { signal: life.signal });
    // A hidden tab holds the gestures apart from the visitor's own pause, which is still there when it is seen again.
    effect(() => (this.isStill() || this.isTabHidden() ? round.hold() : round.release()), { injector: this.injector });
    watchGesturePermission((isAllowed) => (isAllowed ? round.start() : round.stop()), life.signal);
  }
}
