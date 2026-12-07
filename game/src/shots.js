// Senja Cup — staged states for the screenshots, and a headless self-test.
// A screenshot is a real render of the game's own code: ?shot= picks a
// deterministic moment (kick-off, open play, a goal, full time) and freezes
// the match there, so the same URL always renders the same frame. ?selftest=1
// instead simulates whole matches in-page and reports what happened.
import { PITCH } from './config.js';
import { createWorld, kickoff, stepWorld } from './world.js';

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

function find(world, team, role) {
  return world.players.find((p) => p.team === team && p.role === role);
}

function setScore(world, home, away) {
  world.score.home = home;
  world.score.away = away;
}

export function applyShot(world, name) {
  world.frozen = true;
  kickoff(world, 'home', true);
  setScore(world, 0, 0);
  world.clock = 120;
  world.phase = 'title';
  world.banner = null;
  world.crowdExcite = 0;
  world.particles = [];

  if (name === 'start') {
    world.banner = { text: 'KICK-OFF', sub: 'Merah Senja vs Biru Pesisir', until: 999 };
    return;
  }
  if (name === 'play') {
    setScore(world, 1, 0);
    world.clock = 72;
    world.phase = 'play';
    world.ball.owner = null;
    world.ball.receiver = null;
    world.ball.x = 920;
    world.ball.y = 336;
    world.ball.z = 26;
    world.ball.vx = 340;
    world.ball.vy = -30;
    world.ball.vz = 0;
    const fajar = find(world, 'home', 'FW');
    fajar.x = 862;
    fajar.y = 344;
    fajar.face = 0;
    world.controlled = fajar;
    find(world, 'home', 'MF').x = 760;
    find(world, 'home', 'MF').y = 420;
    find(world, 'home', 'GK').x = PITCH.x + 30;
    find(world, 'home', 'GK').y = CY;
    const gilang = find(world, 'away', 'GK');
    gilang.x = PITCH.x + PITCH.width - 40;
    gilang.y = 352;
    find(world, 'away', 'DF').x = 1010;
    find(world, 'away', 'DF').y = 300;
    find(world, 'away', 'MF').x = 880;
    find(world, 'away', 'MF').y = 300;
    find(world, 'away', 'FW').x = 700;
    find(world, 'away', 'FW').y = 330;
    return;
  }
  if (name === 'goal') {
    setScore(world, 2, 1);
    world.clock = 47;
    world.phase = 'goal';
    world.phaseTime = 0.8;
    world.crowdExcite = 1;
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.width + 10;
    world.ball.y = CY;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    const fajar = find(world, 'home', 'FW');
    fajar.x = 1080;
    fajar.y = 320;
    world.controlled = fajar;
    find(world, 'away', 'GK').x = PITCH.x + PITCH.width - 40;
    find(world, 'away', 'GK').y = 300;
    world.banner = { text: 'GOOOL!', sub: 'Merah Senja mencetak gol — 2 : 1', until: 999 };
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      world.particles.push({
        x: PITCH.x + PITCH.width - 10,
        y: CY,
        vx: Math.cos(a) * (120 + (i % 5) * 60),
        vy: Math.sin(a) * (120 + (i % 5) * 60) - 100,
        life: 2.2,
        t: 0.4 + (i % 7) * 0.1,
        color: ['#f2c14e', '#d92626', '#2456d8', '#ffffff', '#3fae5a'][i % 5],
        size: 3 + (i % 4),
      });
    }
    return;
  }
  if (name === 'end') {
    setScore(world, 2, 1);
    world.clock = 0;
    world.phase = 'fulltime';
    world.over = true;
    // No banner: the full-time panel carries the result on its own.
    return;
  }
}

// A scripted input stub: the same interface input.js offers, driven by a plan.
function scriptedInput(plan) {
  let step = 0;
  const pressed = new Set();
  return {
    keys: pressed,
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    isDown() {
      return false;
    },
    moveVector() {
      const move = plan.move ? plan.move(step) : { x: 0, y: 0 };
      return move;
    },
    consumeClick() {
      return null;
    },
    consumeKey(code) {
      if (plan.key && plan.key(code, step)) {
        step += 1;
        return true;
      }
      return false;
    },
    tick() {
      step += 1;
    },
  };
}

export function runSelfTest() {
  const out = { checks: {}, stats: {} };
  const fail = (name, why) => {
    out.checks[name] = `FAIL: ${why}`;
  };
  const pass = (name) => {
    out.checks[name] = 'PASS';
  };
  try {
    // 1. A whole AI-vs-AI match ends on the clock.
    const idle = scriptedInput({});
    const w1 = createWorld(99);
    w1.phase = 'play';
    let steps = 0;
    while (w1.phase !== 'fulltime' && steps < 60 * 200) {
      stepWorld(w1, idle, 1 / 60);
      idle.tick();
      steps += 1;
    }
    out.stats.fullMatch = {
      steps,
      clock: w1.clock,
      phase: w1.phase,
      score: { ...w1.score },
      shots: w1.stats.shots,
      passes: w1.stats.passes,
      tackles: w1.stats.tackles,
      kickoffs: w1.stats.kickoffs,
    };
    if (w1.phase === 'fulltime' && w1.clock === 0) pass('matchEndsOnClock');
    else fail('matchEndsOnClock', `phase=${w1.phase} clock=${w1.clock}`);
    if (w1.stats.shots > 0) pass('aiShoots');
    else fail('aiShoots', 'no shots in a full match');
    if (w1.stats.passes > 0) pass('aiPasses');
    else fail('aiPasses', 'no passes in a full match');
    if (w1.stats.kickoffs >= 1) pass('kickoffHappens');
    else fail('kickoffHappens', 'no kickoff recorded');

    // 2. A hard shot into the goal mouth scores (aimed at the corner, past the keeper).
    const w2 = createWorld(7);
    w2.phase = 'play';
    w2.ball.owner = null;
    w2.ball.x = PITCH.x + PITCH.width - 180;
    w2.ball.y = CY + 46;
    w2.ball.vx = 520;
    w2.ball.vy = 0;
    let scored = false;
    for (let i = 0; i < 120; i++) {
      stepWorld(w2, idle, 1 / 60);
      if (w2.phase === 'goal') {
        scored = true;
        break;
      }
    }
    if (scored && w2.score.home === 1) pass('shotScoresGoal');
    else fail('shotScoresGoal', `phase=${w2.phase} score=${w2.score.home}-${w2.score.away}`);

    // 3. Keyboard movement moves the controlled player.
    const mover = scriptedInput({ move: () => ({ x: 1, y: 0 }) });
    const w3 = createWorld(5);
    w3.phase = 'play';
    const before = w3.controlled.x;
    for (let i = 0; i < 60; i++) {
      stepWorld(w3, mover, 1 / 60);
      mover.tick();
    }
    if (w3.controlled.x > before + 25) pass('keyboardMovesPlayer');
    else fail('keyboardMovesPlayer', `x ${before} -> ${w3.controlled.x}`);

    // 4. Space shoots, X passes, from the controlled player's feet.
    const shooter = scriptedInput({
      key: (code, step) => (code === 'Space' && step === 0) || (code === 'KeyX' && step === 1),
    });
    const w4 = createWorld(11);
    w4.phase = 'play';
    const carrier = w4.controlled;
    w4.ball.owner = carrier;
    stepWorld(w4, shooter, 1 / 60);
    const shotSpeed = Math.hypot(w4.ball.vx, w4.ball.vy);
    if (shotSpeed > 300 && !w4.ball.owner) pass('spaceShoots');
    else fail('spaceShoots', `ball speed=${shotSpeed.toFixed(0)} owner=${!!w4.ball.owner}`);
    w4.ball.owner = carrier;
    w4.ball.x = carrier.x;
    w4.ball.y = carrier.y;
    stepWorld(w4, shooter, 1 / 60);
    if (!w4.ball.owner && w4.ball.receiver) pass('xPasses');
    else fail('xPasses', `owner=${!!w4.ball.owner} receiver=${!!w4.ball.receiver}`);
  } catch (err) {
    out.error = String(err && err.message ? err.message : err);
  }
  out.ok = Object.values(out.checks).every((v) => v === 'PASS');
  return out;
}
