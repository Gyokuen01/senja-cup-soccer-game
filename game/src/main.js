// Senja Cup — boot and the frame loop. It wires world, input and renderer
// together and owns the phase keys (Enter to kick off, P to pause, R to
// play again). ?shot=start|play|goal|end freezes a staged moment for a
// screenshot; ?selftest=1 simulates matches in-page and reports the result.
import { createWorld, startMatch, restartMatch, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, render } from './render.js';
import { applyShot, runSelfTest } from './shots.js';
import { unlockAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const world = createWorld(20261207);
const input = createInput(canvas);
const renderer = createRenderer(canvas, world);

// The self-test needs the step function without importing the loop.
window.__senja = { world, input };

const shot = params.get('shot');
if (shot) applyShot(world, shot);

let last = performance.now();
let t = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  t += dt;
  if (world.phase === 'title' && (input.consumeKey('Enter') || input.consumeKey('Space') || input.consumeClick())) {
    unlockAudio();
    startMatch(world);
  }
  if (input.consumeKey('KeyP') && (world.phase === 'play' || world.phase === 'paused')) {
    world.phase = world.phase === 'play' ? 'paused' : 'play';
  }
  if (world.phase === 'fulltime' && input.consumeKey('KeyR')) {
    unlockAudio();
    restartMatch(world);
  }
  stepWorld(world, input, dt);
  render(renderer, world, t);
  requestAnimationFrame(frame);
}

if (params.get('selftest')) {
  const result = runSelfTest();
  const el = document.getElementById('selftest');
  if (el) el.textContent = JSON.stringify(result, null, 2);
  document.title = result.ok ? 'SELFTEST PASS' : 'SELFTEST FAIL';
}

requestAnimationFrame(frame);
