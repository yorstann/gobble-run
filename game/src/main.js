// Gobble Run — the game loop, physics, scoring and state machine.
// One file owns the loop; world.js owns the level, render.js owns the pixels.

import {
  VIEW_W, VIEW_H, GROUND_Y, TURKEY_X, PX_PER_M, GRAVITY, JUMP_V,
  DOUBLE_JUMP_V, MAX_FALL, MAX_LIVES, SCORE, DANGER, ESCAPE_M, runSpeed,
} from './config.js';
import { makeWorld } from './world.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawScene } from './render.js';
import { setupShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const SEED = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : (Date.now() % 100000) + 1;
const SHOT = params.get('shot');
const TEST = params.get('test') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput();
const audio = makeAudio();

let best = 0;
try {
  best = Number(window.localStorage.getItem('gobble-run-best') || 0) || 0;
} catch {
  best = 0;
}

function freshTurkey() {
  return {
    jumpH: 0, vy: 0, onGround: true, sliding: false, slideT: 0,
    invulnT: 0, runPhase: 0, squash: 0, doubleUsed: false,
  };
}

const s = {
  mode: 'title',
  time: 0,
  runTime: 0,
  distanceM: 0,
  score: 0,
  corn: 0,
  feathers: 0,
  lives: MAX_LIVES,
  danger: DANGER.start,
  turkey: freshTurkey(),
  world: makeWorld(SEED),
  particles: [],
  popups: [],
  shake: 0,
  best,
  muted: false,
  caughtReason: 'lives',
  endStats: null,
  seed: SEED,
};
window.__game = s;

function turkeyRect() {
  const t = s.turkey;
  const h = t.sliding ? 34 : 64;
  return { x: TURKEY_X - 26, y: GROUND_Y - t.jumpH - h, w: 56, h };
}

function addPopup(x, y, text, color) {
  s.popups.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function featherBurst(x, y, n, colors) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 220;
    s.particles.push({
      kind: 'feather', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.9 + Math.random() * 0.5, maxLife: 1.4,
      size: 6, color: colors[i % colors.length],
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
    });
  }
}

function dustPuff() {
  s.particles.push({
    kind: 'dust', x: TURKEY_X - 20 + Math.random() * 10, y: GROUND_Y - 2,
    vx: -60 - Math.random() * 60, vy: -20 - Math.random() * 40,
    life: 0.5, maxLife: 0.5, size: 5 + Math.random() * 4,
    color: 'rgba(214,178,128,0.7)', rot: 0, vr: 0,
  });
}

function startRun() {
  s.mode = 'playing';
  s.runTime = 0;
  s.distanceM = 0;
  s.score = 0;
  s.corn = 0;
  s.feathers = 0;
  s.lives = MAX_LIVES;
  s.danger = DANGER.start;
  s.turkey = freshTurkey();
  s.world = makeWorld((Date.now() % 100000) + 1);
  s.particles = [];
  s.popups = [];
  s.endStats = null;
  audio.unlock();
  audio.gobble();
  audio.startWind();
}

function endRun(mode, reason) {
  s.mode = mode;
  s.caughtReason = reason;
  s.endStats = {
    score: Math.floor(s.score),
    distanceM: s.distanceM,
    corn: s.corn,
    timeSec: Math.floor(s.runTime),
  };
  if (s.endStats.score > s.best) {
    s.best = s.endStats.score;
    try {
      window.localStorage.setItem('gobble-run-best', String(s.best));
    } catch {
      // Private mode: the best score just does not persist.
    }
  }
  if (mode === 'escaped') {
    audio.escaped();
    for (let i = 0; i < 110; i += 1) {
      s.particles.push({
        kind: 'confetti',
        x: 100 + Math.random() * 1080, y: -20 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 90,
        life: 2.5, maxLife: 2.5, size: 8 + Math.random() * 8,
        color: ['#ffd75e', '#e8452c', '#7fae4e', '#5aa0e8', '#ff9d5c'][i % 5],
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 6,
      });
    }
  } else {
    audio.caught();
  }
}

function hurt(kind) {
  if (s.turkey.invulnT > 0) return;
  s.lives -= 1;
  s.danger = Math.min(1, s.danger + DANGER.hit);
  s.turkey.invulnT = 1.3;
  s.shake = 15;
  audio.hit();
  featherBurst(TURKEY_X, GROUND_Y - s.turkey.jumpH - 40, 16, ['#9c6b33', '#7a4a22', '#c98a3d', '#fff']);
  addPopup(TURKEY_X + 40, GROUND_Y - 130, 'OUCH!', '#ff7a5c');
  if (s.lives <= 0) {
    endRun('caught', 'lives');
  } else if (s.danger >= 1) {
    endRun('caught', 'farmer');
  }
}

function updatePlaying(dt) {
  const speed = runSpeed(s.distanceM);
  s.runTime += dt;
  s.distanceM += (speed * dt) / PX_PER_M;
  s.score += (speed * dt) / PX_PER_M;
  s.turkey.runPhase += dt * (speed / 38);
  s.danger = Math.max(0.1, s.danger - DANGER.decayPerSec * dt);

  // Jump: variable height while held, one double jump per airtime.
  const t = s.turkey;
  if (input.jumpPressed() || s.forceJump) {
    const forced = s.forceJump;
    s.forceJump = false;
    if (t.onGround) {
      t.vy = JUMP_V;
      t.onGround = false;
      t.sliding = false;
      t.cuttable = !forced;
      audio.jump();
      dustPuff();
    } else if (!t.doubleUsed) {
      t.doubleUsed = true;
      t.vy = DOUBLE_JUMP_V;
      t.cuttable = !forced;
      audio.doubleJump();
      featherBurst(TURKEY_X, GROUND_Y - t.jumpH - 10, 8, ['#ffd75e', '#fff']);
    }
  }
  if (t.cuttable && !input.jumpHeld() && t.vy < -320) t.vy = -320;
  t.sliding = (input.slideHeld() || s.time < (s.forceSlideUntil || 0)) && t.onGround;
  if (t.sliding) t.slideT += dt;
  else t.slideT = 0;

  if (!t.onGround) {
    t.vy = Math.min(MAX_FALL, t.vy + GRAVITY * dt);
    // vy is negative going up: jumpH rises while vy < 0, falls once vy > 0.
    t.jumpH = Math.max(0, t.jumpH - t.vy * dt);
    if (t.jumpH <= 0) {
      t.jumpH = 0;
      t.onGround = true;
      t.vy = 0;
      t.doubleUsed = false;
      t.squash = 1;
      dustPuff();
      dustPuff();
    }
  }
  t.squash = Math.max(0, t.squash - dt * 5);
  if (t.invulnT > 0) t.invulnT -= dt;

  // Dust while running.
  if (t.onGround && Math.random() < dt * 14) dustPuff();

  s.world.update(dt, speed, s.distanceM);
  const hit = s.world.collide(turkeyRect());
  for (const p of hit.pickups) {
    if (p.kind === 'corn') {
      s.corn += 1;
      s.score += SCORE.corn;
      s.danger = Math.max(0.1, s.danger - DANGER.cornRelief);
      addPopup(p.x - s.world.scrollPx, p.y - 30, `+${SCORE.corn}`, '#ffd75e');
      audio.corn();
    } else if (p.kind === 'feather') {
      s.feathers += 1;
      s.score += SCORE.feather;
      t.doubleUsed = false;
      addPopup(p.x - s.world.scrollPx, p.y - 30, `+${SCORE.feather}`, '#ffd75e');
      featherBurst(p.x - s.world.scrollPx, p.y, 10, ['#ffd75e', '#fff']);
      audio.feather();
    } else if (p.kind === 'pie') {
      s.lives = Math.min(MAX_LIVES, s.lives + 1);
      addPopup(p.x - s.world.scrollPx, p.y - 30, '+1 LIFE', '#ff9d9d');
      audio.pie();
    }
  }
  if (hit.obstacle) hurt(hit.obstacle.kind);
  if (s.mode !== 'playing') return;

  // The freedom gate: cross it and Thanksgiving is cancelled (for Tom).
  if (s.distanceM >= ESCAPE_M) {
    s.score += SCORE.escape + s.lives * SCORE.lifeBonus;
    endRun('escaped', 'gate');
  }
}

function updateParticles(dt) {
  for (let i = s.particles.length - 1; i >= 0; i -= 1) {
    const p = s.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      s.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.kind === 'feather') {
      p.vy += 500 * dt;
      p.vx *= 1 - dt * 1.4;
    } else if (p.kind === 'confetti') {
      p.vy = Math.min(p.vy + 30 * dt, 130);
      p.x += Math.sin(s.time * 6 + i) * 22 * dt;
    } else if (p.kind === 'dust') {
      p.vy -= 30 * dt;
    }
  }
  for (let i = s.popups.length - 1; i >= 0; i -= 1) {
    const p = s.popups[i];
    p.life -= dt;
    p.y -= 44 * dt;
    if (p.life <= 0) s.popups.splice(i, 1);
  }
  s.shake = Math.max(0, s.shake - dt * 42);
}

// A deliberately simple auto-player for headless playtests: jump the
// jumpables, slide the branches, time the knife by its height. The jump lead
// scales with speed, because a faster turkey covers more ground per jump.
function autoPlay() {
  const t = s.turkey;
  const lead = runSpeed(s.distanceM) * 0.42;
  // Pickups are not obstacles: a corn cob in front of a fence must not hide
  // the fence from the scan, or the turkey never jumps in time.
  const ahead = s.world.entities.filter((e) => {
    const sx = e.x - s.world.scrollPx;
    return !e.taken && sx > TURKEY_X - 20 && sx < TURKEY_X + lead + 60
      && e.kind !== 'corn' && e.kind !== 'feather' && e.kind !== 'pie';
  });
  if (!ahead.length) return;
  ahead.sort((a, b) => a.x - b.x);
  const e = ahead[0];
  const sx = e.x - s.world.scrollPx;
  const gap = sx - TURKEY_X;
  if (e.kind === 'branch') {
    // Keep refreshing the slide while the branch is near: a slide that
    // expires before the turkey has passed under the limb is a free hit.
    if (gap < 260 && t.onGround) s.forceSlideUntil = s.time + 0.5;
    return;
  }
  if (e.kind === 'knife') {
    const b = s.world.knifeBlade(e);
    // Run under a high blade; jump a low one near the top of the arc.
    if (gap < lead * 0.8 && b.y > GROUND_Y - 150 && t.onGround) s.forceJump = true;
    return;
  }
  if (e.kind === 'corn' || e.kind === 'feather' || e.kind === 'pie') return;
  if (gap < lead && t.onGround) s.forceJump = true;
  // Safety net: only once the turkey is already falling and still too low
  // to clear a tall obstacle — never while it is still rising, or the
  // "rescue" double jump replaces a strong first jump with a weaker one
  // and spends the double jump for nothing.
  else if (gap < 220 && !t.onGround && !t.doubleUsed && t.vy > 0 && t.jumpH < (e.h || 0) + 40) s.forceJump = true;
}

function frame(now) {
  const dt = Math.min(0.033, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  s.time += dt;

  if (TEST && s.mode === 'playing') autoPlay(dt);
  if (input.anyKey('KeyM')) {
    s.muted = audio.toggleMute();
  }
  if (input.anyKey('KeyP') && (s.mode === 'playing' || s.mode === 'paused')) {
    s.mode = s.mode === 'playing' ? 'paused' : 'playing';
  }

  if (s.mode === 'title') {
    if (input.jumpPressed() || input.actionPressed()) startRun();
  } else if (s.mode === 'playing') {
    updatePlaying(dt);
  } else if (s.mode === 'caught' || s.mode === 'escaped') {
    if (input.anyKey('KeyR') || input.jumpPressed()) startRun();
  }

  updateParticles(dt);
  resize();
  drawScene(ctx, s);
  input.endFrame();

  if (TEST) {
    s.testTime = (s.testTime || 0) + dt;
    if ((s.mode === 'caught' || s.mode === 'escaped' || s.testTime > 160) && !s.testDone) {
      finishTest();
    }
  }
  if (!SHOT) requestAnimationFrame(frame);
}
frame.last = 0;

function finishTest() {
  s.testDone = true;
  const result = {
    mode: s.mode,
    score: Math.floor(s.score),
    distanceM: Math.floor(s.distanceM),
    corn: s.corn,
    lives: s.lives,
    timeSec: Math.floor(s.runTime),
    seed: s.seed,
  };
  const el = document.getElementById('test-results');
  if (el) el.textContent = JSON.stringify(result);
  document.title = 'test-done';
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  const ox = (window.innerWidth - VIEW_W * scale) / 2;
  const oy = (window.innerHeight - VIEW_H * scale) / 2;
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
  canvas.style.left = `${ox}px`;
  canvas.style.top = `${oy}px`;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

window.addEventListener('resize', resize);
resize();

if (SHOT) {
  setupShot(s, SHOT);
  resize();
  drawScene(ctx, s);
  window.__shotReady = true;
  document.title = 'shot-ready';
} else if (TEST) {
  // Headless playtest: skip the title, then step the simulation as fast as
  // possible in fixed 1/60 s steps without rendering — a full 1400 m escape
  // takes seconds this way instead of minutes of real-time animation.
  // With &slow=1, run in real time through requestAnimationFrame instead,
  // so a debugger can watch the state as it changes.
  startRun();
  if (params.get('slow') === '1') {
    requestAnimationFrame(frame);
  } else {
    const stepTest = () => {
    for (let i = 0; i < 600; i += 1) {
      const dt = 1 / 60;
      s.time += dt;
      if (s.mode === 'playing') {
        autoPlay();
        updatePlaying(dt);
      }
      updateParticles(dt);
      input.endFrame();
      if (s.mode === 'caught' || s.mode === 'escaped' || s.runTime > 160) break;
    }
    if (s.mode === 'caught' || s.mode === 'escaped' || s.runTime > 160) {
      resize();
      drawScene(ctx, s);
      finishTest();
    } else {
      setTimeout(stepTest, 0);
    }
  };
  stepTest();
  }
} else {
  requestAnimationFrame(frame);
}
