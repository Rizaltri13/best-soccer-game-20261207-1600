// The match itself: players, the ball, the clock, goals and the AI.
// Everything here is pure simulation over a fixed step; rendering lives in
// render.js and input lives in input.js.
//
// Two teams of five (goalkeeper + 2 defenders + 2 forwards) play one 90-minute
// match on a 1280x720 pitch. MERAH (the player's team) attacks the right
// goal. The player controls the MERAH player nearest the ball; Tab switches
// to the next one. Teammates and opponents run the same role-based AI:
// chase the ball when it is loose, hold formation when their team has it,
// press the carrier when defending, and the goalkeeper guards the line.

import {
  BALL, CELEBRATION_SECONDS, GOAL, MATCH_SECONDS, MATCH_MINUTES,
  PASS, PITCH, PLAYER, RESTART_PAUSE, SHOOT, STEP, TEAMS,
} from './config.js';
import { clamp, lerp, mulberry32 } from './random.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

function pitchX(frac) {
  return PITCH.x + frac * PITCH.width;
}

function pitchY(frac) {
  return PITCH.y + frac * PITCH.height;
}

function makePlayer(team, index, rnd) {
  const home = team.home[index];
  return {
    team: team.id,
    index,
    number: index + 1,
    name: team.names[index],
    x: pitchX(home.x),
    y: pitchY(home.y),
    homeX: pitchX(home.x),
    homeY: pitchY(home.y),
    vx: 0,
    vy: 0,
    faceX: team.id === 0 ? 1 : -1,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    speed: 0,
    // AI bookkeeping, refreshed every step.
    role: index === 0 ? 'gk' : index <= 2 ? 'def' : 'fwd',
    targetX: pitchX(home.x),
    targetY: pitchY(home.y),
    tackleCooldown: 0,
    // Per-player cooldowns: an AI pass or shot never eats the player's own.
    shootCooldown: 0,
    passCooldown: 0,
  };
}

function makeBall() {
  return {
    x: pitchX(0.5),
    y: pitchY(0.5),
    vx: 0,
    vy: 0,
    z: 0, // height above the grass: shots rise, then fall back down
    vz: 0,
    owner: null, // the player dribbling it, or null while it is loose
    lastTouch: null, // team id that last touched it (for kick-ins)
    looseTimer: 0,
  };
}

/** A fresh match state, seeded so staged screenshots are repeatable. */
export function createWorld(seed = 7) {
  const rnd = mulberry32(seed);
  const world = {
    seed,
    rnd,
    phase: PHASE.TITLE,
    prevPhase: PHASE.TITLE,
    clock: 0, // real seconds of play elapsed
    score: [0, 0],
    shots: [0, 0],
    shotsOnTarget: [0, 0],
    possession: [0, 0], // seconds each team held the ball
    players: [],
    ball: makeBall(),
    controlled: 3, // index into the MERAH players
    kickoffTeam: 0,
    celebration: 0,
    celebrationScorer: null,
    lastScorerTeam: null,
    restartTimer: 0,
    charge: 0, // 0..1 while the player holds Space to charge a shot
    charging: false,
    moveTarget: null, // click-to-move target for the controlled player
    message: '',
    messageTimer: 0,
    excitement: 0, // 0..1, drives the crowd's bounce
    oohCooldown: 0,
    events: [], // human-readable log, newest last
    best: null,
    stats: { passes: 0, tackles: 0, saves: 0 },
  };
  for (const team of TEAMS) {
    for (let i = 0; i < 5; i++) world.players.push(makePlayer(team, i, rnd));
  }
  return world;
}

/** Put every player on their home spot and the ball on the centre spot. */
export function resetPositions(world, kickoffTeam) {
  world.kickoffTeam = kickoffTeam;
  for (const p of world.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.faceX = p.team === 0 ? 1 : -1;
    p.faceY = 0;
    p.stamina = PLAYER.staminaMax;
    p.sprinting = false;
    p.tackleCooldown = 0;
    p.shootCooldown = 0;
    p.passCooldown = 0;
  }
  // The kickoff taker stands beside the ball.
  const taker = world.players[kickoffTeam * 5 + 3];
  taker.x = pitchX(0.5) - (kickoffTeam === 0 ? 26 : -26);
  taker.y = pitchY(0.5) + 8;
  world.ball = makeBall();
  world.ball.owner = taker;
  world.ball.lastTouch = kickoffTeam;
  world.controlled = kickoffTeam === 0 ? 3 : 3;
  world.moveTarget = null;
  world.charge = 0;
  world.charging = false;
}

export function matchClock(world) {
  return (world.clock / MATCH_SECONDS) * MATCH_MINUTES;
}

export function clockText(world) {
  const minutes = matchClock(world);
  const whole = Math.floor(minutes);
  const seconds = Math.floor((minutes - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function startMatch(world) {
  world.score = [0, 0];
  world.shots = [0, 0];
  world.shotsOnTarget = [0, 0];
  world.possession = [0, 0];
  world.clock = 0;
  world.events = [];
  world.stats = { passes: 0, tackles: 0, saves: 0 };
  world.excitement = 0;
  resetPositions(world, 0);
  world.phase = PHASE.KICKOFF;
  world.restartTimer = RESTART_PAUSE;
  world.message = 'KICK OFF!';
  world.messageTimer = 1.2;
}

export function fullTimeText(world) {
  if (world.score[0] > world.score[1]) return 'MENANG!';
  if (world.score[0] < world.score[1]) return 'KALAH';
  return 'SERI';
}

export function starsEarned(world) {
  if (world.score[0] > world.score[1]) return 3;
  if (world.score[0] === world.score[1]) return 2;
  return 1;
}

function goalLineX(team) {
  // The goal a team ATTACKS: MERAH attacks right, BIRU attacks left.
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The player of a team nearest the ball (outfield only when told). */
function nearestToBall(world, team, outfieldOnly) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.team !== team) continue;
    if (outfieldOnly && p.role === 'gk') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Give the ball to a player as a dribble. */
function takePossession(world, player) {
  world.ball.owner = player;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.lastTouch = player.team;
  world.ball.looseTimer = 0;
}

function kickBall(world, from, vx, vy, vz, power) {
  const ball = world.ball;
  ball.owner = null;
  ball.x = from.x + from.faceX * (PLAYER.radius + BALL.radius + 2);
  ball.y = from.y + from.faceY * (PLAYER.radius + BALL.radius + 2);
  ball.vx = vx;
  ball.vy = vy;
  ball.z = 0;
  ball.vz = vz;
  ball.lastTouch = from.team;
  ball.looseTimer = 0;
  return power;
}

function shootAtGoal(world, player, power) {
  const goalX = goalLineX(player.team);
  const goalY = PITCH.y + PITCH.height / 2;
  const aimY = goalY + (world.rnd() * 2 - 1) * (GOAL.halfHeight * 0.7);
  const dx = goalX - player.x;
  const dy = aimY - player.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = SHOOT.minPower + (SHOOT.maxPower - SHOOT.minPower) * power;
  const onTarget = Math.abs(aimY - goalY) < GOAL.halfHeight - 6;
  world.shots[player.team] += 1;
  if (onTarget) world.shotsOnTarget[player.team] += 1;
  kickBall(world, player, (dx / len) * speed, (dy / len) * speed, 260 * power + 60, power);
  player.shootCooldown = SHOOT.cooldown;
  world.charge = 0;
  world.charging = false;
  return { speed, onTarget };
}

function passBall(world, player, target) {
  if (!target) return false;
  // Lead the receiver: aim where they will be, not where they stand.
  const leadX = target.x + target.vx * PASS.leadSeconds;
  const leadY = target.y + target.vy * PASS.leadSeconds;
  const lx = leadX - player.x;
  const ly = leadY - player.y;
  const llen = Math.hypot(lx, ly) || 1;
  kickBall(world, player, (lx / llen) * PASS.speed, (ly / llen) * PASS.speed, 0, 0.4);
  player.passCooldown = PASS.cooldown;
  world.stats.passes += 1;
  return true;
}

/** The best teammate to pass to in the direction the player faces. */
function bestPassTarget(world, player) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of world.players) {
    if (p.team !== player.team || p === player) continue;
    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 40 || d > 620) continue;
    const dot = (dx * player.faceX + dy * player.faceY) / (d || 1);
    // Prefer forward passes, but never pass backwards into trouble.
    const score = dot * 2 - d / 400 + (p.role === 'fwd' ? 0.4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Move a player toward a target point with acceleration and stamina. */
function movePlayer(world, p, tx, ty, sprint, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  let speed = PLAYER.speed;
  if (sprint && p.stamina > 0) {
    speed *= PLAYER.sprintMultiplier;
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    p.sprinting = true;
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    p.sprinting = false;
  }
  if (p.stamina < PLAYER.tiredBelow) speed *= 0.82;
  if (d >= 4) {
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > speed) {
      p.vx = (p.vx / v) * speed;
      p.vy = (p.vy / v) * speed;
    }
    p.speed = Math.hypot(p.vx, p.vy);
    if (p.speed > 30) {
      p.faceX = p.vx / p.speed;
      p.faceY = p.vy / p.speed;
    }
  } else {
    p.vx *= 0.8;
    p.vy *= 0.8;
    p.speed = Math.hypot(p.vx, p.vy);
  }
  // Integrate: without this the players never leave their home spots.
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

/** Keep a player inside the pitch (goalkeepers stay near their own goal). */
function clampToPitch(p, isGk, team) {
  const margin = PLAYER.radius + 2;
  if (isGk) {
    const gx = ownGoalX(team);
    const minX = team === 0 ? gx - 30 : gx - 190;
    const maxX = team === 0 ? gx + 190 : gx + 30;
    p.x = clamp(p.x, Math.min(minX, maxX), Math.max(minX, maxX));
    p.y = clamp(p.y, PITCH.y + PITCH.height / 2 - 150, PITCH.y + PITCH.height / 2 + 150);
  } else {
    p.x = clamp(p.x, PITCH.x + margin, PITCH.x + PITCH.width - margin);
    p.y = clamp(p.y, PITCH.y + margin, PITCH.y + PITCH.height - margin);
  }
}

/** Decide where an AI player wants to run this step. */
function aiTarget(world, p) {
  const ball = world.ball;
  const hasBall = ball.owner && ball.owner.team === p.team;
  const ourGoalX = ownGoalX(p.team);
  const theirGoalX = goalLineX(p.team);
  const midY = PITCH.y + PITCH.height / 2;
  const ballX = ball.x;
  const ballY = ball.y;

  if (p.role === 'gk') {
    // Guard the line, shuffle with the ball, rush out when it is close.
    const danger = dist(ballX, ballY, ourGoalX, midY);
    if (ball.owner && ball.owner.team !== p.team && danger < 210) {
      return { x: ballX * 0.55 + ourGoalX * 0.45, y: ballY, sprint: true };
    }
    const gx = ourGoalX + (p.team === 0 ? 26 : -26);
    const gy = clamp(midY + (ballY - midY) * 0.42, midY - 110, midY + 110);
    return { x: gx, y: gy, sprint: false };
  }

  if (ball.owner === p) {
    // The carrier dribbles at the opposing goal, veering away from the
    // nearest defender.
    let tx = theirGoalX;
    let ty = midY + (p.y - midY) * 0.35;
    const nearestFoe = nearestToBall(world, 1 - p.team, true);
    if (nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) < 90) {
      ty += p.y < nearestFoe.y ? -70 : 70;
    }
    return { x: tx, y: clamp(ty, PITCH.y + 30, PITCH.y + PITCH.height - 30), sprint: false };
  }

  if (hasBall) {
    // Support: spread out ahead of the carrier, one runner toward goal.
    const carrier = ball.owner;
    const forward = p.team === 0 ? 1 : -1;
    const spread = p.role === 'fwd' ? 0.62 : 0.38;
    const tx = clamp(carrier.x + forward * 190 * spread + (p.index % 2 === 0 ? -60 : 60), PITCH.x + 40, PITCH.x + PITCH.width - 40);
    const ty = clamp(p.homeY + (ballY - p.homeY) * 0.25, PITCH.y + 40, PITCH.y + PITCH.height - 40);
    return { x: tx, y: ty, sprint: false };
  }

  // Defending: the nearest outfield player presses the ball, the rest fall
  // back between the ball and their own goal.
  const chaser = nearestToBall(world, p.team, true);
  if (chaser === p) {
    return { x: ballX, y: ballY, sprint: dist(p.x, p.y, ballX, ballY) > 120 };
  }
  const back = lerp(p.homeX, ballX, 0.45);
  const backY = lerp(p.homeY, ballY, 0.45);
  return { x: back, y: backY, sprint: false };
}

/** AI shooting and passing decisions for a carrier the player does not control. */
function aiWithBall(world, p, dt) {
  const ball = world.ball;
  if (ball.owner !== p) return;
  const theirGoalX = goalLineX(p.team);
  const dGoal = dist(p.x, p.y, theirGoalX, PITCH.y + PITCH.height / 2);
  const nearestFoe = nearestToBall(world, 1 - p.team, true);
  const pressure = nearestFoe ? dist(p.x, p.y, nearestFoe.x, nearestFoe.y) : 999;
  // Shoot when close to goal or under heavy pressure inside range.
  // Both decisions are per second, so a carrier does not act every step.
  if (dGoal < 300 && (pressure < 70 || dGoal < 190)) {
    if (world.rnd() < (0.5 + (300 - dGoal) / 600) * dt * 2.5) {
      const power = clamp(1 - dGoal / 700, 0.45, 0.95);
      shootAtGoal(world, p, power);
      return;
    }
  }
  // Pass when pressed or when a teammate is clearly better placed.
  if (pressure < 55 && world.rnd() < 0.9 * dt) {
    const target = bestPassTarget(world, p);
    if (target) passBall(world, p, target);
  }
}

function goalScored(world, team) {
  world.score[team] += 1;
  world.lastScorerTeam = team;
  const scorer = world.ball.lastTouch === team
    ? world.players.find((p) => p.team === team && dist(p.x, p.y, world.ball.x, world.ball.y) < 320)
    : null;
  world.celebrationScorer = scorer || world.players[team * 5 + 3];
  world.phase = PHASE.GOAL;
  world.celebration = CELEBRATION_SECONDS;
  world.excitement = 1;
  world.events.push(`${TEAMS[team].short} mencetak gol! ${world.score[0]}-${world.score[1]}`);
  world.message = `GOL! ${world.celebrationScorer.name} — ${TEAMS[team].short}`;
  world.messageTimer = CELEBRATION_SECONDS;
}

/** The ball left the pitch through a side line: kick-in to the other team. */
function kickIn(world) {
  const ball = world.ball;
  const team = 1 - (ball.lastTouch ?? 0);
  ball.x = clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.width - 30);
  ball.y = clamp(ball.y, PITCH.y + 16, PITCH.y + PITCH.height - 16);
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  const taker = nearestToBall(world, team, false);
  if (taker) {
    taker.x = ball.x + (team === 0 ? -24 : 24);
    taker.y = ball.y;
    takePossession(world, taker);
  }
  world.message = 'LEMPARAN KE DALAM';
  world.messageTimer = 1.1;
}

function separatePlayers(world) {
  const players = world.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.faceX * BALL.dribbleGap;
    ball.y = o.y + o.faceY * BALL.dribbleGap;
    ball.z = 0;
    return;
  }
  ball.looseTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a shot rises, gravity brings it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const damp = Math.pow(BALL.friction, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

/** A loose ball near a player is trapped; a fast ball can be blocked. */
function checkPickup(world) {
  const ball = world.ball;
  if (ball.owner) return;
  for (const p of world.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    const speed = Math.hypot(ball.vx, ball.vy);
    if (d < BALL.controlRadius + (speed > 500 ? -8 : 0)) {
      // A goalkeeper parries a fast shot instead of trapping it.
      if (p.role === 'gk' && speed > 520) {
        const away = p.team === 0 ? 1 : -1;
        ball.vx = away * 420 + (world.rnd() - 0.5) * 260;
        ball.vy = (world.rnd() - 0.5) * 520;
        ball.vz = 140;
        ball.lastTouch = p.team;
        world.stats.saves += 1;
        world.events.push(`Penyelamatan ${p.name}!`);
        continue;
      }
      takePossession(world, p);
      return;
    }
  }
}

/** A defender shoulder-to-shoulder with the carrier can win the ball. */
function checkTackles(world, dt) {
  const ball = world.ball;
  if (!ball.owner) return;
  const carrier = ball.owner;
  for (const p of world.players) {
    if (p.team === carrier.team) continue;
    if (p.tackleCooldown > 0) continue;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < PLAYER.radius * 2 - 2) {
      // A tackle is likelier when the defender arrives at speed; the
      // chance is per second of shoulder-to-shoulder contact.
      const closing = Math.hypot(p.vx - carrier.vx, p.vy - carrier.vy);
      const chance = 0.55 + clamp(closing / 900, 0, 0.4);
      p.tackleCooldown = 0.8;
      if (world.rnd() < chance * dt * 1.4) {
        const dir = Math.atan2(carrier.y - p.y, carrier.x - p.x);
        ball.owner = null;
        ball.x = carrier.x + Math.cos(dir) * 24;
        ball.y = carrier.y + Math.sin(dir) * 24;
        ball.vx = Math.cos(dir) * 260;
        ball.vy = Math.sin(dir) * 260;
        ball.lastTouch = p.team;
        ball.looseTimer = 0;
        world.stats.tackles += 1;
        world.events.push(`${p.name} merebut bola!`);
        return;
      }
    }
  }
}

function checkBounds(world) {
  const ball = world.ball;
  if (ball.owner) return;
  const midY = PITCH.y + PITCH.height / 2;
  const leftX = PITCH.x;
  const rightX = PITCH.x + PITCH.width;
  // Goals: the ball crossed a goal line inside the mouth.
  if (ball.x < leftX - 4 && Math.abs(ball.y - midY) < GOAL.halfHeight) {
    goalScored(world, 1); // BIRU attacks the left goal
    return;
  }
  if (ball.x > rightX + 4 && Math.abs(ball.y - midY) < GOAL.halfHeight) {
    goalScored(world, 0); // MERAH attacks the right goal
    return;
  }
  // Back wall OUTSIDE the mouth: the ball bounces off the net frame. Inside
  // the mouth there is no wall: the ball flies on and the goal check above
  // scores it the moment it crosses the line.
  const inMouth = Math.abs(ball.y - midY) < GOAL.halfHeight;
  if (ball.x < leftX + BALL.radius && !inMouth) {
    ball.x = leftX + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.45;
  }
  if (ball.x > rightX - BALL.radius && !inMouth) {
    ball.x = rightX - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.45;
  }
  // Side lines: kick-in.
  if (ball.y < PITCH.y + BALL.radius || ball.y > PITCH.y + PITCH.height - BALL.radius) {
    kickIn(world);
    return;
  }
  // Near-goal tension: the crowd gasps when a fast ball flies at a goal.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 620 && world.oohCooldown <= 0) {
    const nearGoal = Math.min(Math.abs(ball.x - leftX), Math.abs(ball.x - rightX)) < 260;
    if (nearGoal) {
      world.oohCooldown = 2.5;
      world.excitement = Math.max(world.excitement, 0.55);
    }
  }
}

/** One fixed simulation step. `input` is the input module's state object. */
export function stepWorld(world, input, pressed) {
  if (world.phase === PHASE.TITLE || world.phase === PHASE.FULLTIME || world.phase === PHASE.PAUSED) {
    world.excitement = Math.max(0, world.excitement - STEP * 0.2);
    return;
  }

  if (world.phase === PHASE.GOAL) {
    world.celebration -= STEP;
    world.messageTimer = Math.max(0, world.messageTimer - STEP);
    world.excitement = Math.max(0.6, world.excitement - STEP * 0.15);
    if (world.celebration <= 0) {
      // The team that conceded kicks off.
      resetPositions(world, 1 - (world.lastScorerTeam ?? 0));
      world.phase = PHASE.KICKOFF;
      world.restartTimer = RESTART_PAUSE;
      world.message = 'KICK OFF!';
      world.messageTimer = 1.0;
    }
    return;
  }

  if (world.phase === PHASE.KICKOFF) {
    world.restartTimer -= STEP;
    world.messageTimer = Math.max(0, world.messageTimer - STEP);
    if (world.restartTimer <= 0) world.phase = PHASE.PLAY;
    return;
  }

  // PLAY
  world.clock += STEP;
  world.oohCooldown = Math.max(0, world.oohCooldown - STEP);
  world.messageTimer = Math.max(0, world.messageTimer - STEP);
  for (const p of world.players) {
    p.shootCooldown = Math.max(0, p.shootCooldown - STEP);
    p.passCooldown = Math.max(0, p.passCooldown - STEP);
  }
  world.excitement = Math.max(0, world.excitement - STEP * 0.12);

  // Possession clock.
  if (world.ball.owner) world.possession[world.ball.owner.team] += STEP;
  else if (world.ball.lastTouch !== null) world.possession[world.ball.lastTouch] += STEP * 0.5;

  // Full time.
  if (world.clock >= MATCH_SECONDS) {
    world.clock = MATCH_SECONDS;
    world.phase = PHASE.FULLTIME;
    world.message = '';
    world.events.push(`Full time: ${world.score[0]}-${world.score[1]}`);
    return;
  }

  // --- The controlled player (MERAH) ---
  const controlled = world.players[world.controlled];
  const hasBall = world.ball.owner === controlled;

  if (pressed.has('switch')) {
    // Cycle to the next MERAH outfield player.
    let next = world.controlled;
    for (let i = 0; i < 4; i++) {
      next = next + 1 > 4 ? 1 : next + 1;
      if (world.players[next].role !== 'gk') break;
    }
    world.controlled = next;
    world.moveTarget = null;
  }

  // Click-to-move: a fresh click sets the target; keys override it.
  if (input.clickTarget) {
    const t = input.clickTarget;
    // A click on a teammate means "pass to them" when we have the ball.
    if (hasBall) {
      let mate = null;
      let mateDist = Infinity;
      for (const p of world.players) {
        if (p.team !== 0 || p === controlled) continue;
        const d = dist(p.x, p.y, t.x, t.y);
        if (d < 34 && d < mateDist) {
          mateDist = d;
          mate = p;
        }
      }
      if (mate && controlled.passCooldown <= 0) {
        passBall(world, controlled, mate);
        world.moveTarget = null;
      } else {
        world.moveTarget = { x: t.x, y: t.y };
      }
    } else {
      world.moveTarget = { x: t.x, y: t.y };
    }
  }

  if (hasBall) {
    if (input.shootHeld && controlled.shootCooldown <= 0) {
      world.charging = true;
      world.charge = Math.min(1, world.charge + STEP / SHOOT.chargeSeconds);
    } else if (world.charging) {
      shootAtGoal(world, controlled, 0.35 + world.charge * 0.65);
    }
    if (pressed.has('pass') && controlled.passCooldown <= 0) {
      const target = bestPassTarget(world, controlled);
      if (target) passBall(world, controlled, target);
    }
  } else {
    world.charging = false;
    world.charge = 0;
  }

  // Move the controlled player: keys first, then the click target.
  let tx;
  let ty;
  let sprint = input.sprint;
  if (input.moveX !== 0 || input.moveY !== 0) {
    tx = controlled.x + input.moveX * 60;
    ty = controlled.y + input.moveY * 60;
    world.moveTarget = null;
  } else if (world.moveTarget) {
    tx = world.moveTarget.x;
    ty = world.moveTarget.y;
    sprint = false;
    if (dist(controlled.x, controlled.y, tx, ty) < 10) world.moveTarget = null;
  } else if (hasBall) {
    // Dribbling without input: hold position, face the goal.
    tx = controlled.x;
    ty = controlled.y;
  } else {
    const t = aiTarget(world, controlled);
    tx = t.x;
    ty = t.y;
    sprint = t.sprint;
  }
  movePlayer(world, controlled, tx, ty, sprint, STEP);
  clampToPitch(controlled, false, 0);

  // --- Everyone else runs the AI ---
  for (const p of world.players) {
    if (p === controlled) continue;
    p.tackleCooldown = Math.max(0, p.tackleCooldown - STEP);
    const t = aiTarget(world, p);
    movePlayer(world, p, t.x, t.y, t.sprint, STEP);
    clampToPitch(p, p.role === 'gk', p.team);
    aiWithBall(world, p, STEP);
  }
  controlled.tackleCooldown = Math.max(0, controlled.tackleCooldown - STEP);

  separatePlayers(world);
  stepBall(world, STEP);
  checkPickup(world);
  checkTackles(world, STEP);
  checkBounds(world);

  // Auto-switch control to the MERAH player nearest the ball when the ball
  // is loose or changes hands, so the player is never stranded.
  if (!world.ball.owner || world.ball.owner.team === 1) {
    const nearest = nearestToBall(world, 0, true);
    if (nearest && world.players.indexOf(nearest) !== world.controlled) {
      const d = dist(nearest.x, nearest.y, world.ball.x, world.ball.y);
      const cd = dist(controlled.x, controlled.y, world.ball.x, world.ball.y);
      if (d < cd - 60) world.controlled = world.players.indexOf(nearest);
    }
  }
}

/** The world as the renderer needs it: derived, read-only-ish values. */
export function controlledPlayer(world) {
  return world.players[world.controlled];
}
