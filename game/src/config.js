// Every tuning number, colour and name in one place for Tendangan Senja.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The pitch rectangle, in logical pixels. Stands sit above and below it. */
export const PITCH = { x: 88, y: 78, width: 1104, height: 564 };
export const GOAL = { halfHeight: 72, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Real seconds of play in one match; the clock shows it as 90 match minutes. */
export const MATCH_SECONDS = 180;
export const MATCH_MINUTES = 90;

export const BALL = {
  radius: 8,
  friction: 0.35, // velocity retained after one second of rolling on the grass
  maxSpeed: 980,
  dribbleGap: 20,
  controlRadius: 22,
};

export const PLAYER = {
  radius: 14,
  speed: 235,
  sprintMultiplier: 1.5,
  accel: 2600,
  staminaMax: 100,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  tiredBelow: 25, // under this, speed falls off
};

export const SHOOT = {
  minPower: 380,
  maxPower: 880,
  chargeSeconds: 0.9,
  cooldown: 0.45,
};

export const PASS = {
  speed: 620,
  leadSeconds: 0.35,
  cooldown: 0.35,
};

/** How long the goal celebration freezes play, in seconds. */
export const CELEBRATION_SECONDS = 3.6;

/** Seconds a goal kick / kick-in pause lasts before the whistle resumes play. */
export const RESTART_PAUSE = 0.9;

/** Seeded squads. MERAH attacks the right-hand goal, BIRU the left. */
export const TEAMS = [
  {
    id: 0,
    name: 'MERAH SENJA',
    short: 'MERAH',
    shirt: '#e23b3b',
    shirtDark: '#a81f1f',
    shorts: '#f5f0e6',
    skin: '#c98d5f',
    names: ['Agus', 'Raka', 'Dimas', 'Fajar', 'Gilang'],
    home: [
      { x: 0.06, y: 0.5 }, // goalkeeper
      { x: 0.24, y: 0.26 }, // defender
      { x: 0.24, y: 0.74 }, // defender
      { x: 0.42, y: 0.3 }, // forward
      { x: 0.42, y: 0.7 }, // forward
    ],
  },
  {
    id: 1,
    name: 'BIRU TELUK',
    short: 'BIRU',
    shirt: '#2f6fe0',
    shirtDark: '#1d4a9e',
    shorts: '#101820',
    skin: '#8a5a34',
    names: ['Tono', 'Eko', 'Budi', 'Joko', 'Andi'],
    home: [
      { x: 0.94, y: 0.5 },
      { x: 0.76, y: 0.26 },
      { x: 0.76, y: 0.74 },
      { x: 0.58, y: 0.3 },
      { x: 0.58, y: 0.7 },
    ],
  },
];

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: '#f4f8f0',
  standTop: '#232a38',
  standBottom: '#1d2431',
  board: '#10151f',
  boardEdge: '#f2c94c',
  text: '#f7f5ee',
  muted: '#c9d2c2',
  gold: '#f2c94c',
  ball: '#ffffff',
  ballMark: '#20242c',
  shadow: 'rgba(0, 0, 0, 0.28)',
  banner: '#10151f',
  confetti: ['#f2c94c', '#e23b3b', '#2f6fe0', '#ffffff', '#ff8a3d'],
};

export const CROWD_COLOURS = [
  '#f2c94c', '#e23b3b', '#2f6fe0', '#ffffff', '#ff8a3d',
  '#7dd069', '#e58ac9', '#39c2d7', '#f5f0e6', '#8a6fd6',
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'tendangan-senja.best';
