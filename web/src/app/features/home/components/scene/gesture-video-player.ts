import type { GestureEnd, GesturePlayer } from './gesture-round';
import type { Gesture } from './gestures';

// In this order: Safari plays WebM without its transparency, and the other browsers do not play QuickTime.
const FORMATS = [
  { extension: 'mov', type: 'video/quicktime; codecs="hvc1"' },
  { extension: 'webm', type: 'video/webm; codecs="vp9"' },
];

const PLAYING_CLASS = 'is-playing';

/** The gesture that is being shown, and what has to be undone when it ends. */
interface Turn {
  readonly video: HTMLVideoElement;
  readonly listeners: AbortController;
  readonly finish: (end: GestureEnd) => void;
}

const buildSource = (name: string, { extension, type }: (typeof FORMATS)[number]) => {
  const source = document.createElement('source');
  source.src = `/gestures/${name}.${extension}`;
  source.type = type;
  return source;
};

/**
 * Plays the clips over their layers: one video for Jochi and another for Django. The box of each one says `is-playing`
 * only while its clip shows frames, and then the styles hide the layer: there is never a hole where the character is.
 */
export class GestureVideoPlayer implements GesturePlayer {
  private readonly loaded = new Map<HTMLVideoElement, string>();
  private turn: Turn | null = null;

  constructor(private readonly videos: Readonly<Record<Gesture['who'], HTMLVideoElement>>) {}

  play(gesture: Gesture, onEnd: (end: GestureEnd) => void): void {
    const video = this.videos[gesture.who];
    const finish = (end: GestureEnd) => {
      this.leave();
      if (end !== 'ended') this.unload(video);
      onEnd(end);
    };
    this.turn = { video, listeners: new AbortController(), finish };
    this.listen(this.turn);
    if (this.loaded.get(video) !== gesture.name) this.load(video, gesture.name);
    this.resume();
  }

  hold(): void {
    this.turn?.video.pause();
  }

  resume(): void {
    if (!this.turn) return;
    const { video, listeners, finish } = this.turn;
    video.play().catch(({ name }: DOMException) => {
      // Holding a clip that is still arriving also rejects it: nobody has refused it, and it can go on later.
      if (listeners.signal.aborted || name === 'AbortError') return;
      finish(name === 'NotSupportedError' ? 'failed' : 'refused');
    });
  }

  stop(): void {
    if (!this.turn) return;
    const { video } = this.turn;
    this.leave();
    video.pause();
    this.unload(video);
  }

  private listen({ video, listeners: { signal }, finish }: Turn): void {
    video.addEventListener('playing', () => video.parentElement?.classList.add(PLAYING_CLASS), { signal });
    video.addEventListener('ended', () => finish('ended'), { signal });
    const onError = ({ target }: Event) => {
      const isPassedOver =
        target instanceof HTMLSourceElement && target.nextElementSibling && !video.canPlayType(target.type);
      // A format that this browser does not play is not a failure: it goes on to the next one. If it does play it and the
      // file did not arrive, it must not go on: Safari would show the WebM without its transparency.
      if (!isPassedOver) finish('failed');
    };
    // The error of a source does not go up to its video: it is only seen on its way down.
    video.addEventListener('error', onError, { signal, capture: true });
  }

  /** The layer is seen again, and what the video says from now on is not heard. */
  private leave(): void {
    this.turn?.listeners.abort();
    this.turn?.video.parentElement?.classList.remove(PLAYING_CLASS);
    this.turn = null;
  }

  private load(video: HTMLVideoElement, name: string): void {
    // The attribute only counts for a video written by the browser itself, and one with sound is refused.
    video.muted = true;
    video.preload = 'auto';
    video.replaceChildren(...FORMATS.map((format) => buildSource(name, format)));
    video.load();
    this.loaded.set(video, name);
  }

  private unload(video: HTMLVideoElement): void {
    video.preload = 'none';
    video.replaceChildren();
    video.load();
    this.loaded.delete(video);
  }
}
