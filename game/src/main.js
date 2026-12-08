// Boot and the game loop for Tendangan Senja. The loop runs the simulation
// on a fixed 60 Hz step and draws every animation frame. In shot mode
// (?shot=cover|action|goal|end) the world is staged once and drawn once, so
// a screenshot is a single deterministic render of the game's own code.

import { BEST_KEY, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { makeConfetti, makeCrowd, render } from './render.js';
import { PHASE, createWorld, startMatch, stepWorld } from './world.js';
import { worldForShot } from './shots.js';
import { playClick, playWhistle, setMuted, unlockAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const fans = makeCrowd(seed);
const input = createInput(canvas);

let world;
let confetti = [];
let shotDone = false;

if (shotName) {
  const staged = worldForShot(shotName, seed);
  world = staged.world;
  confetti = staged.confetti;
} else {
  world = createWorld(seed);
  try {
    world.best = window.localStorage.getItem(BEST_KEY);
  } catch {
    world.best = null;
  }
}

// A tiny handle for the headless play-test: read state, never drive the game.
window.__soccer = {
  get world() { return world; },
  get phase() { return world.phase; },
  get score() { return [...world.score]; },
  get clock() { return world.clock; },
  start() { startMatch(world); playWhistle(1); },
};

function fullTimeResult(w) {
  const result = w.score[0] > w.score[1] ? 'MENANG' : w.score[0] < w.score[1] ? 'KALAH' : 'SERI';
  return `${result} ${w.score[0]}-${w.score[1]} vs BIRU TELUK`;
}

let last = performance.now();
let accumulator = 0;
let time = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;

  if (shotName) {
    // One deterministic render, then hold it: the screenshot is taken from
    // this exact frame.
    if (!shotDone) {
      render(ctx, world, fans, confetti, 1.2, 0.016);
      shotDone = true;
      document.title = `shot:${shotName}`;
    }
    requestAnimationFrame(frame);
    return;
  }

  const pressed = input.takePressed();
  const clickTarget = input.takeClickTarget();
  const inputState = input.state;
  inputState.clickTarget = clickTarget;

  // Menu and global keys, handled here so the simulation never sees them.
  if (pressed.has('mute')) {
    setMuted(!document.body.classList.toggle('muted'));
  }
  if (world.phase === PHASE.TITLE && pressed.has('confirm')) {
    unlockAudio();
    playClick();
    startMatch(world);
    playWhistle(1);
  } else if (world.phase === PHASE.FULLTIME && pressed.has('restart')) {
    unlockAudio();
    playClick();
    startMatch(world);
    playWhistle(1);
  } else if (world.phase === PHASE.PLAY && pressed.has('pause')) {
    world.prevPhase = PHASE.PLAY;
    world.phase = PHASE.PAUSED;
  } else if (world.phase === PHASE.PAUSED && pressed.has('pause')) {
    world.phase = world.prevPhase;
  } else if (world.phase === PHASE.PAUSED && pressed.has('restart')) {
    startMatch(world);
    playWhistle(1);
  }
  if (pressed.has('confirm') || pressed.has('restart')) {
    unlockAudio();
  }

  // Fixed-step simulation, capped so a slow frame cannot spiral.
  accumulator += dt;
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    stepWorld(world, inputState, pressed);
    accumulator -= STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0;
  // One-shot presses are consumed by the first step; later steps see none.
  pressed.clear();

  // Goal confetti appears when a goal is scored live, and falls away after.
  if (world.phase === PHASE.GOAL && confetti.length === 0) {
    confetti = makeConfetti(world, world.seed);
  }
  if (world.phase !== PHASE.GOAL) confetti = [];

  render(ctx, world, fans, confetti, time, dt);

  // Remember the best result for the title screen.
  if (world.phase === PHASE.FULLTIME) {
    const result = fullTimeResult(world);
    if (world.best !== result) {
      world.best = result;
      try {
        window.localStorage.setItem(BEST_KEY, result);
      } catch {
        // Private browsing: the title simply shows no best result.
      }
    }
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
