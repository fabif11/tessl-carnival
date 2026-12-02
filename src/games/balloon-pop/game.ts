import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_SECONDS = 30;
export const POINTS_PER_POP = 10;
/** Seconds between new balloons. */
export const SPAWN_INTERVAL = 0.6;
export const BALLOON_RADIUS = { min: 22, max: 34 } as const;
/** Pixels per second upwards. */
export const BALLOON_SPEED = { min: 70, max: 140 } as const;
const BALLOON_COLORS = [
  theme.colors.stripeA,
  theme.colors.accent,
  theme.colors.water,
  theme.colors.danger,
];

export interface Balloon {
  x: number;
  y: number;
  radius: number;
  /** Pixels per second upwards. */
  speed: number;
  color: string;
}

export interface Pop {
  x: number;
  y: number;
  age: number;
}

export interface BalloonPopState {
  balloons: Balloon[];
  pops: Pop[];
  score: number;
  /** Seconds left in the round. */
  timeLeft: number;
  /** Seconds until the next balloon appears. */
  spawnIn: number;
  phase: 'playing' | 'over';
  /** Whether this round's score has been recorded. */
  recorded: boolean;
}

export function createState(): BalloonPopState {
  return {
    balloons: [],
    pops: [],
    score: 0,
    timeLeft: ROUND_SECONDS,
    spawnIn: 0,
    phase: 'playing',
    recorded: false,
  };
}

/** A new balloon just below the bottom edge. `random` returns numbers in [0, 1). */
export function spawnBalloon(random: () => number = Math.random): Balloon {
  const radius = BALLOON_RADIUS.min + random() * (BALLOON_RADIUS.max - BALLOON_RADIUS.min);
  return {
    x: radius + random() * (WIDTH - radius * 2),
    y: HEIGHT + radius,
    radius,
    speed: BALLOON_SPEED.min + random() * (BALLOON_SPEED.max - BALLOON_SPEED.min),
    color: BALLOON_COLORS[Math.floor(random() * BALLOON_COLORS.length)],
  };
}

export function isOnBalloon(balloon: Balloon, x: number, y: number): boolean {
  return Math.hypot(x - balloon.x, y - balloon.y) <= balloon.radius;
}

/**
 * Pops the frontmost balloon under the click. Returns the points scored: none
 * for an empty click, or once the round is over.
 */
export function pop(state: BalloonPopState, x: number, y: number): number {
  if (state.phase !== 'playing') return 0;
  // Balloons drawn later sit on top, so look from the end.
  for (let i = state.balloons.length - 1; i >= 0; i--) {
    const balloon = state.balloons[i];
    if (isOnBalloon(balloon, x, y)) {
      state.balloons.splice(i, 1);
      state.pops.push({ x: balloon.x, y: balloon.y, age: 0 });
      state.score += POINTS_PER_POP;
      return POINTS_PER_POP;
    }
  }
  return 0;
}

/** Advances the round by `dt` seconds. */
export function step(state: BalloonPopState, dt: number, random: () => number = Math.random) {
  for (const p of state.pops) p.age += dt;
  state.pops = state.pops.filter((p) => p.age < 0.3);

  if (state.phase !== 'playing') return;

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft === 0) {
    state.phase = 'over';
    return;
  }

  for (const balloon of state.balloons) balloon.y -= balloon.speed * dt;
  // Balloons that float off the top get away.
  state.balloons = state.balloons.filter((b) => b.y > -b.radius * 2);

  state.spawnIn -= dt;
  while (state.spawnIn <= 0) {
    state.balloons.push(spawnBalloon(random));
    state.spawnIn += SPAWN_INTERVAL;
  }
}

/**
 * Calls `record` with the final score once the round is over, and only once
 * per round. Returns true when it recorded.
 */
export function finishRound(state: BalloonPopState, record: (score: number) => void): boolean {
  if (state.phase !== 'over' || state.recorded) return false;
  state.recorded = true;
  record(state.score);
  return true;
}

function draw(ctx: CanvasRenderingContext2D, state: BalloonPopState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (const balloon of state.balloons) {
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(balloon.x, balloon.y + balloon.radius);
    ctx.lineTo(balloon.x, balloon.y + balloon.radius * 2.2);
    ctx.stroke();

    ctx.fillStyle = balloon.color;
    ctx.beginPath();
    ctx.ellipse(balloon.x, balloon.y, balloon.radius * 0.85, balloon.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.text;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(
      balloon.x - balloon.radius * 0.3,
      balloon.y - balloon.radius * 0.35,
      balloon.radius * 0.18,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 3;
  for (const p of state.pops) {
    ctx.globalAlpha = 1 - p.age / 0.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12 + p.age * 120, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Booth awning, in front of the balloons as they float away.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(state.timeLeft)}s`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const balloonPop: CarnivalGame = {
  id: 'balloon-pop',
  name: 'Balloon Pop',
  description: 'Pop as many balloons as you can before the 30 seconds run out.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();

    const onDown = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      if (state.phase === 'over') {
        // Wait for the score before starting another round.
        if (state.recorded) state = createState();
      } else {
        pop(state, x, y);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      finishRound(state, (score) => recordScore(balloonPop.id, score));
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default balloonPop;
