// Deterministic screenshot states: each one freezes the game at a composed
// moment so the four submitted screenshots are real renders of the game's own
// code, taken with ?shot=<name>&seed=1.

import { GROUND_Y, TURKEY_X } from './config.js';
import { runSpeed } from './config.js';

function burstConfetti(s, n) {
  const colors = ['#ffd75e', '#e8452c', '#7fae4e', '#5aa0e8', '#ff9d5c'];
  for (let i = 0; i < n; i += 1) {
    s.particles.push({
      kind: 'confetti',
      x: 200 + ((i * 137) % 880),
      y: 60 + ((i * 89) % 260),
      vx: (Math.sin(i) * 40),
      vy: 30 + (i % 5) * 14,
      life: 2.4,
      maxLife: 2.4,
      size: 10 + (i % 3) * 4,
      color: colors[i % colors.length],
      rot: i * 0.7,
      vr: (i % 2 ? 1 : -1) * 3,
    });
  }
}

export function setupShot(s, name) {
  const w = s.world;
  if (name === 'start') {
    s.mode = 'title';
    s.time = 1.4;
    s.distanceM = 0;
    s.best = 6420;
    return;
  }
  if (name === 'play') {
    // Mid-run in the Cornfield: Tom mid-jump over a fence, corn arc above,
    // a scarecrow ahead and the HUD alive.
    s.mode = 'playing';
    s.distanceM = 520;
    s.score = 1240;
    s.corn = 12;
    s.lives = 3;
    s.danger = 0.31;
    s.runTime = 14;
    w.update(0, runSpeed(520), 520);
    s.turkey.jumpH = 62;
    s.turkey.vy = -220;
    s.turkey.onGround = false;
    s.turkey.runPhase = 2.4;
    s.turkey.y = 0;
    return;
  }
  if (name === 'oven') {
    // The Forest Edge set piece: the glowing oven ahead, the carving knife
    // swinging, the farmer closing in behind.
    s.mode = 'playing';
    s.distanceM = 1050;
    s.score = 2860;
    s.corn = 31;
    s.lives = 2;
    s.danger = 0.72;
    s.runTime = 31;
    w.update(0, runSpeed(1050), 1050);
    const scroll = w.scrollPx;
    w.entities.push({ kind: 'oven', x: scroll + TURKEY_X + 330, w: 84, h: 118 });
    w.entities.push({
      kind: 'knife', x: scroll + TURKEY_X + 560, w: 60, h: 60,
      pivotY: GROUND_Y - 268, len: 205, phase: 0.6, amp: 0.85, omega: 2.5,
    });
    w.entities.push({ kind: 'corn', x: scroll + TURKEY_X + 120, y: GROUND_Y - 120, w: 26, h: 34, taken: false, bob: 0 });
    w.entities.push({ kind: 'corn', x: scroll + TURKEY_X + 166, y: GROUND_Y - 120, w: 26, h: 34, taken: false, bob: 0 });
    s.turkey.jumpH = 0;
    s.turkey.onGround = true;
    s.turkey.runPhase = 5.1;
    return;
  }
  if (name === 'end') {
    s.mode = 'escaped';
    s.time = 2.2;
    s.distanceM = 1400;
    s.score = 17100;
    s.corn = 235;
    s.lives = 3;
    s.danger = 0.2;
    s.endStats = { score: 17100, distanceM: 1400, corn: 235, timeSec: 131 };
    s.best = 15800;
    w.update(0, runSpeed(1400), 1400);
    burstConfetti(s, 90);
    return;
  }
  // Unknown shot name: fall back to the title.
  s.mode = 'title';
}
