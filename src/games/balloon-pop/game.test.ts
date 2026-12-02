import { describe, expect, it, vi } from 'vitest';
import {
  POINTS_PER_POP,
  ROUND_SECONDS,
  SPAWN_INTERVAL,
  createState,
  finishRound,
  pop,
  spawnBalloon,
  step,
  type Balloon,
} from './game';

const balloon = (x: number, y: number): Balloon => ({
  x,
  y,
  radius: 30,
  speed: 100,
  color: 'red',
});
const half = () => 0.5;

describe('balloon pop', () => {
  it('starts a 30 second round with no score and no balloons', () => {
    const state = createState();
    expect(state.timeLeft).toBe(ROUND_SECONDS);
    expect(ROUND_SECONDS).toBe(30);
    expect(state.score).toBe(0);
    expect(state.balloons).toHaveLength(0);
    expect(state.phase).toBe('playing');
  });

  it('scores a pop once per balloon', () => {
    const state = createState();
    state.balloons = [balloon(200, 200)];
    expect(pop(state, 205, 210)).toBe(POINTS_PER_POP);
    expect(state.score).toBe(POINTS_PER_POP);
    expect(state.balloons).toHaveLength(0);
    expect(pop(state, 205, 210)).toBe(0);
    expect(state.score).toBe(POINTS_PER_POP);
  });

  it('pops only the frontmost of two overlapping balloons', () => {
    const state = createState();
    const back = balloon(200, 200);
    const front = balloon(210, 200);
    state.balloons = [back, front];
    pop(state, 205, 200);
    expect(state.balloons).toEqual([back]);
    expect(state.score).toBe(POINTS_PER_POP);
  });

  it('scores nothing for an empty click', () => {
    const state = createState();
    state.balloons = [balloon(200, 200)];
    expect(pop(state, 600, 400)).toBe(0);
    expect(state.score).toBe(0);
    expect(state.balloons).toHaveLength(1);
  });

  it('ends the round when the time runs out', () => {
    const state = createState();
    step(state, ROUND_SECONDS - 1, half);
    expect(state.phase).toBe('playing');
    expect(state.timeLeft).toBeCloseTo(1);
    step(state, 1, half);
    expect(state.phase).toBe('over');
    expect(state.timeLeft).toBe(0);
  });

  it('counts down in small steps the same as in one big one', () => {
    const state = createState();
    for (let i = 0; i < ROUND_SECONDS * 20; i++) step(state, 0.05, half);
    expect(state.phase).toBe('over');
  });

  it('stops taking pops once the time has run out', () => {
    const state = createState();
    state.balloons = [balloon(200, 200)];
    step(state, ROUND_SECONDS, half);
    expect(pop(state, 200, 200)).toBe(0);
    expect(state.score).toBe(0);
  });

  it('spawns balloons as time passes and lets them float away', () => {
    const state = createState();
    step(state, 0.01, half);
    expect(state.balloons).toHaveLength(1);
    step(state, SPAWN_INTERVAL, half);
    expect(state.balloons).toHaveLength(2);

    const escaping = balloon(200, -100);
    state.balloons = [escaping];
    state.spawnIn = 10;
    step(state, 0.01, half);
    expect(state.balloons).not.toContain(escaping);
  });

  it('spawns balloons below the bottom edge, inside the booth', () => {
    for (const r of [0, 0.5, 0.999]) {
      const b = spawnBalloon(() => r);
      expect(b.x - b.radius).toBeGreaterThanOrEqual(0);
      expect(b.x + b.radius).toBeLessThanOrEqual(800);
      expect(b.y).toBeGreaterThan(500);
    }
  });

  it('records the final score exactly once per round', () => {
    const record = vi.fn();
    const state = createState();
    state.balloons = [balloon(200, 200)];
    pop(state, 200, 200);

    expect(finishRound(state, record)).toBe(false);
    expect(record).not.toHaveBeenCalled();

    step(state, ROUND_SECONDS, half);
    expect(finishRound(state, record)).toBe(true);
    expect(finishRound(state, record)).toBe(false);
    step(state, 1, half);
    finishRound(state, record);
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(POINTS_PER_POP);

    const next = createState();
    step(next, ROUND_SECONDS, half);
    finishRound(next, record);
    expect(record).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenLastCalledWith(0);
  });
});
