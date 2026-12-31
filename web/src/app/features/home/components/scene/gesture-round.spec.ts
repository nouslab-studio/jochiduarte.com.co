import { FIRST_WAIT_MS, type GestureEnd, type GesturePlayer, GestureRound, NEXT_WAIT_MS } from './gesture-round';
import type { Gesture } from './gestures';

const NOD: Gesture = { name: 'nod', who: 'jochi' };
const EAR: Gesture = { name: 'ear', who: 'django' };
const STRUM: Gesture = { name: 'strum', who: 'jochi' };

/** A long while: whatever had to happen has happened. */
const LONG_MS = 60 * 60 * 1000;

const prepareRound = (gestures: readonly Gesture[]) => {
  const played: string[] = [];
  let tellEnd: (end: GestureEnd) => void = () => undefined;
  const player = {
    play: vi.fn<GesturePlayer['play']>((gesture, onEnd) => {
      played.push(gesture.name);
      tellEnd = onEnd;
    }),
    hold: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
  };
  const round = new GestureRound(gestures, player);
  return { round, player, played, end: (how: GestureEnd) => tellEnd(how) };
};

describe('GestureRound', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('does nothing at all with an empty list', () => {
    const { round, played } = prepareRound([]);

    round.start();

    expect(vi.getTimerCount()).toBe(0);
    expect(played).toEqual([]);
  });

  it('waits before the first gesture, and only once even if it is started twice', () => {
    const { round, played } = prepareRound([NOD]);

    round.start();
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS - 1);
    expect(played).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(played).toEqual(['nod']);
  });

  it('plays them in order, one at a time, with a wait after the end of each, and then from the start', () => {
    const { round, played, end } = prepareRound([NOD, EAR]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    vi.advanceTimersByTime(LONG_MS);
    expect(played).toEqual(['nod']);

    end('ended');
    vi.advanceTimersByTime(NEXT_WAIT_MS - 1);
    expect(played).toEqual(['nod']);
    vi.advanceTimersByTime(1);
    expect(played).toEqual(['nod', 'ear']);

    end('ended');
    vi.advanceTimersByTime(NEXT_WAIT_MS);
    expect(played).toEqual(['nod', 'ear', 'nod']);
  });

  it.each([
    { failing: 0, expected: ['nod', 'ear', 'strum', 'ear'] },
    { failing: 1, expected: ['nod', 'ear', 'strum', 'nod'] },
    { failing: 2, expected: ['nod', 'ear', 'strum', 'nod', 'ear', 'nod'] },
  ])('leaves out the gesture that fails, number $failing, and goes on with the others', ({ failing, expected }) => {
    const { round, played, end } = prepareRound([NOD, EAR, STRUM]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    for (let turn = 0; turn < expected.length - 1; turn += 1) {
      end(turn === failing ? 'failed' : 'ended');
      vi.advanceTimersByTime(NEXT_WAIT_MS);
    }

    expect(played).toEqual(expected);
  });

  it('ends when the only gesture fails', () => {
    const { round, played, end } = prepareRound([NOD]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    end('failed');
    round.start();
    vi.advanceTimersByTime(LONG_MS);

    expect(played).toEqual(['nod']);
  });

  it('tries no other gesture once the device refuses one, not even if it is started again', () => {
    const { round, played, end } = prepareRound([NOD, EAR]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    end('refused');
    round.stop();
    round.start();
    vi.advanceTimersByTime(LONG_MS);

    expect(played).toEqual(['nod']);
  });

  it('holds the clip where it is, and lets it go on', () => {
    const { round, player, played } = prepareRound([NOD]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    round.hold();
    expect(player.hold).toHaveBeenCalledOnce();
    expect(player.resume).not.toHaveBeenCalled();

    round.release();
    expect(player.resume).toHaveBeenCalledOnce();
    expect(played).toEqual(['nod']);
  });

  it('starts no gesture while it is held, and waits again when it goes on', () => {
    const { round, played } = prepareRound([NOD]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS - 1);
    round.hold();
    vi.advanceTimersByTime(LONG_MS);
    expect(played).toEqual([]);

    round.release();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    expect(played).toEqual(['nod']);
  });

  it('starts no gesture if it was held before it was started', () => {
    const { round, played } = prepareRound([NOD]);
    round.hold();

    round.start();
    vi.advanceTimersByTime(LONG_MS);

    expect(played).toEqual([]);
  });

  it('starts no other gesture when a clip ends just as it is held', () => {
    const { round, played, end } = prepareRound([NOD, EAR]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);
    round.hold();

    end('ended');
    vi.advanceTimersByTime(LONG_MS);
    expect(played).toEqual(['nod']);

    round.release();
    vi.advanceTimersByTime(NEXT_WAIT_MS);
    expect(played).toEqual(['nod', 'ear']);
  });

  it('stops the clip and every wait, and can be started again', () => {
    const { round, player, played } = prepareRound([NOD]);
    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);

    round.stop();
    vi.advanceTimersByTime(LONG_MS);
    expect(player.stop).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);

    round.start();
    round.stop();
    expect(vi.getTimerCount()).toBe(0);

    round.start();
    vi.advanceTimersByTime(FIRST_WAIT_MS);
    expect(played).toEqual(['nod', 'nod']);
  });
});
