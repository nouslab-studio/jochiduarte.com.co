import { TestBed } from '@angular/core/testing';
import { FIRST_WAIT_MS, NEXT_WAIT_MS } from './gesture-round';
import { type Gesture, GESTURES } from './gestures';
import { SceneComponent } from './scene.component';

const NOD: Gesture = { name: 'nod', who: 'jochi' };
const EAR: Gesture = { name: 'ear', who: 'django' };

/** A long while: whatever had to happen has happened. */
const LONG_MS = 60 * 60 * 1000;

const root = document.documentElement;

/** What a device answers about motion, or about saving data, and may change while the page is open. */
const buildAnswer = <Name extends string>(name: Name, value: boolean) => {
  const answer = Object.assign(new EventTarget(), { [name]: value });
  const change = (next: boolean) => {
    Object.assign(answer, { [name]: next });
    answer.dispatchEvent(new Event('change'));
  };
  return { answer, change };
};

interface Device {
  readonly gestures?: readonly Gesture[];
  readonly wantsLessMotion?: boolean;
  readonly savesData?: boolean;
}

/** Opens the scene with the veil on, as it is while its images arrive. */
const openScene = async ({ gestures = [NOD], wantsLessMotion = false, savesData = false }: Device = {}) => {
  root.className = 'loading';
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  const motion = buildAnswer('matches', wantsLessMotion);
  const matchMedia = vi.fn(() => motion.answer);
  vi.stubGlobal('matchMedia', matchMedia);
  const data = buildAnswer('saveData', savesData);
  Object.defineProperty(navigator, 'connection', { configurable: true, value: data.answer });

  TestBed.configureTestingModule({ providers: [{ provide: GESTURES, useValue: gestures }] });
  const fixture = TestBed.createComponent(SceneComponent);
  await fixture.whenStable();
  // Only now, so that Angular's own waits do not count.
  vi.useFakeTimers();

  const scene = fixture.nativeElement as HTMLElement;
  const findVideo = (who: Gesture['who']) => scene.querySelector<HTMLVideoElement>(`.${who} video`)!;
  const setStates = async (states: string) => {
    root.className = states;
    // What watches the classes is told just after they change.
    await Promise.resolve();
  };
  const setTabHidden = (isHidden: boolean) => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(isHidden);
    document.dispatchEvent(new Event('visibilitychange'));
    fixture.detectChanges();
  };
  const setStill = (isStill: boolean) => {
    fixture.componentRef.setInput('isStill', isStill);
    fixture.detectChanges();
  };
  const isPlaying = (who: Gesture['who']) => findVideo(who).parentElement?.classList.contains('is-playing');
  return {
    fixture,
    scene,
    play,
    pause,
    matchMedia,
    motion,
    data,
    findVideo,
    setStates,
    setTabHidden,
    setStill,
    isPlaying,
  };
};

const playFirst = async (device?: Device) => {
  const page = await openScene(device);
  await page.setStates('');
  vi.advanceTimersByTime(FIRST_WAIT_MS);
  page.findVideo('jochi').dispatchEvent(new Event('playing'));
  return page;
};

const describeImage = (image: Element | null) =>
  Object.fromEntries((image?.getAttributeNames() ?? []).map((name) => [name, image?.getAttribute(name)]));

describe('SceneComponent', () => {
  afterEach(() => {
    // The scene goes away while its videos are still the false ones.
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'connection');
    root.className = '';
  });

  describe('its layers', () => {
    it('has the backdrop, tall and wide, with its description, before anything else', async () => {
      const { scene } = await openScene();

      const picture = scene.querySelector('.scene > picture:first-child');
      expect(describeImage(picture!.querySelector('source'))).toEqual({
        media: '(orientation: landscape)',
        srcset: '/scene/backdrop-wide-small.webp 1600w, /scene/backdrop-wide.webp 2752w',
        sizes: 'max(100vw, 180vh)',
        width: '2752',
        height: '1536',
      });
      expect(describeImage(picture!.querySelector('img'))).toEqual({
        class: 'layer backdrop',
        src: '/scene/backdrop-tall.webp',
        srcset: '/scene/backdrop-tall-small.webp 1024w, /scene/backdrop-tall.webp 1536w',
        sizes: 'max(100vw, 128vh - 39rem)',
        width: '1536',
        height: '2752',
        alt: 'At night, a workshop with its shutter half open and warm light inside. I’m sitting at the entrance with my bass, and next to me is Django, a gray French bulldog wearing headphones.',
        fetchpriority: 'high',
      });
    });

    it('has the shutter, tall and wide, as decoration', async () => {
      const { scene } = await openScene();

      const shutter = scene.querySelector('.shutter');
      expect(describeImage(shutter!.previousElementSibling)).toEqual({
        media: '(orientation: landscape)',
        srcset: '/scene/shutter-wide-small.webp 1248w, /scene/shutter-wide.webp 2147w',
        sizes: 'calc(max(100vw, 180vh) * 0.7802)',
        width: '2147',
        height: '553',
      });
      expect(describeImage(shutter)).toEqual({
        class: 'shutter',
        src: '/scene/shutter-tall.webp',
        srcset: '/scene/shutter-tall-small.webp 888w, /scene/shutter-tall.webp 1332w',
        sizes: 'calc(max(100vw, 128vh - 39rem) * 0.8672)',
        width: '1332',
        height: '884',
        alt: '',
      });
    });

    it('has Jochi and Django in their boxes', async () => {
      const { scene } = await openScene();

      expect(describeImage(scene.querySelector('.jochi > img'))).toEqual({
        src: '/scene/jochi.webp',
        srcset: '/scene/jochi-small.webp 560w, /scene/jochi.webp 841w',
        sizes: '(orientation: landscape) calc(max(100vw, 180vh) * 0.2064), calc(max(100vw, 128vh - 39rem) * 0.5475)',
        width: '841',
        height: '1039',
        alt: '',
      });
      expect(describeImage(scene.querySelector('.django > img'))).toEqual({
        src: '/scene/django.webp',
        srcset: '/scene/django-small.webp 179w, /scene/django.webp 268w',
        sizes: '(orientation: landscape) calc(max(100vw, 180vh) * 0.0658), calc(max(100vw, 128vh - 39rem) * 0.1751)',
        width: '268',
        height: '442',
        alt: '',
      });
    });

    it('has a video in each box that asks for nothing, and that nobody can reach nor hear', async () => {
      const { findVideo } = await openScene();

      for (const who of ['jochi', 'django'] as const) {
        expect(describeImage(findVideo(who))).toEqual({
          class: 'gesture',
          muted: '',
          playsinline: '',
          disableremoteplayback: '',
          'aria-hidden': 'true',
          tabindex: '-1',
          preload: 'none',
        });
        expect(findVideo(who).children).toHaveLength(0);
      }
    });

    it('has the name, which leads to the start, and the two lines, painted on the shutter', async () => {
      const { scene } = await openScene();

      expect(scene.querySelector('.paint h1 a')?.getAttribute('href')).toBe('./');
      expect(scene.querySelector('.paint h1')?.textContent).toBe('Jochi Duarte');
      expect(scene.querySelector('.paint h1 span')?.textContent).toBe('Duarte');
      expect(scene.querySelector('.paint p')?.textContent).toBe(
        'Software engineer in Bogotá. The rest is in the workshop.',
      );
    });

    it('has a place to touch for each chapter', async () => {
      const { scene } = await openScene();

      const spots = [...scene.querySelectorAll('.spots > label')];
      expect(spots.map((spot) => [spot.className, spot.getAttribute('for'), spot.getAttribute('aria-hidden')])).toEqual(
        [
          ['spot spot-work', 'chapter-work', 'true'],
          ['spot spot-django', 'chapter-django', 'true'],
          ['spot spot-sudo', 'chapter-sudo', 'true'],
          ['spot spot-nouslab', 'chapter-nouslab', 'true'],
        ],
      );
    });
  });

  describe('its gestures', () => {
    it('asks for nothing, waits for nothing and listens to nothing with an empty list', async () => {
      const { setStates, play, matchMedia, findVideo } = await openScene({ gestures: [] });

      await setStates('');
      vi.advanceTimersByTime(LONG_MS);

      expect(vi.getTimerCount()).toBe(0);
      expect(matchMedia).not.toHaveBeenCalled();
      expect(play).not.toHaveBeenCalled();
      expect(findVideo('jochi').children).toHaveLength(0);
    });

    it('waits for the whole scene, and then plays them one after another', async () => {
      const { setStates, play, findVideo, isPlaying } = await openScene({ gestures: [NOD, EAR] });
      vi.advanceTimersByTime(LONG_MS);
      expect(play).not.toHaveBeenCalled();

      await setStates('');
      vi.advanceTimersByTime(FIRST_WAIT_MS);
      findVideo('jochi').dispatchEvent(new Event('playing'));
      expect([isPlaying('jochi'), isPlaying('django')]).toEqual([true, false]);

      findVideo('jochi').dispatchEvent(new Event('ended'));
      vi.advanceTimersByTime(NEXT_WAIT_MS);
      findVideo('django').dispatchEvent(new Event('playing'));
      expect([isPlaying('jochi'), isPlaying('django')]).toEqual([false, true]);
    });

    it('plays them also when the scene had arrived before the page woke up', async () => {
      const page = await openScene();
      await page.setStates('');
      page.fixture.destroy();
      vi.useRealTimers();
      page.play.mockClear();

      const fixture = TestBed.createComponent(SceneComponent);
      vi.useFakeTimers();
      fixture.detectChanges();
      vi.advanceTimersByTime(FIRST_WAIT_MS);

      expect(page.play).toHaveBeenCalledOnce();
    });

    it('asks for nothing when a layer of the scene is missing', async () => {
      const { setStates, play } = await openScene();

      await setStates('loading no-scene');
      await setStates('no-scene');
      vi.advanceTimersByTime(LONG_MS);

      expect(play).not.toHaveBeenCalled();
    });

    it.each([{ wantsLessMotion: true }, { savesData: true }])(
      'asks for nothing when the device says %o',
      async (device) => {
        const { setStates, play, findVideo } = await openScene(device);

        await setStates('');
        vi.advanceTimersByTime(LONG_MS);

        expect(play).not.toHaveBeenCalled();
        expect(findVideo('jochi').children).toHaveLength(0);
      },
    );

    it('does without what the browser does not say of saving data', async () => {
      const page = await openScene();
      page.fixture.destroy();
      vi.useRealTimers();
      Reflect.deleteProperty(navigator, 'connection');
      root.className = '';

      const fixture = TestBed.createComponent(SceneComponent);
      vi.useFakeTimers();
      fixture.detectChanges();
      vi.advanceTimersByTime(FIRST_WAIT_MS);

      expect(page.play).toHaveBeenCalledOnce();
    });

    it.each(['motion', 'data'] as const)(
      'shows the layers again when the device asks for less %s later',
      async (what) => {
        const page = await playFirst();
        expect(page.isPlaying('jochi')).toBe(true);
        page.play.mockClear();

        page[what].change(true);
        vi.advanceTimersByTime(LONG_MS);

        expect(page.isPlaying('jochi')).toBe(false);
        expect(page.play).not.toHaveBeenCalled();
      },
    );

    it('stops the clip where it is with the pause, and lets it go on', async () => {
      const { setStill, play, pause, isPlaying } = await playFirst();
      play.mockClear();

      setStill(true);
      expect(pause).toHaveBeenCalledOnce();
      expect(isPlaying('jochi')).toBe(true);
      expect(play).not.toHaveBeenCalled();

      setStill(false);
      expect(play).toHaveBeenCalledOnce();
    });

    it('stops the clip in a hidden tab, and lets it go on when it is seen again', async () => {
      const { setTabHidden, play, pause } = await playFirst();
      play.mockClear();

      setTabHidden(true);
      expect(pause).toHaveBeenCalledOnce();

      setTabHidden(false);
      expect(play).toHaveBeenCalledOnce();
    });

    it('stays still after a hidden tab if the visitor had paused it', async () => {
      const { setTabHidden, setStill, play } = await playFirst();
      setStill(true);
      play.mockClear();

      setTabHidden(true);
      setTabHidden(false);
      expect(play).not.toHaveBeenCalled();

      setStill(false);
      expect(play).toHaveBeenCalledOnce();
    });

    it('leaves nothing behind when it goes away', async () => {
      const { fixture, isPlaying, play, motion, data, setStates, setTabHidden } = await playFirst();
      play.mockClear();

      fixture.destroy();
      motion.change(false);
      data.change(false);
      await setStates('still');
      setTabHidden(false);
      vi.advanceTimersByTime(LONG_MS);

      expect(isPlaying('jochi')).toBe(false);
      expect(play).not.toHaveBeenCalled();
    });
  });
});
