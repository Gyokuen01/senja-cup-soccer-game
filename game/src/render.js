// Senja Cup — everything the eye sees: the pitch, the goals, the crowd, the
// players, the ball, and the DOM scoreboard above the canvas. It never
// changes the match; it only draws what world.js decided.
import { VIEW, PITCH, GOAL, PLAYER_RADIUS, BALL_RADIUS, CROWD_COLORS } from './config.js';
import { mulberry32, pick } from './random.js';

function makeCrowd(seed) {
  const random = mulberry32(seed);
  const dots = [];
  const rowsTop = 3;
  const rowsBottom = 3;
  for (let row = 0; row < rowsTop; row++) {
    for (let x = 12; x < VIEW.width - 8; x += 11) {
      dots.push({
        x: x + random() * 6,
        y: 10 + row * 15 + random() * 4,
        color: pick(random, CROWD_COLORS),
        phase: random() * Math.PI * 2,
        amp: 3 + random() * 5,
      });
    }
  }
  for (let row = 0; row < rowsBottom; row++) {
    for (let x = 12; x < VIEW.width - 8; x += 11) {
      dots.push({
        x: x + random() * 6,
        y: PITCH.y + PITCH.height + 10 + row * 15 + random() * 4,
        color: pick(random, CROWD_COLORS),
        phase: random() * Math.PI * 2,
        amp: 3 + random() * 5,
      });
    }
  }
  return dots;
}

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  return { ctx, crowd: makeCrowd(77) };
}

function drawCrowd(renderer, world, t) {
  const { ctx, crowd } = renderer;
  ctx.fillStyle = '#17233d';
  ctx.fillRect(0, 0, VIEW.width, PITCH.y);
  ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, VIEW.height - (PITCH.y + PITCH.height));
  ctx.fillStyle = '#0f1830';
  ctx.fillRect(0, PITCH.y - 6, VIEW.width, 6);
  ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, 6);
  const excite = world.crowdExcite;
  for (const dot of crowd) {
    const jump = excite * dot.amp * Math.abs(Math.sin(t * 9 + dot.phase));
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRIBUN UTARA', 14, 22);
  ctx.textAlign = 'right';
  ctx.fillText('TRIBUN SELATAN', VIEW.width - 14, VIEW.height - 8);
  ctx.textAlign = 'center';
}

function drawPitch(ctx) {
  const stripeW = 95;
  for (let i = 0; i < Math.ceil(PITCH.width / stripeW); i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.y);
  ctx.lineTo(cx, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width - 150;
    ctx.strokeRect(x0, cy - 130, 150, 260);
    const gx0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width - 64;
    ctx.strokeRect(gx0, cy - 76, 64, 152);
    const px = side === 0 ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
    ctx.beginPath();
    ctx.arc(px, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, cy, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  const corners = [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2, 0],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [cx2, cy2, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(cx2, cy2, 14, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.height / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x0, cy - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, cy - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = cy - GOAL.mouthHalf + (i * GOAL.mouthHalf * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL.depth, y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const x = x0 + (i * GOAL.depth) / 3;
      ctx.beginPath();
      ctx.moveTo(x, cy - GOAL.mouthHalf);
      ctx.lineTo(x, cy + GOAL.mouthHalf);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, world) {
  const controlled = world.controlled;
  for (const p of world.players) {
    const team = p.team === 'home'
      ? { shirt: '#d92626', shorts: '#ffffff' }
      : { shirt: '#2456d8', shorts: '#0f2a6e' };
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p === controlled) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    if (p.role === 'GK') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(p.x - PLAYER_RADIUS, p.y - 3, PLAYER_RADIUS * 2, 6);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.index + 1), p.x, p.y + 0.5);
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - PLAYER_RADIUS - 3, 5, 0, Math.PI * 2);
    ctx.fill();
    if (p === controlled) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(p.name.toUpperCase(), p.x, p.y - PLAYER_RADIUS - 16);
      const bw = 44;
      const bx = p.x - bw / 2;
      const by = p.y + PLAYER_RADIUS + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = p.stamina > 25 ? '#7ee787' : '#ff7b72';
      ctx.fillRect(bx, by, bw * (p.stamina / 100), 5);
    }
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_RADIUS + ball.z * 0.02, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  const by = ball.y - ball.z * 0.85;
  const r = BALL_RADIUS + ball.z * 0.05;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - r * 0.55, by - r * 0.4, 1.4, 0, Math.PI * 2);
  ctx.arc(ball.x + r * 0.55, by + r * 0.35, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function clockText(world) {
  const s = Math.max(0, Math.ceil(world.clock));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function updateScoreboard(world) {
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el && el.textContent !== text) el.textContent = text;
  };
  set('sb-home-score', String(world.score.home));
  set('sb-away-score', String(world.score.away));
  set('clock', clockText(world));
  set('phase-label', world.phase === 'title'
    ? 'KICK-OFF'
    : world.phase === 'play'
      ? 'BABAK BERJALAN'
      : world.phase === 'goal'
        ? 'GOOOL!'
        : world.phase === 'paused'
          ? 'JEDA'
          : 'SELESAI');
  const banner = document.getElementById('banner');
  const bannerText = document.getElementById('banner-text');
  const bannerSub = document.getElementById('banner-sub');
  if (banner && bannerText && bannerSub) {
    if (world.banner) {
      banner.classList.add('show');
      bannerText.textContent = world.banner.text;
      bannerSub.textContent = world.banner.sub;
    } else {
      banner.classList.remove('show');
    }
  }
  const panel = document.getElementById('panel');
  if (panel) {
    if (world.phase === 'fulltime') {
      panel.classList.add('show');
      const result = world.score.home > world.score.away
        ? 'Merah Senja menang!'
        : world.score.home < world.score.away
          ? 'Biru Pesisir menang!'
          : 'Hasil imbang!';
      set('panel-score', `${world.score.home} — ${world.score.away}`);
      set('panel-result', result);
    } else {
      panel.classList.remove('show');
    }
  }
  const hint = document.getElementById('title-hint');
  if (hint) hint.style.display = world.phase === 'title' ? 'block' : 'none';
}

export function render(renderer, world, t) {
  const { ctx } = renderer;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(renderer, world, t);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawParticles(ctx, world);
  updateScoreboard(world);
}
