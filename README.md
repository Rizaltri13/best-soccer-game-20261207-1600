# Tendangan Senja — Liga Kampung

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Rizaltri13/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Rizaltri13/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 5-a-side soccer game built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600): **MERAH SENJA vs BIRU TELUK** at Stadion Teluk Senja — one 90-minute match, keyboard and mouse, offline, no build step.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080).

- **WASD / arrow keys** — move your player (gold ring). **Click** the grass to run there.
- **Space (hold)** — charge a shot, release to shoot at the goal. Harder shots rise.
- **X** — pass to the teammate ahead of you. **Click a teammate** to pass straight to them.
- **Shift** — sprint (drains stamina, shown bottom-left). **Tab** — switch player.
- **P** — pause. **M** — mute. **R** — restart after full time.

Win the match by outscoring BIRU TELUK before the clock reaches 90:00. Goals freeze play for a celebration — the crowd jumps, confetti falls, and the scorer's name goes up on the board. Defenders press and tackle, the goalkeeper parries fast shots, and your teammates spread out to support a move.

## What's inside

- `game/src/world.js` — the match: physics, dribbling, passing, shooting, tackles, goalkeeper saves, kick-ins, the clock, goals and full time.
- `game/src/render.js` — the pitch and its markings, the goals, the crowd, the players, the ball, the scoreboard and the title / goal / full-time screens.
- `game/src/config.js` — every tuning number, colour and squad name in one place.
- `game/src/input.js` — keyboard and mouse state.
- `game/src/audio.js` — synthesised WebAudio: whistle, kick, crowd cheer, UI click.
- `game/src/shots.js` — the staged states for the four screenshots.
- `game/src/random.js` — a seeded random source, so staged screenshots repeat.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.

## Screenshots

1. `1-cover.jpg` — title over the lined-up pitch.
2. `2-action.jpg` — mid-match: MERAH pressing high at 67:12, 2–1.
3. `3-goal.jpg` — GOL! Gilang makes it 3–1 at 78:24.
4. `4-fulltime.jpg` — full time: MERAH wins 3–1, three stars.

All four are real renders of this game's own code (`?shot=cover|action|goal|end`).

## License

MIT — see [LICENSE](LICENSE).
