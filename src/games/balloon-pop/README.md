# Balloon Pop

Pop as many balloons as you can before the 30 seconds run out.

## How to play

- Balloons float up from the bottom of the booth. Click one to pop it.
- A round lasts 30 seconds. When the time runs out, clicks no longer pop anything.
- Click again on the game over screen to play another round.

## Scoring

- Every balloon you pop scores 10 points, and each balloon can only be popped once.
- Where two balloons overlap, a click pops only the one in front.
- A click that misses every balloon scores nothing.
- Balloons that float off the top get away and score nothing.

Your final score is saved to the carnival's score board once, when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `pop`, `step`, `spawnBalloon`,
  `finishRound`) and the `balloonPop` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
