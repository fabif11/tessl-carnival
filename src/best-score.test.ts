import { describe, expect, it } from 'vitest';
import { bestScoreText } from './best-score';

describe('bestScoreText', () => {
  it('says how to set a best score before any round ends', () => {
    expect(bestScoreText(undefined)).toBe('Play a round to set your best score');
  });

  it('shows a recorded best score, zero included', () => {
    expect(bestScoreText(120)).toBe('Best: 120');
    expect(bestScoreText(0)).toBe('Best: 0');
  });
});
