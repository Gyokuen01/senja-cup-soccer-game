// Senja Cup — the match itself: state, ball physics, player AI, goals and
// the clock. Rendering lives in render.js, input in input.js; this file only
// decides what happens on the pitch.
import {
  PITCH, GOAL, MATCH_SECONDS, PLAYER_RADIUS, BALL_RADIUS, PLAYER_SPEED,
  SPRINT_SPEED, GK_SPEED, STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN,
  BALL_FRICTION, BALL_MAX_SPEED, PASS_SPEED, SHOT_SPEED, DRIBBLE_OFFSET,
  TACKLE_RANGE, TACKLE_HOLD, TEAMS,
} from './config.js';
import { mulberry32, range } from './random.js';
import { soundKick, soundPass, soundWhistle, soundGoal } from './audio.js';

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

function formationSpot(team, def) {
  const fx = team.attack === 1 ? def.x : 1 - def.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + def.y * PITCH.height,
  };
}

function makePlayer(team, def, index) {
  const spot = formationSpot(team, def);
  return {
    team: team.id,
    name: def.name,
    role: def.role,
    x: spot.x,
    y: spot.y,
    hx: spot.x,
    hy: spot.y,
    vx: 0,
    vy: 0,
    face: team.attack === 1 ? 0 : Math.PI,
    stamina: STAMINA_MAX,
    tackleClock: 0,
    gkHold: 0,
    dive: 0,
    index,
  };
}

export function createWorld(seed) {
  const random = mulberry32(seed || 20261207);
  const players = [];
  for (const team of [TEAMS.home, TEAMS.away]) {
    team.players.forEach((def, i) => players.push(makePlayer(team, def, i)));
  }
  const world = {
    random,
    phase: 'title',
    phaseTime: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null },
    controlled: null,
    crowdExcite: 0,
    particles: [],
    banner: null,
    stats: { goals: 0, shots: 0, passes: 0, tackles: 0, kickoffs: 0 },
    frozen: false,
    over: false,
  };
  kickoff(world, 'home', true);
  world.phase = 'title';
  world.controlled = players.find((p) => p.team === 'home' && p.role === 'FW');
  return world;
}

export function teamOf(player) {
  return player.team === 'home' ? TEAMS.home : TEAMS.away;
}

export function goalX(team) {
  // The goal the team attacks.
  return team.attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
}

export function goalY() {
  return CY;
}

function setBanner(world, text, sub, seconds) {
  world.banner = { text, sub: sub || '', until: seconds };
}

export function kickoff(world, teamId, silent) {
  for (const p of world.players) {
    const team = teamOf(p);
    const def = team.players[p.index];
    const spot = formationSpot(team, def);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = STAMINA_MAX;
    p.tackleClock = 0;
    p.gkHold = 0;
    p.dive = 0;
    p.face = team.attack === 1 ? 0 : Math.PI;
  }
  const kicker = world.players.find((p) => p.team === teamId && p.role === 'FW');
  kicker.x = CX - (teamId === 'home' ? 26 : -26);
  kicker.y = CY;
  world.ball.x = CX;
  world.ball.y = CY;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = kicker;
  world.ball.receiver = null;
  world.phase = 'play';
  world.phaseTime = 0;
  world.stats.kickoffs += 1;
  if (teamId === 'home') world.controlled = kicker;
  else switchControl(world);
  if (!silent) setBanner(world, 'KICK-OFF', teamId === 'home' ? 'Merah Senja memulai' : 'Biru Pesisir memulai', 1.4);
}

export function switchControl(world) {
  const mates = world.players.filter((p) => p.team === 'home' && p.role !== 'GK');
  if (world.ball.owner && world.ball.owner.team === 'home') {
    world.controlled = world.ball.owner;
    return;
  }
  let best = mates[0];
  let bestD = Infinity;
  for (const p of mates) {
    const d = (p.x - world.ball.x) ** 2 + (p.y - world.ball.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  world.controlled = best;
}

export function startMatch(world) {
  if (world.phase !== 'title') return;
  world.phase = 'play';
  world.phaseTime = 0;
  soundWhistle(false);
  setBanner(world, 'KICK-OFF', 'Merah Senja vs Biru Pesisir', 1.4);
}

export function restartMatch(world) {
  const fresh = createWorld(20261207);
  fresh.frozen = world.frozen;
  Object.assign(world, fresh);
  world.phase = 'title';
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.face = Math.atan2(dy, dx);
}

function clampToPitch(p) {
  const m = PLAYER_RADIUS;
  p.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.width - m, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.height - m, p.y));
}

function shootBall(world, p) {
  const team = teamOf(p);
  const gx = goalX(team);
  const gy = goalY() + (p.y < CY ? 26 : -26);
  const dx = gx - p.x;
  const dy = gy - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const spread = (world.random() - 0.5) * 0.1;
  const angle = Math.atan2(dy, dx) + spread;
  // The ball leaves the foot at once, so the shooter cannot trap it again.
  world.ball.x = p.x + Math.cos(angle) * 26;
  world.ball.y = p.y + Math.sin(angle) * 26;
  world.ball.vx = Math.cos(angle) * SHOT_SPEED;
  world.ball.vy = Math.sin(angle) * SHOT_SPEED;
  world.ball.vz = 170;
  world.ball.owner = null;
  world.ball.receiver = null;
  world.stats.shots += 1;
  soundKick();
}

function passBall(world, p, tx, ty) {
  const mates = world.players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK');
  let receiver = null;
  if (tx !== undefined && ty !== undefined) {
    let bestScore = -Infinity;
    for (const q of mates) {
      const ax = q.x - p.x;
      const ay = q.y - p.y;
      const bx = tx - p.x;
      const by = ty - p.y;
      const ad = Math.hypot(ax, ay) || 1;
      const bd = Math.hypot(bx, by) || 1;
      const align = (ax * bx + ay * by) / (ad * bd);
      const score = align * 2 - ad / 500;
      if (score > bestScore) {
        bestScore = score;
        receiver = q;
      }
    }
  }
  if (!receiver) {
    let bestD = Infinity;
    for (const q of mates) {
      const d = dist(q.x, q.y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        receiver = q;
      }
    }
  }
  if (!receiver) return;
  const lead = 0.35;
  const tx2 = receiver.x + receiver.vx * lead;
  const ty2 = receiver.y + receiver.vy * lead;
  const dx = tx2 - p.x;
  const dy = ty2 - p.y;
  const d = Math.hypot(dx, dy) || 1;
  // The ball leaves the foot at once, so the passer cannot trap it again.
  world.ball.x = p.x + (dx / d) * 26;
  world.ball.y = p.y + (dy / d) * 26;
  world.ball.vx = (dx / d) * PASS_SPEED;
  world.ball.vy = (dy / d) * PASS_SPEED;
  world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.receiver = receiver;
  world.stats.passes += 1;
  soundPass();
}

function aiCarrier(world, p, dt) {
  const team = teamOf(p);
  const gx = goalX(team);
  const gy = goalY();
  const dGoal = dist(p.x, p.y, gx, gy);
  const nearestFoe = nearestOpponent(world, p);
  const pressured = nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) < 42;
  if (dGoal < 270 && world.random() < dt * 2.2) {
    shootBall(world, p);
    return;
  }
  if (pressured && world.random() < dt * 3) {
    passBall(world, p);
    return;
  }
  const wobble = Math.sin(world.phaseTime * 2 + p.index * 2.4) * 40;
  moveToward(p, gx, gy + wobble, PLAYER_SPEED * 0.92, dt);
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

function aiSupport(world, p, dt) {
  const ball = world.ball;
  const team = teamOf(p);
  const hasBall = ball.owner && ball.owner.team === p.team;
  const foeHasBall = ball.owner && ball.owner.team !== p.team;
  if (p.role === 'GK') {
    const gx = team.attack === 1 ? PITCH.x + 30 : PITCH.x + PITCH.width - 30;
    const ty = CY + (ball.y - CY) * 0.42;
    moveToward(p, gx, ty, GK_SPEED, dt);
    p.x = team.attack === 1
      ? Math.min(p.x, PITCH.x + 64)
      : Math.max(p.x, PITCH.x + PITCH.width - 64);
    return;
  }
  if (ball.receiver === p) {
    const landX = ball.x + ball.vx * 0.25;
    const landY = ball.y + ball.vy * 0.25;
    moveToward(p, landX, landY, PLAYER_SPEED, dt);
    return;
  }
  if (!ball.owner) {
    const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK');
    const closest = mates.reduce((a, b) =>
      (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
    if (closest === p) {
      moveToward(p, ball.x, ball.y, PLAYER_SPEED, dt);
      return;
    }
  }
  if (foeHasBall) {
    const carrier = ball.owner;
    const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK');
    const closest = mates.reduce((a, b) =>
      (dist(a.x, a.y, carrier.x, carrier.y) < dist(b.x, b.y, carrier.x, carrier.y) ? a : b));
    if (closest === p) {
      moveToward(p, carrier.x, carrier.y, PLAYER_SPEED * 1.04, dt);
      return;
    }
    const gx = team.attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const mx = p.hx * 0.6 + ball.x * 0.4;
    const my = p.hy * 0.6 + ball.y * 0.4;
    const goalSideX = gx + (mx - gx) * 0.35;
    moveToward(p, goalSideX, my, PLAYER_SPEED * 0.9, dt);
    return;
  }
  if (hasBall) {
    const sx = p.hx + (ball.x - CX) * 0.35;
    const sy = p.hy + (ball.y - CY) * 0.35;
    moveToward(p, sx, sy, PLAYER_SPEED * 0.85, dt);
    return;
  }
  moveToward(p, p.hx, p.hy, PLAYER_SPEED * 0.8, dt);
}

function separatePlayers(world) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0 && d < min) {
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
    ball.x = o.x + Math.cos(o.face) * DRIBBLE_OFFSET;
    ball.y = o.y + Math.sin(o.face) * DRIBBLE_OFFSET;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  ball.vx *= Math.exp(-BALL_FRICTION * dt);
  ball.vy *= Math.exp(-BALL_FRICTION * dt);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 950 * dt;
    ball.z += ball.vz * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz *= -0.38;
      if (Math.abs(ball.vz) < 30) ball.vz = 0;
    }
  }
  const top = PITCH.y + BALL_RADIUS;
  const bottom = PITCH.y + PITCH.height - BALL_RADIUS;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  const inMouth = ball.y > CY - GOAL.mouthHalf && ball.y < CY + GOAL.mouthHalf;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  if (ball.x < left) {
    if (inMouth && ball.z < 26) return onGoal(world, 'away');
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.5;
  }
  if (ball.x > right) {
    if (inMouth && ball.z < 26) return onGoal(world, 'home');
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.5;
  }
}

function onGoal(world, teamId) {
  world.score[teamId] += 1;
  world.stats.goals += 1;
  world.phase = 'goal';
  world.phaseTime = 0;
  world.crowdExcite = 1;
  world.ball.owner = null;
  world.ball.receiver = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  const team = teamId === 'home' ? TEAMS.home : TEAMS.away;
  const gx = teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  spawnConfetti(world, gx, CY);
  setBanner(world, 'GOOOL!', `${team.name} mencetak gol — ${world.score.home} : ${world.score.away}`, 2.6);
  soundGoal();
  world.nextKickoff = teamId === 'home' ? 'away' : 'home';
}

function spawnConfetti(world, x, y) {
  for (let i = 0; i < 90; i++) {
    const a = world.random() * Math.PI * 2;
    const sp = 120 + world.random() * 320;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: 1.6 + world.random() * 0.8,
      t: 0,
      color: ['#f2c14e', '#d92626', '#2456d8', '#ffffff', '#3fae5a'][i % 5],
      size: 3 + world.random() * 4,
    });
  }
}

function stepParticles(world, dt) {
  for (const pt of world.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
  }
  world.particles = world.particles.filter((pt) => pt.t < pt.life);
  if (world.banner) {
    world.banner.until -= dt;
    if (world.banner.until <= 0) world.banner = null;
  }
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.35);
}

function tryPickup(world) {
  const ball = world.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of world.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    const reach = p.role === 'GK' ? 24 : 17;
    if (d < reach && ball.z < 16 && (speed < 520 || p.role === 'GK')) {
      if (p.role === 'GK' && speed > 240) {
        p.gkHold = 0.9;
      }
      ball.owner = p;
      ball.receiver = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      if (p.team === 'home') world.controlled = p;
      return;
    }
  }
}

function tryTackle(world, dt) {
  const ball = world.ball;
  if (!ball.owner) return;
  const carrier = ball.owner;
  for (const p of world.players) {
    if (p.team === carrier.team) continue;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < TACKLE_RANGE) {
      p.tackleClock += dt;
      if (p.tackleClock >= TACKLE_HOLD) {
        p.tackleClock = 0;
        ball.owner = null;
        const a = Math.atan2(ball.y - p.y, ball.x - p.x) + range(world.random, -0.5, 0.5);
        ball.vx = Math.cos(a) * 200;
        ball.vy = Math.sin(a) * 200;
        world.stats.tackles += 1;
        soundKick();
        return;
      }
    } else {
      p.tackleClock = 0;
    }
  }
}

function stepPlayers(world, input, dt) {
  const controlled = world.controlled;
  for (const p of world.players) {
    if (p.role === 'GK' && p.gkHold > 0) {
      p.gkHold -= dt;
      if (p.gkHold <= 0) {
        const team = teamOf(p);
        const up = team.attack === 1 ? 1 : -1;
        world.ball.owner = null;
        world.ball.vx = up * 380;
        world.ball.vy = (world.random() - 0.5) * 160;
        world.ball.vz = 60;
        world.ball.x = p.x + up * 24;
        world.ball.y = p.y;
      }
      continue;
    }
    if (p === controlled && world.phase === 'play') {
      const v = input.moveVector();
      const sprinting = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && (v.x !== 0 || v.y !== 0) && p.stamina > 0;
      const speed = sprinting ? SPRINT_SPEED : PLAYER_SPEED;
      p.x += v.x * speed * dt;
      p.y += v.y * speed * dt;
      if (v.x !== 0 || v.y !== 0) p.face = Math.atan2(v.y, v.x);
      if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
      else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
      p.vx = v.x * speed;
      p.vy = v.y * speed;
    } else if (world.ball.owner === p) {
      aiCarrier(world, p, dt);
    } else {
      aiSupport(world, p, dt);
    }
    clampToPitch(p);
  }
  separatePlayers(world);
}

function handleInput(world, input) {
  if (world.phase !== 'play') return;
  const controlled = world.controlled;
  if (!controlled) return;
  if (input.consumeKey('Tab')) switchControl(world);
  const click = input.consumeClick();
  if (input.consumeKey('Space') && world.ball.owner === controlled) {
    shootBall(world, controlled);
  } else if (input.consumeKey('KeyX') && world.ball.owner === controlled) {
    passBall(world, controlled);
  } else if (click && world.ball.owner === controlled) {
    passBall(world, controlled, click.x, click.y);
  }
}

export function stepWorld(world, input, dt) {
  stepParticles(world, dt);
  if (world.frozen) return;
  if (world.phase === 'goal') {
    world.phaseTime += dt;
    if (world.phaseTime >= 2.6) {
      kickoff(world, world.nextKickoff || 'away');
    }
    return;
  }
  if (world.phase !== 'play') return;
  world.phaseTime += dt;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = 'fulltime';
    world.phaseTime = 0;
    world.over = true;
    world.banner = null;
    soundWhistle(true);
    // No banner here: the full-time panel carries the result on its own.
    return;
  }
  handleInput(world, input);
  stepPlayers(world, input, dt);
  stepBall(world, dt);
  if (world.phase !== 'play') return; // A goal just landed: let the celebration own the ball.
  tryPickup(world);
  tryTackle(world, dt);
}
