import type { CarnivalGame } from './carnival';

/** How many distinct booths a player needs for Midway Explorer. */
export const EXPLORER_BOOTHS = 3;

export interface PassportStamp {
  gameId: string;
  name: string;
  played: boolean;
  /** The player's best score, when they have one. */
  best?: number;
}

export interface Milestone {
  name: string;
  description: string;
  earned: boolean;
}

export interface Passport {
  stamps: PassportStamp[];
  milestones: Milestone[];
}

/**
 * A player's passport, read from the scores they have already recorded. Every
 * recorded score is a completed round, so the passport keeps nothing of its own:
 * it survives a reload with the scores, and reading it never changes them.
 */
export function passport(
  games: readonly CarnivalGame[],
  best: (gameId: string) => number | undefined,
): Passport {
  const stamps = games.map((game): PassportStamp => {
    const score = best(game.id);
    return score === undefined
      ? { gameId: game.id, name: game.name, played: false }
      : { gameId: game.id, name: game.name, played: true, best: score };
  });
  const played = stamps.filter((stamp) => stamp.played).length;
  const needed = Math.min(EXPLORER_BOOTHS, games.length);

  return {
    stamps,
    milestones: [
      {
        name: 'First Round',
        description: 'Finish a round at any booth.',
        earned: played > 0,
      },
      {
        name: 'Midway Explorer',
        description: `Finish a round at ${needed === 1 ? 'the booth' : `${needed} different booths`}.`,
        earned: played > 0 && played >= needed,
      },
    ],
  };
}
