// Staged states for the four screenshots, rendered by the game's own code.
// The page reads ?shot=cover|action|goal|end&seed=N and freezes the world in
// a moment that shows the game at its best: title, mid-match action, a goal
// celebration, and the full-time panel. Nothing here edits the shipped game;
// it only sets up a world state and lets the renderer draw it.

import { PHASE, createWorld, resetPositions, startMatch } from './world.js';
import { PITCH } from './config.js';
import { makeConfetti } from './render.js';

function midY() {
  return PITCH.y + PITCH.height / 2;
}

/** Stage `world` for the named shot and return confetti pieces (goal only). */
export function stageShot(world, name, seed) {
  const confetti = [];
  if (name === 'cover') {
    // Title over a lined-up pitch: both teams on their home spots, ball
    // on the centre spot, clock at 00:00, score 0-0.
    resetPositions(world, 0);
    world.phase = PHASE.TITLE;
    world.clock = 0;
    world.score = [0, 0];
    world.shots = [0, 0];
    return confetti;
  }

  if (name === 'action') {
    // Mid-match: MERAH pressing high, the ball loose near the BIRU box,
    // the controlled forward sprinting onto it, clock at 67:12, 2-1.
    startMatch(world);
    world.phase = PHASE.PLAY;
    world.message = '';
    world.messageTimer = 0;
    world.clock = 134.4; // 67:12 on the match clock
    world.score = [2, 1];
    world.shots = [7, 5];
    world.shotsOnTarget = [4, 2];
    world.possession = [86, 64];
    world.stats = { passes: 23, tackles: 9, saves: 3 };
    const red = world.players.slice(0, 5);
    const blue = world.players.slice(5, 10);
    red[0].x = PITCH.x + 90; red[0].y = midY() - 30;
    red[1].x = PITCH.x + 420; red[1].y = midY() - 170;
    red[2].x = PITCH.x + 400; red[2].y = midY() + 150;
    red[3].x = PITCH.x + 780; red[3].y = midY() - 90;
    red[4].x = PITCH.x + 700; red[4].y = midY() + 60;
    blue[0].x = PITCH.x + PITCH.width - 60; blue[0].y = midY() + 40;
    blue[1].x = PITCH.x + PITCH.width - 260; blue[1].y = midY() - 140;
    blue[2].x = PITCH.x + PITCH.width - 300; blue[2].y = midY() + 120;
    blue[3].x = PITCH.x + 640; blue[3].y = midY() - 40;
    blue[4].x = PITCH.x + 560; blue[4].y = midY() + 110;
    for (const p of world.players) {
      p.vx = 0; p.vy = 0;
      p.faceX = p.team === 0 ? 1 : -1; p.faceY = 0;
      p.stamina = 62 + (p.index * 7) % 38;
    }
    // The controlled forward (Gilang, no. 5) is sprinting onto the ball.
    world.controlled = 4;
    const hero = red[4];
    hero.sprinting = true;
    hero.speed = 320;
    hero.faceX = 0.9; hero.faceY = 0.35;
    const ball = world.ball;
    ball.owner = null;
    ball.x = PITCH.x + 760;
    ball.y = midY() + 20;
    ball.vx = 260;
    ball.vy = 60;
    ball.z = 0;
    ball.vz = 0;
    ball.lastTouch = 0;
    world.excitement = 0.5;
    return confetti;
  }

  if (name === 'goal') {
    // The moment after MERAH's third goal: GOL! banner, confetti, crowd
    // jumping, scorer celebrating by the goal, clock at 78:24, 3-1.
    startMatch(world);
    world.phase = PHASE.GOAL;
    world.clock = 156.8; // 78:24
    world.score = [3, 1];
    world.shots = [11, 6];
    world.shotsOnTarget = [6, 3];
    world.possession = [104, 72];
    world.stats = { passes: 31, tackles: 12, saves: 4 };
    world.celebration = 2.4;
    world.message = 'GOL! Gilang — MERAH';
    world.messageTimer = 2.4;
    world.excitement = 1;
    const red = world.players.slice(0, 5);
    const blue = world.players.slice(5, 10);
    red[0].x = PITCH.x + 120; red[0].y = midY();
    red[1].x = PITCH.x + 520; red[1].y = midY() - 160;
    red[2].x = PITCH.x + 480; red[2].y = midY() + 170;
    red[3].x = PITCH.x + 900; red[3].y = midY() - 60;
    red[4].x = PITCH.x + PITCH.width - 130; red[4].y = midY() + 30;
    blue[0].x = PITCH.x + PITCH.width - 40; blue[0].y = midY() + 90;
    blue[1].x = PITCH.x + PITCH.width - 240; blue[1].y = midY() - 120;
    blue[2].x = PITCH.x + PITCH.width - 280; blue[2].y = midY() + 140;
    blue[3].x = PITCH.x + 700; blue[3].y = midY() - 80;
    blue[4].x = PITCH.x + 660; blue[4].y = midY() + 100;
    for (const p of world.players) {
      p.vx = 0; p.vy = 0;
      p.faceX = p.team === 0 ? 1 : -1; p.faceY = 0;
      p.stamina = 55 + (p.index * 11) % 40;
    }
    world.controlled = 4;
    const scorer = red[4];
    scorer.faceX = -0.6; scorer.faceY = -0.8;
    world.celebrationScorer = scorer;
    const ball = world.ball;
    ball.owner = null;
    ball.x = PITCH.x + PITCH.width - 8;
    ball.y = midY() - 20;
    ball.vx = 0; ball.vy = 0;
    ball.z = 0; ball.vz = 0;
    ball.lastTouch = 0;
    return makeConfetti(world, seed);
  }

  if (name === 'end') {
    // Full time: MERAH wins 3-1, three stars, the stats panel up.
    startMatch(world);
    world.phase = PHASE.FULLTIME;
    world.message = '';
    world.messageTimer = 0;
    world.clock = 180;
    world.score = [3, 1];
    world.shots = [14, 7];
    world.shotsOnTarget = [8, 3];
    world.possession = [118, 84];
    world.stats = { passes: 38, tackles: 15, saves: 5 };
    world.best = 'MENANG 3-1 vs BIRU TELUK';
    resetPositions(world, 0);
    world.phase = PHASE.FULLTIME;
    return confetti;
  }

  return confetti;
}

/** Build a world already staged for a shot (used by main.js in shot mode). */
export function worldForShot(name, seed) {
  const world = createWorld(seed);
  const confetti = stageShot(world, name, seed);
  return { world, confetti };
}
