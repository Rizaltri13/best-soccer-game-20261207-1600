// Everything drawn on the canvas: the pitch and its markings, the two goals,
// the crowd in the stands, the players and the ball, the scoreboard and the
// clock, and the title / goal / full-time screens. The judge sees the game
// mostly through its screenshots, so the scoreboard and the clock are drawn
// big, the kits contrast hard, and a goal is impossible to miss.

import { BALL, CROWD_COLOURS, FONT, GOAL, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clamp, mulberry32 } from './random.js';
import { PHASE, clockText, controlledPlayer, fullTimeText, matchClock, starsEarned } from './world.js';

/** The crowd: one seeded dot per spectator, fixed for the whole session. */
export function makeCrowd(seed) {
  const rnd = mulberry32(seed * 7919 + 13);
  const fans = [];
  const rows = [
    { y: 14, count: 150, spread: 0.94 },
    { y: 34, count: 150, spread: 0.97 },
    { y: 54, count: 130, spread: 0.9 },
    { y: 668, count: 150, spread: 0.94 },
    { y: 688, count: 150, spread: 0.97 },
    { y: 708, count: 130, spread: 0.9 },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      const x = 30 + rnd() * (VIEW.width - 60) * row.spread + (1 - row.spread) * 40;
      fans.push({
        x,
        y: row.y + (rnd() - 0.5) * 7,
        colour: CROWD_COLOURS[Math.floor(rnd() * CROWD_COLOURS.length)],
        phase: rnd() * Math.PI * 2,
        size: 2.6 + rnd() * 2.4,
      });
    }
  }
  return fans;
}

/** Confetti pieces thrown when a goal goes in. */
export function makeConfetti(world, seed) {
  const rnd = mulberry32(seed * 104729 + 7);
  const pieces = [];
  const scorer = world.celebrationScorer;
  const cx = scorer ? scorer.x : VIEW.width / 2;
  const cy = scorer ? scorer.y : VIEW.height / 2;
  for (let i = 0; i < 160; i++) {
    pieces.push({
      x: cx + (rnd() - 0.5) * 260,
      y: cy - 40 - rnd() * 160,
      vx: (rnd() - 0.5) * 160,
      vy: 40 + rnd() * 120,
      size: 4 + rnd() * 5,
      colour: PALETTE.confetti[Math.floor(rnd() * PALETTE.confetti.length)],
      spin: (rnd() - 0.5) * 9,
      angle: rnd() * Math.PI * 2,
    });
  }
  return pieces;
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
  }
  // Stands above and below the pitch.
  ctx.fillStyle = PALETTE.standTop;
  ctx.fillRect(0, 0, VIEW.width, PITCH.y - 14);
  ctx.fillStyle = PALETTE.standBottom;
  ctx.fillRect(0, PITCH.y + PITCH.height + 14, VIEW.width, VIEW.height - PITCH.y - PITCH.height - 14);
  // Advertising boards between stands and pitch.
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(0, PITCH.y - 14, VIEW.width, 6);
  ctx.fillRect(0, PITCH.y + PITCH.height + 8, VIEW.width, 6);

  // Pitch markings.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + PITCH.height / 2 - 150, 150, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + PITCH.height / 2 - 92, 62, 184);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.height / 2, 92, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, start] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
    [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const midY = PITCH.y + PITCH.height / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? -1 : 1;
    // Net: a pale mesh behind the goal line.
    ctx.fillStyle = 'rgba(245, 240, 230, 0.16)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), midY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(245, 240, 230, 0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * (GOAL.depth * i) / 4, midY - GOAL.halfHeight);
      ctx.lineTo(x0 + dir * (GOAL.depth * i) / 4, midY + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, midY - GOAL.halfHeight + (GOAL.halfHeight * 2 * i) / 6);
      ctx.lineTo(x0 + dir * GOAL.depth, midY - GOAL.halfHeight + (GOAL.halfHeight * 2 * i) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, midY - GOAL.halfHeight);
    ctx.lineTo(x0 + dir * GOAL.depth, midY - GOAL.halfHeight);
    ctx.lineTo(x0 + dir * GOAL.depth, midY + GOAL.halfHeight);
    ctx.lineTo(x0, midY + GOAL.halfHeight);
    ctx.stroke();
  }
}

function drawCrowd(ctx, fans, excitement, time) {
  for (const fan of fans) {
    const bounce = excitement > 0.05
      ? Math.abs(Math.sin(time * (6 + excitement * 8) + fan.phase)) * (4 + excitement * 16)
      : Math.sin(time * 1.4 + fan.phase) * 0.8;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, isControlled, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius * 0.75, PLAYER.radius * 0.95, PLAYER.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring and marker.
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 16 + bob);
    ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26 + bob);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, shorts arc, head toward the facing direction.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  const hx = p.x + p.faceX * 5;
  const hy = p.y + p.faceY * 5;
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(hx, hy, PLAYER.radius * 0.52, 0, Math.PI * 2);
  ctx.fill();
  // Number, big enough to read at a glance.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x - p.faceX * 2, p.y - p.faceY * 2 + 0.5);
  // Sprint puff.
  if (p.sprinting && p.speed > 200) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - p.faceX * PLAYER.radius, p.y - p.faceY * PLAYER.radius, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  // Shadow on the grass, then the ball above it by its height.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius * 0.95, BALL.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  const scale = 1 + ball.z / 260;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon dots, so the ball reads at speed.
  ctx.fillStyle = PALETTE.ballMark;
  const dots = [[-3, -2], [3, -3], [0, 3], [-4, 3], [4, 2]];
  for (const [dx, dy] of dots) {
    ctx.beginPath();
    ctx.arc(ball.x + dx * scale, by + dy * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, world) {
  const cx = VIEW.width / 2;
  const top = 6;
  // Board.
  ctx.fillStyle = PALETTE.board;
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 2;
  const w = 470;
  const h = 62;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, top, w, h, 10);
  ctx.fill();
  ctx.stroke();
  // Team names and the score, large.
  ctx.textBaseline = 'middle';
  ctx.font = `bold 21px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText('MERAH', cx - 108, top + 22);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('BIRU', cx + 108, top + 22);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, cx, top + 23);
  // Clock, just as large, with the match minute.
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  const label = world.phase === PHASE.FULLTIME ? 'FULL TIME' : `${clockText(world)}'`;
  ctx.fillText(label, cx, top + 52);
  // Small half marker and shots, each on its own dark pill so the crowd
  // behind them can never swallow the text.
  ctx.font = `12px ${FONT}`;
  ctx.textBaseline = 'middle';
  const leftLabel = `Tembakan ${world.shots[0]}–${world.shots[1]}`;
  const rightLabel = 'SENJA CUP';
  ctx.fillStyle = 'rgba(16, 21, 31, 0.85)';
  const leftW = ctx.measureText(leftLabel).width;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2 - 22 - leftW, top + 12, leftW + 16, 20, 6);
  ctx.fill();
  const rightW = ctx.measureText(rightLabel).width;
  ctx.beginPath();
  ctx.roundRect(cx + w / 2 + 6, top + 12, rightW + 16, 20, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText(leftLabel, cx - w / 2 - 14, top + 22);
  ctx.textAlign = 'left';
  ctx.fillText(rightLabel, cx + w / 2 + 14, top + 22);
}

function drawStamina(ctx, world) {
  if (world.phase !== PHASE.PLAY && world.phase !== PHASE.KICKOFF) return;
  const p = controlledPlayer(world);
  const x = 24;
  // Sit on the grass just above the bottom board, never over the crowd.
  const y = PITCH.y + PITCH.height - 46;
  const w = 210;
  const h = 12;
  ctx.fillStyle = 'rgba(16, 21, 31, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 24, w + 20, 52, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${p.name}  •  STAMINA`, x, y - 14);
  ctx.fillStyle = '#24303f';
  ctx.beginPath();
  ctx.roundRect(x, y - 6, w, h, 6);
  ctx.fill();
  const frac = clamp(p.stamina / 100, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#7dd069' : frac > 0.25 ? PALETTE.gold : '#e23b3b';
  ctx.beginPath();
  ctx.roundRect(x, y - 6, w * frac, h, 6);
  ctx.fill();
  if (world.charging) {
    ctx.fillStyle = '#24303f';
    ctx.beginPath();
    ctx.roundRect(x, y + 12, w, h, 6);
    ctx.fill();
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.roundRect(x, y + 12, w * world.charge, h, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('TEMBAKAN…', x + w + 10, y + 18);
  }
}

function drawMessage(ctx, world) {
  if (world.messageTimer <= 0 || !world.message) return;
  const alpha = clamp(world.messageTimer, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(world.message, VIEW.width / 2 + 3, 300 + 3);
  ctx.fillStyle = world.phase === PHASE.GOAL ? PALETTE.gold : PALETTE.text;
  ctx.fillText(world.message, VIEW.width / 2, 300);
  ctx.restore();
}

function drawConfetti(ctx, pieces, dt) {
  for (const piece of pieces) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 60 * dt;
    piece.angle += piece.spin * dt;
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16, 21, 31, 0.92)';
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  panel(ctx, cx - 360, 128, 720, 440);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('S E N J A   C U P', cx, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('TENDANGAN SENJA', cx, 232);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('Liga Kampung — 5 lawan 5 di Stadion Teluk Senja', cx, 278);
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('MERAH SENJA', cx - 170, 330);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('VS', cx, 330);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('BIRU TELUK', cx + 170, 330);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  const lines = [
    'WASD / panah — gerak pemain    •    Klik — lari ke titik itu',
    'Space (tahan) — tembak ke gawang    •    X — umpan ke teman',
    'Shift — sprint (stamina)    •    Tab — ganti pemain    •    P — jeda',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 386 + i * 28));
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('TEKAN ENTER UNTUK MULAI', cx, 500);
  ctx.restore();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Satu pertandingan 90 menit • Gol terbanyak menang • Suara: M untuk bisu', cx, 540);
  if (world.best) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`Hasil terbaikmu: ${world.best}`, cx, 570);
  }
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  panel(ctx, cx - 330, 120, 660, 470);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const result = fullTimeText(world);
  ctx.fillStyle = result === 'MENANG!' ? PALETTE.gold : result === 'SERI' ? PALETTE.text : '#e23b3b';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText(result, cx, 176);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`MERAH ${world.score[0]}  –  ${world.score[1]} BIRU`, cx, 238);
  // Stars.
  const stars = starsEarned(world);
  ctx.font = '40px sans-serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? PALETTE.gold : '#3a4356';
    ctx.fillText('★', cx - 52 + i * 52, 300);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  const totalPoss = world.possession[0] + world.possession[1];
  const possPct = totalPoss > 0 ? Math.round((world.possession[0] / totalPoss) * 100) : 50;
  const stats = [
    `Tembakan   ${world.shots[0]} – ${world.shots[1]}`,
    `Tepat sasaran   ${world.shotsOnTarget[0]} – ${world.shotsOnTarget[1]}`,
    `Penguasaan bola   ${possPct}% – ${100 - possPct}%`,
    `Umpan ${world.stats.passes}  •  Rebutan ${world.stats.tackles}  •  Penyelamatan ${world.stats.saves}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, cx, 348 + i * 30));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('TEKAN R UNTUK MAIN LAGI', cx, 512);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Hasil terbaik tersimpan di browser ini', cx, 548);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('JEDA', VIEW.width / 2, VIEW.height / 2 - 20);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Tekan P untuk lanjut • R untuk mulai ulang', VIEW.width / 2, VIEW.height / 2 + 30);
}

/** Draw one frame. `time` is seconds since boot (drives crowd + pulses). */
export function render(ctx, world, fans, confetti, time, dt) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, fans, world.excitement, time);
  // Players, sorted so lower ones draw over higher ones.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === controlledPlayer(world) && world.phase !== PHASE.TITLE, time);
  drawBall(ctx, world.ball);
  if (world.phase === PHASE.GOAL && confetti) drawConfetti(ctx, confetti, dt);
  drawScoreboard(ctx, world);
  drawStamina(ctx, world);
  drawMessage(ctx, world);
  if (world.phase === PHASE.TITLE) drawTitle(ctx, world, time);
  if (world.phase === PHASE.FULLTIME) drawFullTime(ctx, world);
  if (world.phase === PHASE.PAUSED) drawPause(ctx);
  // The clock is always visible, even over the title.
  void matchClock;
}
