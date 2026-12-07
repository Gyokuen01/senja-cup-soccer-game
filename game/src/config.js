// Senja Cup — tuning and team definitions. One clear job: every number the
// game balances on, in one place, so a tweak never hunts through the code.
export const VIEW = { width: 1280, height: 660 };

export const PITCH = { x: 70, y: 56, width: 1140, height: 548 };
export const GOAL = { mouthHalf: 52, depth: 24, post: 5 };
export const MATCH_SECONDS = 120;
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;

export const PLAYER_SPEED = 168;
export const SPRINT_SPEED = 252;
export const GK_SPEED = 170;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34;
export const STAMINA_REGEN = 18;

export const BALL_FRICTION = 0.55;
export const BALL_MAX_SPEED = 640;
export const PASS_SPEED = 430;
export const SHOT_SPEED = 580;
export const DRIBBLE_OFFSET = 19;
export const TACKLE_RANGE = 30;
export const TACKLE_HOLD = 0.38;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Merah Senja',
    short: 'MERAH',
    shirt: '#d92626',
    shorts: '#ffffff',
    socks: '#d92626',
    skin: ['#f2c89b', '#e8b07d', '#c98d5a'],
    attack: 1,
    players: [
      { name: 'Budi', role: 'GK', x: 0.03, y: 0.5 },
      { name: 'Agus', role: 'DF', x: 0.2, y: 0.28 },
      { name: 'Dedi', role: 'DF', x: 0.2, y: 0.72 },
      { name: 'Eko', role: 'MF', x: 0.42, y: 0.5 },
      { name: 'Fajar', role: 'FW', x: 0.62, y: 0.46 },
    ],
  },
  away: {
    id: 'away',
    name: 'Biru Pesisir',
    short: 'BIRU',
    shirt: '#2456d8',
    shorts: '#0f2a6e',
    socks: '#2456d8',
    skin: ['#f2c89b', '#e8b07d', '#c98d5a'],
    attack: -1,
    players: [
      { name: 'Gilang', role: 'GK', x: 0.03, y: 0.5 },
      { name: 'Hendra', role: 'DF', x: 0.2, y: 0.28 },
      { name: 'Irfan', role: 'DF', x: 0.2, y: 0.72 },
      { name: 'Joko', role: 'MF', x: 0.42, y: 0.5 },
      { name: 'Krisna', role: 'FW', x: 0.62, y: 0.46 },
    ],
  },
};

export const CROWD_COLORS = [
  '#e8e4d8', '#f2c14e', '#d92626', '#2456d8', '#3fae5a',
  '#e2703a', '#7a4fd0', '#e58bb1', '#8a5a2b', '#cfd6dd',
];
