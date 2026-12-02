import { describe, expect, it } from 'vitest';
import { createScoreBoard, type CarnivalGame } from './carnival';
import { passport } from './passport';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

function games(...ids: string[]): CarnivalGame[] {
  return ids.map((id) => ({ id, name: id, description: '', start: () => () => {} }));
}

const booths = games('water-cannon', 'ring-toss', 'duck-pond', 'high-striker');

function earned(card: ReturnType<typeof passport>) {
  return card.milestones.filter((m) => m.earned).map((m) => m.name);
}

describe('passport', () => {
  it('is empty in a fresh browser', () => {
    const board = createScoreBoard(memoryStorage());
    const card = passport(booths, board.best);
    expect(card.stamps.map((s) => s.played)).toEqual([false, false, false, false]);
    expect(card.stamps.every((s) => s.best === undefined)).toBe(true);
    expect(earned(card)).toEqual([]);
  });

  it('counts scores stored before the passport existed, without rewriting them', () => {
    const stored = JSON.stringify([
      { gameId: 'water-cannon', score: 120, at: 1 },
      { gameId: 'water-cannon', score: 340, at: 2 },
      { gameId: 'ring-toss', score: 900, at: 3 },
    ]);
    const storage = memoryStorage({ 'tessl-carnival:scores': stored });
    const card = passport(booths, createScoreBoard(storage).best);

    expect(card.stamps).toEqual([
      { gameId: 'water-cannon', name: 'water-cannon', played: true, best: 340 },
      { gameId: 'ring-toss', name: 'ring-toss', played: true, best: 900 },
      { gameId: 'duck-pond', name: 'duck-pond', played: false },
      { gameId: 'high-striker', name: 'high-striker', played: false },
    ]);
    expect(earned(card)).toEqual(['First Round']);
    expect(storage.data.get('tessl-carnival:scores')).toBe(stored);
  });

  it('awards First Round after the first completed round, even a score of 0', () => {
    const board = createScoreBoard(memoryStorage());
    board.record('duck-pond', 0);
    expect(earned(passport(booths, board.best))).toEqual(['First Round']);
  });

  it('does not count replays of one booth towards Midway Explorer', () => {
    const board = createScoreBoard(memoryStorage());
    for (let round = 0; round < 5; round++) board.record('water-cannon', round * 10);
    board.record('ring-toss', 50);
    const card = passport(booths, board.best);
    expect(card.stamps.filter((s) => s.played)).toHaveLength(2);
    expect(earned(card)).toEqual(['First Round']);
  });

  it('awards Midway Explorer at the third distinct booth, not before', () => {
    const board = createScoreBoard(memoryStorage());
    board.record('water-cannon', 10);
    board.record('ring-toss', 10);
    expect(earned(passport(booths, board.best))).not.toContain('Midway Explorer');
    board.record('duck-pond', 10);
    expect(earned(passport(booths, board.best))).toEqual(['First Round', 'Midway Explorer']);
  });

  it('asks for every booth when there are fewer than three', () => {
    const two = games('water-cannon', 'ring-toss');
    const board = createScoreBoard(memoryStorage());
    board.record('water-cannon', 10);
    expect(earned(passport(two, board.best))).toEqual(['First Round']);
    board.record('ring-toss', 10);
    const card = passport(two, board.best);
    expect(earned(card)).toEqual(['First Round', 'Midway Explorer']);
    expect(card.milestones[1].description).toBe('Finish a round at 2 different booths.');
  });

  it('only counts booths that are on the midway', () => {
    const board = createScoreBoard(memoryStorage());
    board.record('closed-booth', 10);
    expect(earned(passport(booths, board.best))).toEqual([]);
  });

  it('keeps progress across a reload', () => {
    const storage = memoryStorage();
    const before = createScoreBoard(storage);
    before.record('water-cannon', 10);
    before.record('ring-toss', 20);
    before.record('duck-pond', 30);
    const after = createScoreBoard(storage);
    expect(earned(passport(booths, after.best))).toEqual(['First Round', 'Midway Explorer']);
  });
});
