import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** Milliseconds before playback lights the first pad. */
export const LEAD_IN_MS = 700;
/** Milliseconds each step of playback takes, and how long its pad stays lit. */
export const STEP_MS = 650;
export const LIGHT_MS = 450;
/** Milliseconds a pad stays lit after the player presses it. */
const PRESS_FLASH_MS = 200;

export interface Pad {
  /** Shown on the pad, and the key that presses it. */
  label: string;
  shape: 'circle' | 'square' | 'triangle' | 'diamond';
  color: string;
  x: number;
  y: number;
  size: number;
}

const PAD_SIZE = 150;
const PAD_GAP = 24;
const GRID_LEFT = (WIDTH - PAD_SIZE * 2 - PAD_GAP) / 2;
const GRID_TOP = 70;

export const PADS: readonly Pad[] = (
  [
    { label: '1', shape: 'circle', color: theme.colors.stripeA },
    { label: '2', shape: 'square', color: theme.colors.water },
    { label: '3', shape: 'triangle', color: theme.colors.accent },
    { label: '4', shape: 'diamond', color: theme.colors.muted },
  ] as const
).map((pad, i) => ({
  ...pad,
  x: GRID_LEFT + (i % 2) * (PAD_SIZE + PAD_GAP),
  y: GRID_TOP + Math.floor(i / 2) * (PAD_SIZE + PAD_GAP),
  size: PAD_SIZE,
}));

export interface Button {
  action: 'replay' | 'midway';
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The buttons on the round over screen. */
export const BUTTONS: readonly Button[] = [
  {
    action: 'replay',
    label: 'Play again (Enter)',
    x: WIDTH / 2 - 230,
    y: 300,
    width: 210,
    height: 50,
  },
  { action: 'midway', label: 'Midway (Esc)', x: WIDTH / 2 + 20, y: 300, width: 210, height: 50 },
];

export interface PatternMatchState {
  /** Pad indexes, in the order the player has to repeat them. */
  sequence: number[];
  /** `playback` shows the sequence and ignores input; `input` waits for the player. */
  phase: 'playback' | 'input' | 'over';
  /** How many pads of the sequence the player has repeated this turn. */
  inputIndex: number;
  /** Completed sequences this round. */
  score: number;
  scoreSaved: boolean;
}

export type PressResult = 'ignored' | 'correct' | 'completed' | 'wrong';

/** A pad index from 0 to 3, picked with `random`, which returns [0, 1) like Math.random. */
export function randomPad(random: () => number): number {
  return Math.min(Math.floor(random() * PADS.length), PADS.length - 1);
}

/** Starts a round, and a round after it: a one step sequence, ready to play back. */
export function createState(random: () => number = Math.random): PatternMatchState {
  return {
    sequence: [randomPad(random)],
    phase: 'playback',
    inputIndex: 0,
    score: 0,
    scoreSaved: false,
  };
}

/** How long playing back `sequence` takes, lead-in included. */
export function playbackDuration(sequence: readonly number[]): number {
  return LEAD_IN_MS + sequence.length * STEP_MS;
}

/** The pad lit `elapsedMs` into playback, or undefined between lights. */
export function litPadAt(sequence: readonly number[], elapsedMs: number): number | undefined {
  const t = elapsedMs - LEAD_IN_MS;
  if (t < 0) return undefined;
  const step = Math.floor(t / STEP_MS);
  if (step >= sequence.length || t % STEP_MS >= LIGHT_MS) return undefined;
  return sequence[step];
}

/** Ends playback and hands the turn to the player. */
export function finishPlayback(state: PatternMatchState): void {
  if (state.phase !== 'playback') return;
  state.phase = 'input';
  state.inputIndex = 0;
}

/**
 * The player presses a pad. Ignored outside the player's turn. A wrong pad ends
 * the round; finishing the sequence scores a point and adds one step to it.
 */
export function press(
  state: PatternMatchState,
  pad: number,
  random: () => number = Math.random,
): PressResult {
  if (state.phase !== 'input') return 'ignored';
  if (state.sequence[state.inputIndex] !== pad) {
    state.phase = 'over';
    return 'wrong';
  }
  state.inputIndex += 1;
  if (state.inputIndex < state.sequence.length) return 'correct';
  state.score += 1;
  state.sequence.push(randomPad(random));
  state.inputIndex = 0;
  state.phase = 'playback';
  return 'completed';
}

/** Saves the final score with `save` once the round is over, and never twice. */
export function saveScoreOnce(state: PatternMatchState, save: (score: number) => void): void {
  if (state.phase !== 'over' || state.scoreSaved) return;
  state.scoreSaved = true;
  save(state.score);
}

function inside(
  x: number,
  y: number,
  box: { x: number; y: number; width: number; height: number },
) {
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/** The pad under a point on the canvas, or undefined. */
export function padAt(x: number, y: number): number | undefined {
  const index = PADS.findIndex((pad) =>
    inside(x, y, { x: pad.x, y: pad.y, width: pad.size, height: pad.size }),
  );
  return index === -1 ? undefined : index;
}

/** The round over button under a point on the canvas, or undefined. */
export function buttonAt(x: number, y: number): Button['action'] | undefined {
  return BUTTONS.find((button) => inside(x, y, button))?.action;
}

/** The pad a key presses, or undefined. Keys 1 to 4, on the top row or the number pad. */
export function padForKey(key: string): number | undefined {
  const index = PADS.findIndex((pad) => pad.label === key);
  return index === -1 ? undefined : index;
}

function drawShape(ctx: CanvasRenderingContext2D, shape: Pad['shape'], cx: number, cy: number) {
  const r = 34;
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'square') {
    ctx.rect(cx - r, cy - r, r * 2, r * 2);
  } else if (shape === 'triangle') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy + r * 0.8);
    ctx.lineTo(cx - r, cy + r * 0.8);
    ctx.closePath();
  } else {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
  }
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, state: PatternMatchState, lit: number | undefined) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  PADS.forEach((pad, i) => {
    const on = i === lit;
    ctx.globalAlpha = on ? 1 : 0.35;
    ctx.fillStyle = pad.color;
    ctx.beginPath();
    ctx.roundRect(pad.x, pad.y, pad.size, pad.size, theme.radius);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (on) {
      ctx.strokeStyle = colors.text;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.fillStyle = colors.background;
    drawShape(ctx, pad.shape, pad.x + pad.size / 2, pad.y + pad.size / 2 - 10);
    ctx.fillStyle = on ? colors.background : colors.text;
    ctx.font = canvasFont('body', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(pad.label, pad.x + pad.size / 2, pad.y + pad.size - 14);
  });

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(
    state.phase === 'playback' ? 'Watch the pattern' : 'Your turn: repeat it',
    WIDTH - 16,
    HEIGHT - 20,
  );

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Wrong pad! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2 - 20);
    for (const button of BUTTONS) {
      ctx.fillStyle = colors.surface;
      ctx.beginPath();
      ctx.roundRect(button.x, button.y, button.width, button.height, theme.radius);
      ctx.fill();
      ctx.fillStyle = colors.text;
      ctx.font = canvasFont('body', 'bold');
      ctx.fillText(button.label, button.x + button.width / 2, button.y + 32);
    }
  }
}

export const patternMatch: CarnivalGame = {
  id: 'pattern-match',
  name: 'Pattern Match',
  description:
    'Watch the lights, then repeat the pattern. Every pattern you get right adds a step.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let playbackStart = performance.now();
    let flash: { pad: number; until: number } | undefined;

    const restart = () => {
      state = createState();
      playbackStart = performance.now();
      flash = undefined;
    };

    const pressPad = (pad: number) => {
      const result = press(state, pad);
      if (result === 'ignored') return;
      flash = { pad, until: performance.now() + PRESS_FLASH_MS };
      if (result === 'completed') playbackStart = performance.now();
      if (result === 'wrong') saveScoreOnce(state, (score) => recordScore(patternMatch.id, score));
    };

    const act = (action: Button['action']) => {
      if (action === 'replay') restart();
      else location.hash = '#/';
    };

    const onDown = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      if (state.phase === 'over') {
        const action = buttonAt(x, y);
        if (action) act(action);
        return;
      }
      const pad = padAt(x, y);
      if (pad !== undefined) pressPad(pad);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (state.phase === 'over') {
        if (event.key === 'Enter' || event.key === ' ') act('replay');
        else if (event.key === 'Escape') act('midway');
        else return;
        event.preventDefault();
        return;
      }
      const pad = padForKey(event.key);
      if (pad === undefined) return;
      event.preventDefault();
      pressPad(pad);
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    const loop = (time: number) => {
      const elapsed = time - playbackStart;
      if (state.phase === 'playback' && elapsed >= playbackDuration(state.sequence)) {
        finishPlayback(state);
      }
      let lit = state.phase === 'playback' ? litPadAt(state.sequence, elapsed) : undefined;
      if (flash && time < flash.until) lit = flash.pad;
      draw(ctx, state, lit);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  },
};

export default patternMatch;
