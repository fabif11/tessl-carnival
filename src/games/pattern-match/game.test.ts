import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BUTTONS,
  LEAD_IN_MS,
  LIGHT_MS,
  PADS,
  STEP_MS,
  buttonAt,
  createState,
  finishPlayback,
  litPadAt,
  padAt,
  padForKey,
  patternMatch,
  playbackDuration,
  press,
  saveScoreOnce,
  type PatternMatchState,
} from './game';

/** A random source that returns the pads in `pads` in turn, so every round is the same. */
function padsInTurn(...pads: number[]) {
  let i = 0;
  return () => (pads[i++ % pads.length] + 0.5) / PADS.length;
}

/** Repeats the whole sequence correctly. */
function repeatSequence(state: PatternMatchState, random: () => number) {
  finishPlayback(state);
  for (const pad of [...state.sequence]) press(state, pad, random);
}

describe('pattern match', () => {
  it('starts with a one step sequence, playing back, and no score', () => {
    const state = createState(padsInTurn(2));
    expect(state.sequence).toEqual([2]);
    expect(state.phase).toBe('playback');
    expect(state.score).toBe(0);
  });

  it('adds one step and a point for each completed sequence', () => {
    const random = padsInTurn(0, 3, 1, 2);
    const state = createState(random);
    repeatSequence(state, random);
    expect(state.sequence).toEqual([0, 3]);
    expect(state.score).toBe(1);
    expect(state.phase).toBe('playback');
    repeatSequence(state, random);
    expect(state.sequence).toEqual([0, 3, 1]);
    expect(state.score).toBe(2);
  });

  it('keeps the earlier steps when the sequence grows', () => {
    const random = padsInTurn(1, 2, 0, 3, 1);
    const state = createState(random);
    for (let i = 0; i < 4; i++) repeatSequence(state, random);
    expect(state.sequence).toEqual([1, 2, 0, 3, 1]);
  });

  it('ignores input during playback', () => {
    const state = createState(padsInTurn(1));
    expect(press(state, 1)).toBe('ignored');
    expect(press(state, 0)).toBe('ignored');
    expect(state.phase).toBe('playback');
    expect(state.inputIndex).toBe(0);
    expect(state.score).toBe(0);
  });

  it('takes input once playback has finished', () => {
    const random = padsInTurn(1, 2);
    const state = createState(random);
    finishPlayback(state);
    expect(state.phase).toBe('input');
    expect(press(state, 1, random)).toBe('completed');
  });

  it('counts a correct pad partway through the sequence', () => {
    const random = padsInTurn(0, 1, 2);
    const state = createState(random);
    repeatSequence(state, random);
    finishPlayback(state);
    expect(press(state, 0, random)).toBe('correct');
    expect(state.inputIndex).toBe(1);
    expect(state.phase).toBe('input');
  });

  it('ends the round on a wrong pad and scores the completed sequences', () => {
    const random = padsInTurn(0, 1, 2);
    const state = createState(random);
    repeatSequence(state, random);
    repeatSequence(state, random);
    finishPlayback(state);
    expect(press(state, 0, random)).toBe('correct');
    expect(press(state, 3, random)).toBe('wrong');
    expect(state.phase).toBe('over');
    expect(state.score).toBe(2);
    expect(press(state, 1, random)).toBe('ignored');
  });

  it('scores nothing when the first pad is wrong', () => {
    const state = createState(padsInTurn(0));
    finishPlayback(state);
    expect(press(state, 2)).toBe('wrong');
    expect(state.score).toBe(0);
  });

  it('saves the final score exactly once', () => {
    const random = padsInTurn(3, 0);
    const state = createState(random);
    repeatSequence(state, random);
    const save = vi.fn();
    saveScoreOnce(state, save);
    expect(save).not.toHaveBeenCalled();
    finishPlayback(state);
    press(state, 1, random);
    saveScoreOnce(state, save);
    saveScoreOnce(state, save);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(1);
  });

  it('restarts with a fresh round after one ends', () => {
    const random = padsInTurn(2, 1);
    const state = createState(random);
    repeatSequence(state, random);
    finishPlayback(state);
    press(state, 0, random);
    saveScoreOnce(state, () => {});
    const next = createState(padsInTurn(3));
    expect(next).toEqual({
      sequence: [3],
      phase: 'playback',
      inputIndex: 0,
      score: 0,
      scoreSaved: false,
    });
    const save = vi.fn();
    finishPlayback(next);
    press(next, 0);
    saveScoreOnce(next, save);
    expect(save).toHaveBeenCalledWith(0);
  });

  it('lights each step of the sequence in turn during playback', () => {
    const sequence = [2, 0, 2];
    expect(litPadAt(sequence, 0)).toBeUndefined();
    expect(litPadAt(sequence, LEAD_IN_MS)).toBe(2);
    expect(litPadAt(sequence, LEAD_IN_MS + LIGHT_MS)).toBeUndefined();
    expect(litPadAt(sequence, LEAD_IN_MS + STEP_MS)).toBe(0);
    expect(litPadAt(sequence, LEAD_IN_MS + 2 * STEP_MS + 10)).toBe(2);
    expect(litPadAt(sequence, playbackDuration(sequence))).toBeUndefined();
  });

  it('tells the pads apart by label and shape as well as colour', () => {
    expect(new Set(PADS.map((pad) => pad.label)).size).toBe(PADS.length);
    expect(new Set(PADS.map((pad) => pad.shape)).size).toBe(PADS.length);
  });

  it('maps keys 1 to 4 to the pads', () => {
    expect(['1', '2', '3', '4'].map(padForKey)).toEqual([0, 1, 2, 3]);
    expect(padForKey('5')).toBeUndefined();
  });

  it('finds the pad or button under a pointer', () => {
    for (const [i, pad] of PADS.entries()) {
      expect(padAt(pad.x + pad.size / 2, pad.y + pad.size / 2)).toBe(i);
    }
    expect(padAt(5, 5)).toBeUndefined();
    for (const button of BUTTONS) {
      expect(buttonAt(button.x + 5, button.y + 5)).toBe(button.action);
    }
    expect(buttonAt(5, 5)).toBeUndefined();
  });
});

describe('pattern match booth cleanup', () => {
  afterEach(() => vi.unstubAllGlobals());

  function fakeTarget() {
    const listeners = new Map<string, unknown>();
    return {
      listeners,
      addEventListener: vi.fn((type: string, fn: unknown) => listeners.set(type, fn)),
      removeEventListener: vi.fn((type: string, fn: unknown) => {
        if (listeners.get(type) === fn) listeners.delete(type);
      }),
    };
  }

  it('cancels the pending frame and removes every listener it added', () => {
    const win = fakeTarget();
    const canvas = {
      ...fakeTarget(),
      width: 0,
      height: 0,
      getContext: () => ({}),
    };
    const frames = new Set<number>();
    let nextFrame = 1;
    vi.stubGlobal('window', win);
    vi.stubGlobal('requestAnimationFrame', () => {
      frames.add(nextFrame);
      return nextFrame++;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));

    const stop = patternMatch.start(canvas as unknown as HTMLCanvasElement);
    expect(frames.size).toBe(1);
    expect(canvas.listeners.size + win.listeners.size).toBeGreaterThan(0);

    stop();
    expect(frames.size).toBe(0);
    expect(canvas.listeners.size).toBe(0);
    expect(win.listeners.size).toBe(0);
  });
});
