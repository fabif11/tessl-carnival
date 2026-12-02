/** What the midway shows for a game's best score, or how to get one. */
export function bestScoreText(best: number | undefined): string {
  return best === undefined ? 'Play a round to set your best score' : `Best: ${best}`;
}
