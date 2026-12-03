# Pattern Match

Watch the lights, then repeat the pattern. Every pattern you get right adds a step.

## How to play

- Four pads sit in a grid. Each has its own colour, shape and number, so you can
  tell them apart without the colour:

  | Pad | Shape    | Key |
  | --- | -------- | --- |
  | 1   | Circle   | `1` |
  | 2   | Square   | `2` |
  | 3   | Triangle | `3` |
  | 4   | Diamond  | `4` |

- First, watch: the booth lights the pattern one pad at a time. Presses while it
  plays back are ignored.
- Then repeat it: click or tap the pads, or press their number keys, in the same order.
- Get the whole pattern right and the booth plays it back again with one more
  step on the end.
- One wrong pad ends the round.
- On the round over screen, pick **Play again** (or press `Enter` or `Space`) to
  start a new round, or **Midway** (or press `Esc`) to go back to the midway.

## Scoring

You score 1 point for every pattern you repeat in full. The pattern you got
wrong scores nothing, so a wrong first pad scores 0.

Your final score is saved to the carnival's score board once, when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `finishPlayback`, `press`,
  `saveScoreOnce`, `litPadAt`, `padAt`, `buttonAt`, `padForKey`) and the
  `patternMatch` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic, and for `start` cleaning up its
  animation frame and listeners.
