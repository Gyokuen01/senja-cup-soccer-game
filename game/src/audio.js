// Senja Cup — all sounds are synthesised with WebAudio: no audio files, no
// network, nothing to ship. Each effect is one small function.
let ctx = null;

function audioContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const ac = audioContext();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audioContext();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Headless or muted: silence is fine, the game never depends on sound.
  }
}

function noiseBurst(dur, gain, filterFreq) {
  const ac = audioContext();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  } catch {
    // Silence is fine.
  }
}

export function soundKick() {
  tone(150, 0.09, 'sine', 0.35, 55);
  noiseBurst(0.05, 0.12, 900);
}

export function soundPass() {
  tone(320, 0.07, 'triangle', 0.18, 210);
}

export function soundWhistle(long) {
  tone(2350, 0.16, 'square', 0.12);
  setTimeout(() => tone(2350, long ? 0.7 : 0.16, 'square', 0.12), 190);
  if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.1), 1000);
}

export function soundGoal() {
  noiseBurst(1.4, 0.3, 1400);
  tone(523, 0.35, 'triangle', 0.16);
  setTimeout(() => tone(659, 0.35, 'triangle', 0.16), 160);
  setTimeout(() => tone(784, 0.6, 'triangle', 0.18), 320);
}

export function soundClick() {
  tone(880, 0.05, 'triangle', 0.1);
}
