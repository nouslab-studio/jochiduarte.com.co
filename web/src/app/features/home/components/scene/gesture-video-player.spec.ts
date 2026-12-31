import type { GestureEnd } from './gesture-round';
import { GestureVideoPlayer } from './gesture-video-player';
import type { Gesture } from './gestures';

const NOD: Gesture = { name: 'nod', who: 'jochi' };
const EAR: Gesture = { name: 'ear', who: 'django' };
const STRUM: Gesture = { name: 'strum', who: 'jochi' };

const MOV = 'video/quicktime; codecs="hvc1"';
const WEBM = 'video/webm; codecs="vp9"';

const buildVideo = () => {
  const box = document.createElement('div');
  const video = document.createElement('video');
  video.preload = 'none';
  box.append(video);
  return { box, video };
};

/** A browser that plays one of the two formats, and a promise of `play()` that the test ends as it wants. */
const preparePlayer = (playable: string) => {
  const attempt: { reject: (reason: DOMException) => void } = { reject: () => undefined };
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        attempt.reject = reject;
      }),
  );
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockImplementation((type) =>
    type === playable ? 'probably' : '',
  );

  const jochi = buildVideo();
  const django = buildVideo();
  const player = new GestureVideoPlayer({ jochi: jochi.video, django: django.video });
  const onEnd = vi.fn<(end: GestureEnd) => void>();
  const reject = async (name: string) => {
    attempt.reject(new DOMException('', name));
    await Promise.resolve();
    await Promise.resolve();
  };
  return { player, jochi, django, onEnd, play, pause, load, reject };
};

const isPlaying = ({ box }: { box: HTMLElement }) => box.classList.contains('is-playing');
const fire = (target: Element, type: string) => target.dispatchEvent(new Event(type));

describe('GestureVideoPlayer', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks for the clip only at its turn, with the file for Safari first', () => {
    const { player, jochi, django, onEnd, play } = preparePlayer(WEBM);
    expect(jochi.video.children).toHaveLength(0);

    player.play(NOD, onEnd);

    const sources = [...jochi.video.querySelectorAll('source')];
    expect(sources.map((source) => [source.getAttribute('src'), source.type])).toEqual([
      ['/gestures/nod.mov', MOV],
      ['/gestures/nod.webm', WEBM],
    ]);
    expect(jochi.video.preload).toBe('auto');
    expect(play).toHaveBeenCalledOnce();
    expect(django.video.children).toHaveLength(0);
  });

  it('is silent before it plays, or a browser would refuse it', () => {
    const { player, jochi, onEnd, play } = preparePlayer(WEBM);
    let wasMuted = false;
    play.mockImplementation(function (this: HTMLMediaElement) {
      wasMuted = this.muted;
      return Promise.resolve();
    });

    player.play(NOD, onEnd);

    expect(wasMuted).toBe(true);
    expect(jochi.video.muted).toBe(true);
  });

  it('takes the place of the layer only while the clip shows frames', () => {
    const { player, jochi, onEnd } = preparePlayer(WEBM);
    player.play(NOD, onEnd);
    expect(isPlaying(jochi)).toBe(false);

    fire(jochi.video, 'playing');
    expect(isPlaying(jochi)).toBe(true);

    fire(jochi.video, 'ended');
    expect(isPlaying(jochi)).toBe(false);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('ended');
  });

  it('does not ask again for the clip that the video already has', () => {
    const { player, jochi, onEnd, load } = preparePlayer(WEBM);
    player.play(NOD, onEnd);
    fire(jochi.video, 'ended');
    load.mockClear();

    player.play(NOD, onEnd);
    expect(load).not.toHaveBeenCalled();
    fire(jochi.video, 'ended');

    player.play(STRUM, onEnd);
    expect(load).toHaveBeenCalledOnce();
    expect(jochi.video.querySelector('source')?.getAttribute('src')).toBe('/gestures/strum.mov');
  });

  it('goes on when the browser does not play the first format, and fails with the second', () => {
    const { player, jochi, onEnd } = preparePlayer(WEBM);
    player.play(NOD, onEnd);
    const [mov, webm] = jochi.video.querySelectorAll('source');

    fire(mov, 'error');
    expect(onEnd).not.toHaveBeenCalled();

    fire(webm, 'error');
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('failed');
  });

  it('does not let Safari go on to the format that it plays without its transparency', () => {
    const { player, jochi, onEnd } = preparePlayer(MOV);
    player.play(NOD, onEnd);

    fire(jochi.video.querySelectorAll('source')[0], 'error');

    expect(onEnd).toHaveBeenCalledExactlyOnceWith('failed');
    expect(jochi.video.children).toHaveLength(0);
  });

  it('shows the layer again when the clip breaks in the middle', () => {
    const { player, jochi, onEnd } = preparePlayer(WEBM);
    player.play(NOD, onEnd);
    fire(jochi.video, 'playing');

    fire(jochi.video, 'error');

    expect(isPlaying(jochi)).toBe(false);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('failed');
  });

  it.each([
    { reason: 'NotAllowedError', end: 'refused' },
    { reason: 'NotSupportedError', end: 'failed' },
  ])('says $end when play() is rejected with $reason', async ({ reason, end }) => {
    const { player, jochi, onEnd, reject } = preparePlayer(WEBM);
    player.play(NOD, onEnd);

    await reject(reason);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith(end);
    expect(isPlaying(jochi)).toBe(false);
    expect(jochi.video.children).toHaveLength(0);
  });

  it('is held while it was still arriving without counting it as refused, and goes on', async () => {
    const { player, jochi, onEnd, play, pause, reject } = preparePlayer(WEBM);
    player.play(NOD, onEnd);

    player.hold();
    await reject('AbortError');
    expect(pause).toHaveBeenCalledOnce();
    expect(onEnd).not.toHaveBeenCalled();

    player.resume();
    expect(play).toHaveBeenCalledTimes(2);
    fire(jochi.video, 'playing');
    expect(isPlaying(jochi)).toBe(true);
  });

  it('keeps the frame in sight while it is held', () => {
    const { player, jochi, onEnd } = preparePlayer(WEBM);
    player.play(NOD, onEnd);
    fire(jochi.video, 'playing');

    player.hold();

    expect(isPlaying(jochi)).toBe(true);
    expect(jochi.video.children).toHaveLength(2);
  });

  it('is stopped with the layer in sight, and says nothing more', async () => {
    const { player, jochi, onEnd, pause, reject } = preparePlayer(WEBM);
    player.play(NOD, onEnd);
    fire(jochi.video, 'playing');

    player.stop();
    fire(jochi.video, 'playing');
    fire(jochi.video, 'ended');
    await reject('NotAllowedError');

    expect(pause).toHaveBeenCalledOnce();
    expect(isPlaying(jochi)).toBe(false);
    expect(jochi.video.children).toHaveLength(0);
    expect(jochi.video.preload).toBe('none');
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('plays each gesture over its own layer', () => {
    const { player, jochi, django, onEnd } = preparePlayer(WEBM);

    player.play(EAR, onEnd);
    fire(django.video, 'playing');

    expect(isPlaying(django)).toBe(true);
    expect(isPlaying(jochi)).toBe(false);
  });

  it('has nothing to hold, resume nor stop with no clip', () => {
    const { player, play, pause } = preparePlayer(WEBM);

    player.hold();
    player.resume();
    player.stop();

    expect(play).not.toHaveBeenCalled();
    expect(pause).not.toHaveBeenCalled();
  });
});
