// Every pixel of Gobble Run is drawn in code: no image or font files, so the
// game plays offline from its own files. The renderer only draws — it never
// changes game state.

import { VIEW_W, VIEW_H, GROUND_Y, TURKEY_X, zoneAt } from './config.js';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexLerp(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1);
  const b = p(c2);
  const m = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800, font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- sky & land

function drawBackground(ctx, s) {
  const zone = zoneAt(s.distanceM);
  const next = zoneAt(Math.min(s.distanceM + 60, 1400));
  const blend = zone === next ? 0 : 0.5;
  const top = hexLerp(zone.sky[0], next.sky[0], blend);
  const mid = hexLerp(zone.sky[1], next.sky[1], blend);
  const bot = hexLerp(zone.sky[2], next.sky[2], blend);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Low golden-hour sun, sinking as the escape goes on.
  const sunY = 150 + Math.min(140, s.distanceM * 0.08);
  const sunX = 980;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, zone.sun);
  glow.addColorStop(0.35, 'rgba(255,220,140,0.55)');
  glow.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = zone.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();

  // Clouds drift slowly on their own layer.
  const scroll = s.world.scrollPx;
  ctx.fillStyle = 'rgba(255,244,220,0.85)';
  for (let k = -1; k < 8; k += 1) {
    const idx = Math.floor((scroll * 0.12 + s.time * 6) / 320) + k;
    const cx = idx * 320 + hash(idx) * 130 - (scroll * 0.12 + s.time * 6) % 320;
    const cy = 60 + hash(idx + 50) * 130;
    const w = 90 + hash(idx + 9) * 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 20 + hash(idx + 3) * 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy + 8, w * 0.6, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills, two depths.
  drawHills(ctx, scroll * 0.25, 470, '#8a5a7e', 90, 7);
  drawHills(ctx, scroll * 0.45, 520, '#6e4a68', 70, 11);

  // A fence line and the odd tree in the mid-ground.
  ctx.strokeStyle = '#5d3f2a';
  ctx.lineWidth = 5;
  for (let k = -1; k < 12; k += 1) {
    const idx = Math.floor(scroll * 0.6 / 170) + k;
    const x = idx * 170 + hash(idx) * 40 - (scroll * 0.6) % 170;
    if (hash(idx + 21) < 0.45) {
      // Tree: trunk and a round autumn crown.
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(x - 5, 470, 10, 70);
      ctx.fillStyle = hash(idx) < 0.5 ? '#c96a2e' : '#d98a2b';
      ctx.beginPath();
      ctx.arc(x, 450, 34 + hash(idx + 4) * 16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Fence post with a rail.
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(x - 4, 500, 8, 60);
      ctx.fillRect(x - 4, 516, 178, 6);
      ctx.fillRect(x - 4, 540, 178, 6);
    }
  }

  // The dirt path.
  ctx.fillStyle = '#b98a52';
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#a1763f';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6);
  ctx.fillStyle = '#7fae4e';
  ctx.fillRect(0, GROUND_Y - 8, VIEW_W, 10);
  // Grass tufts and pebbles scrolling with the world.
  for (let k = -1; k < 18; k += 1) {
    const idx = Math.floor(scroll / 84) + k;
    const x = idx * 84 + hash(idx) * 50 - scroll % 84;
    const y = GROUND_Y + 14 + hash(idx + 77) * 84;
    if (hash(idx + 31) < 0.6) {
      ctx.strokeStyle = '#5d8a35';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y - 10);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 7, y - 9);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(90,60,30,0.5)';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHills(ctx, off, baseY, color, amp, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = -40; x <= VIEW_W + 40; x += 40) {
    const idx = Math.floor((x + off) / 260);
    const y = baseY - hash(idx + seed) * amp - Math.sin((x + off) * 0.004) * 22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W + 40, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

// ------------------------------------------------------------------- turkey

function drawTurkey(ctx, s, atX = TURKEY_X, atFeetY = null) {
  const t = s.turkey;
  const feetY = atFeetY === null ? GROUND_Y - t.jumpH : atFeetY;
  const x = atX;
  ctx.save();
  ctx.translate(x, feetY);
  const sq = t.squash;
  ctx.scale(1 + sq * 0.22, 1 - sq * 0.28);
  if (t.invulnT > 0 && Math.floor(s.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;

  const slide = t.sliding;
  const run = t.runPhase;
  const legSwing = t.onGround && !slide ? Math.sin(run) * 12 : 0;

  // Legs.
  ctx.strokeStyle = '#e8912d';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(-6 + legSwing, 0);
  ctx.moveTo(8, -8);
  ctx.lineTo(8 - legSwing, 0);
  ctx.stroke();
  // Feet.
  ctx.fillStyle = '#e8912d';
  ctx.beginPath();
  ctx.ellipse(-6 + legSwing, 0, 8, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(8 - legSwing, 0, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (slide) {
    // Low stretched slide pose, head forward.
    ctx.fillStyle = '#9c6b33';
    ctx.beginPath();
    ctx.ellipse(4, -18, 38, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98a4a';
    ctx.beginPath();
    ctx.ellipse(10, -14, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d98a4a';
    ctx.beginPath();
    ctx.arc(42, -24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f08c1e';
    ctx.beginPath();
    ctx.moveTo(52, -27);
    ctx.lineTo(64, -22);
    ctx.lineTo(52, -18);
    ctx.closePath();
    ctx.fill();
  } else {
    // Tail fan: five feathers fanning behind.
    for (let i = -2; i <= 2; i += 1) {
      const a = -Math.PI / 2 + i * 0.42 + Math.sin(run * 0.5) * 0.03;
      const fx = -26 + Math.cos(a) * 34;
      const fy = -38 + Math.sin(a) * 34;
      ctx.save();
      ctx.translate(-24, -36);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#7a4a22' : '#8a5a2b';
      ctx.beginPath();
      ctx.ellipse(0, -20, 9, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c98a3d';
      ctx.beginPath();
      ctx.ellipse(0, -38, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      void fx;
      void fy;
    }
    // Body.
    ctx.fillStyle = '#9c6b33';
    ctx.beginPath();
    ctx.ellipse(0, -32, 34, 26, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98a4a';
    ctx.beginPath();
    ctx.ellipse(6, -26, 22, 15, -0.12, 0, Math.PI * 2);
    ctx.fill();
    // Wing, flapping with the run.
    const flap = Math.sin(run * 1.4) * 0.25 - 0.15;
    ctx.save();
    ctx.translate(-2, -34);
    ctx.rotate(flap);
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 20, 11, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Neck and head.
    ctx.fillStyle = '#b5763a';
    ctx.fillRect(20, -62, 10, 26);
    ctx.fillStyle = '#d98a4a';
    ctx.beginPath();
    ctx.arc(26, -64, 14, 0, Math.PI * 2);
    ctx.fill();
    // Beak, wattle and eye.
    ctx.fillStyle = '#f08c1e';
    ctx.beginPath();
    ctx.moveTo(36, -67);
    ctx.lineTo(50, -62);
    ctx.lineTo(36, -57);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d93a2b';
    ctx.beginPath();
    ctx.ellipse(38, -52, 4, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const blink = Math.floor(s.time * 0.7) % 4 === 0;
    ctx.fillStyle = '#1d1410';
    if (blink) ctx.fillRect(28, -66, 6, 2);
    else {
      ctx.beginPath();
      ctx.arc(30, -66, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(31, -67, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------- farmer

function drawFarmer(ctx, s) {
  // He only shows once the danger is real, and he closes in as it rises.
  if (s.danger < 0.45 || s.mode === 'title') return;
  const closeness = (s.danger - 0.45) / 0.55;
  const x = -40 + closeness * 150 + Math.sin(s.time * 11) * 3;
  const feetY = GROUND_Y;
  ctx.save();
  ctx.translate(x, feetY);
  const run = s.time * 13;
  const swing = Math.sin(run) * 10;
  // Legs.
  ctx.strokeStyle = '#2b3a67';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(-4 + swing, 0);
  ctx.moveTo(6, -52);
  ctx.lineTo(6 - swing, 0);
  ctx.stroke();
  // Overalls and shirt.
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-16, -104, 34, 30);
  ctx.fillStyle = '#2b3a67';
  ctx.fillRect(-16, -80, 34, 30);
  ctx.fillStyle = '#2b3a67';
  ctx.fillRect(-16, -104, 8, 30);
  ctx.fillRect(10, -104, 8, 30);
  // Raised arm with the carving knife.
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, -96);
  ctx.lineTo(34, -122);
  ctx.stroke();
  ctx.save();
  ctx.translate(34, -122);
  ctx.rotate(-0.7 + Math.sin(s.time * 6) * 0.12);
  ctx.fillStyle = '#d7dee8';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34, -8);
  ctx.lineTo(34, 4);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3f2a';
  ctx.fillRect(-12, -3, 12, 9);
  ctx.restore();
  // Head, straw hat, angry brows and moustache.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(2, -120, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(2, -130, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-10, -146, 24, 16);
  ctx.strokeStyle = '#1d1410';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -126);
  ctx.lineTo(2, -122);
  ctx.moveTo(12, -126);
  ctx.lineTo(6, -122);
  ctx.stroke();
  ctx.fillStyle = '#6e4a22';
  ctx.fillRect(-4, -112, 14, 4);
  ctx.restore();
}

// ---------------------------------------------------------------- obstacles

function drawObstacle(ctx, e, s) {
  const x = e.x - s.world.scrollPx;
  const gy = GROUND_Y;
  ctx.save();
  switch (e.kind) {
    case 'fence': {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x - 2, gy - 2, e.w + 8, 6);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(x, gy - e.h, 8, e.h);
      ctx.fillRect(x + e.w - 8, gy - e.h, 8, e.h);
      ctx.fillStyle = '#a06a35';
      ctx.fillRect(x - 4, gy - 62, e.w + 8, 9);
      ctx.fillRect(x - 4, gy - 34, e.w + 8, 9);
      break;
    }
    case 'hay': {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(x + e.w / 2, gy + 2, e.w / 2 + 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.ellipse(x + e.w / 2, gy - e.h / 2, e.w / 2, e.h / 2, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#b57f22';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + e.w / 2 + i * 16, gy - e.h + 12);
        ctx.lineTo(x + e.w / 2 + i * 18, gy - 8);
        ctx.stroke();
      }
      break;
    }
    case 'pumpkin': {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(x + e.w / 2, gy + 2, e.w / 2, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8762b';
      ctx.beginPath();
      ctx.ellipse(x + e.w / 2, gy - e.h / 2, e.w / 2, e.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c25a12';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x + e.w / 2 + i * 14, gy - e.h / 2, 10, e.h / 2 - 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#4a7a2e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + e.w / 2, gy - e.h);
      ctx.lineTo(x + e.w / 2 + 6, gy - e.h - 12);
      ctx.stroke();
      break;
    }
    case 'scarecrow': {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + e.w / 2 - 8, gy - 2, 40, 5);
      ctx.strokeStyle = '#6e4a22';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x + e.w / 2, gy);
      ctx.lineTo(x + e.w / 2, gy - e.h);
      ctx.moveTo(x + 2, gy - e.h + 34);
      ctx.lineTo(x + e.w - 2, gy - e.h + 30);
      ctx.stroke();
      ctx.fillStyle = '#b03a2e';
      ctx.fillRect(x + 4, gy - e.h + 22, e.w - 8, 44);
      ctx.strokeStyle = '#7a2e22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, gy - e.h + 36);
      ctx.lineTo(x + e.w - 4, gy - e.h + 36);
      ctx.moveTo(x + e.w / 2, gy - e.h + 22);
      ctx.lineTo(x + e.w / 2, gy - e.h + 66);
      ctx.stroke();
      ctx.fillStyle = '#e8c96a';
      ctx.beginPath();
      ctx.ellipse(x + e.w / 2, gy - e.h + 8, 26, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + e.w / 2 - 11, gy - e.h - 8, 22, 16);
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(x + e.w / 2, gy - e.h - 12, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d1410';
      ctx.beginPath();
      ctx.arc(x + e.w / 2 - 4, gy - e.h - 14, 1.8, 0, Math.PI * 2);
      ctx.arc(x + e.w / 2 + 4, gy - e.h - 14, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'branch': {
      const top = gy - e.bottom - e.h;
      ctx.strokeStyle = '#4a3220';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x - 30, top + 8);
      ctx.lineTo(x + e.w + 10, top + 4);
      ctx.stroke();
      ctx.fillStyle = '#5d8a35';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x + 8 + i * 20, top + 26 + (i % 2) * 14, 16, 10, (i % 2 ? 0.5 : -0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#c96a2e';
      ctx.beginPath();
      ctx.ellipse(x + 30, top + 52, 10, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 96, top + 58, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'oven': {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 4, gy - 2, e.w + 8, 7);
      ctx.fillStyle = '#3a3a42';
      roundRect(ctx, x, gy - e.h, e.w, e.h, 8);
      ctx.fill();
      ctx.fillStyle = '#23232a';
      roundRect(ctx, x + 14, gy - 96, e.w - 28, 62, 6);
      ctx.fill();
      // The glowing door: the thing Tom is really running from.
      const flick = 0.75 + Math.sin(s.time * 9 + x * 0.01) * 0.25;
      const fire = ctx.createRadialGradient(x + e.w / 2, gy - 64, 4, x + e.w / 2, gy - 64, 46);
      fire.addColorStop(0, `rgba(255,220,120,${flick})`);
      fire.addColorStop(0.5, `rgba(255,120,30,${flick * 0.8})`);
      fire.addColorStop(1, 'rgba(255,60,10,0)');
      ctx.fillStyle = fire;
      roundRect(ctx, x + 14, gy - 96, e.w - 28, 62, 6);
      ctx.fill();
      ctx.fillStyle = '#3a3a42';
      ctx.fillRect(x + e.w - 34, gy - e.h - 26, 22, 28);
      // Flames licking out of the chimney.
      ctx.fillStyle = `rgba(255,${140 + Math.floor(flick * 60)},30,0.9)`;
      ctx.beginPath();
      ctx.moveTo(x + e.w - 32, gy - e.h - 24);
      ctx.quadraticCurveTo(x + e.w - 18, gy - e.h - 52 - flick * 10, x + e.w - 8, gy - e.h - 24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'pin': {
      ctx.save();
      ctx.translate(x + e.w / 2, gy - e.h / 2);
      ctx.rotate(e.roll);
      ctx.fillStyle = '#c9a06a';
      roundRect(ctx, -e.w / 2 + 8, -11, e.w - 16, 22, 10);
      ctx.fill();
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(-e.w / 2 - 4, -5, 12, 10);
      ctx.fillRect(e.w / 2 - 8, -5, 12, 10);
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(x + e.w / 2, gy + 2, e.w / 2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'knife': {
      const b = s.world.knifeBlade(e);
      ctx.strokeStyle = '#4a3220';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 40, 300);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#5d3f2a';
      ctx.fillRect(x - 60, 292, 200, 12);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle + Math.PI / 2);
      ctx.fillStyle = '#d7dee8';
      ctx.beginPath();
      ctx.moveTo(-6, -26);
      ctx.lineTo(6, -26);
      ctx.lineTo(10, 16);
      ctx.quadraticCurveTo(0, 30, -10, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9aa5b5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(0, 18);
      ctx.stroke();
      ctx.fillStyle = '#5d3f2a';
      ctx.fillRect(-7, -34, 14, 10);
      ctx.restore();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function drawPickup(ctx, e, s) {
  const x = e.x - s.world.scrollPx;
  const bob = Math.sin(s.time * 3 + e.bob) * 4;
  const y = e.y + bob;
  ctx.save();
  if (e.kind === 'corn') {
    ctx.fillStyle = '#f2c230';
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 17, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a41e';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + i * 5, y, 2.5, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5d8a35';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 10);
    ctx.lineTo(x - 16, y + 26);
    ctx.lineTo(x - 2, y + 16);
    ctx.closePath();
    ctx.moveTo(x + 8, y + 10);
    ctx.lineTo(x + 16, y + 26);
    ctx.lineTo(x + 2, y + 16);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'feather') {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, 'rgba(255,215,90,0.75)');
    glow.addColorStop(1, 'rgba(255,215,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 34, y - 34, 68, 68);
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 20, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9a41e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 16);
    ctx.lineTo(x - 8, y + 20);
    ctx.stroke();
  } else if (e.kind === 'pie') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5763a';
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 6);
    ctx.lineTo(x + 18, y + 6);
    ctx.moveTo(x - 18, y + 6);
    ctx.lineTo(x + 18, y - 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(x - 4, y - 16, 4, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ effects

function drawParticles(ctx, s) {
  for (const p of s.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === 'feather') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ember') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const p of s.popups) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, p.text, p.x, p.y, 24, p.color, 'center', 900);
    ctx.restore();
  }
}

function drawGate(ctx, s) {
  const gx = s.world.gateX - s.world.scrollPx;
  if (gx < -200 || gx > VIEW_W + 300) return;
  ctx.save();
  const glow = ctx.createRadialGradient(gx, GROUND_Y - 130, 10, gx, GROUND_Y - 130, 220);
  glow.addColorStop(0, 'rgba(255,240,170,0.8)');
  glow.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(gx - 220, GROUND_Y - 350, 440, 360);
  ctx.fillStyle = '#6e4a22';
  ctx.fillRect(gx - 90, GROUND_Y - 240, 16, 240);
  ctx.fillRect(gx + 74, GROUND_Y - 240, 16, 240);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(gx - 100, GROUND_Y - 252, 200, 18);
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.ellipse(gx, GROUND_Y - 252, 34, 20, 0, Math.PI, 0);
  ctx.fill();
  text(ctx, 'FREEDOM', gx, GROUND_Y - 288, 30, '#fff8d0', 'center', 900);
  ctx.restore();
}

// ---------------------------------------------------------------------- HUD

function drawHeart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#e8452c' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-12, -4, -7, -12, 0, -5);
  ctx.bezierCurveTo(7, -12, 12, -4, 0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawHUD(ctx, s) {
  // Score, top left.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  text(ctx, `SCORE ${s.score.toLocaleString('en-US')}`, 24, 34, 30, '#fff', 'left', 900);
  text(ctx, `BEST ${Math.max(s.best, s.score).toLocaleString('en-US')}`, 24, 64, 16, '#ffe9a3', 'left', 700);
  ctx.restore();

  // Distance and zone, top centre.
  const zone = zoneAt(s.distanceM);
  const dist = `${Math.floor(s.distanceM).toLocaleString('en-US')} m / 1,400 m`;
  ctx.fillStyle = 'rgba(20,12,30,0.45)';
  roundRect(ctx, VIEW_W / 2 - 150, 14, 300, 52, 12);
  ctx.fill();
  text(ctx, dist, VIEW_W / 2, 32, 22, '#fff', 'center', 800);
  text(ctx, zone.name.toUpperCase(), VIEW_W / 2, 54, 13, '#ffd75e', 'center', 800);

  // Lives, top right.
  for (let i = 0; i < 3; i += 1) drawHeart(ctx, VIEW_W - 40 - i * 34, 34, i < s.lives);

  // The farmer's danger bar, bottom left.
  const bw = 220;
  const bx = 24;
  const by = VIEW_H - 40;
  ctx.fillStyle = 'rgba(20,12,30,0.5)';
  roundRect(ctx, bx - 8, by - 22, bw + 56, 34, 10);
  ctx.fill();
  text(ctx, 'FARMER', bx + 2, by - 5, 12, '#ffb0a0', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, bx + 74, by - 12, bw - 74, 10, 5);
  ctx.fill();
  const dangerColor = s.danger < 0.5 ? '#7fae4e' : s.danger < 0.75 ? '#f2c230' : '#e8452c';
  ctx.fillStyle = dangerColor;
  roundRect(ctx, bx + 74, by - 12, Math.max(10, (bw - 74) * s.danger), 10, 5);
  ctx.fill();
  if (s.muted) text(ctx, 'MUTED (M)', VIEW_W - 24, VIEW_H - 24, 13, '#fff', 'right', 700);
}

// ------------------------------------------------------------------ screens

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(24,14,34,0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,94,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawScene(ctx, s) {
  ctx.save();
  if (s.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  drawBackground(ctx, s);
  drawGate(ctx, s);
  for (const e of s.world.visible()) {
    if (e.kind === 'corn' || e.kind === 'feather' || e.kind === 'pie') {
      if (!e.taken) drawPickup(ctx, e, s);
    } else {
      drawObstacle(ctx, e, s);
    }
  }
  drawFarmer(ctx, s);
  if (s.mode !== 'title') drawTurkey(ctx, s);
  drawParticles(ctx, s);

  if (s.mode === 'title') {
    ctx.fillStyle = 'rgba(30,16,40,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Tom on his hay bale, centre stage.
    const bob = Math.sin(s.time * 2) * 4;
    ctx.save();
    ctx.translate(640, 478 + bob);
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.ellipse(0, 8, 120, 26, 0, Math.PI, 0);
    ctx.fill();
    ctx.scale(1.6, 1.6);
    const fake = { ...s.turkey, jumpH: 0, runPhase: s.time * 2, squash: 0, sliding: false, invulnT: 0, onGround: true };
    drawTurkey(ctx, { ...s, turkey: fake, time: s.time }, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    text(ctx, 'GOBBLE RUN', 640, 150, 92, '#ffd75e', 'center', 900);
    text(ctx, 'THE GREAT THANKSGIVING ESCAPE', 640, 212, 28, '#fff', 'center', 800);
    ctx.restore();
    text(ctx, 'The farmer sharpened the carving knife. Tom is not waiting around.', 640, 258, 20, '#ffe9a3', 'center', 600);
    panel(ctx, 360, 540, 560, 96);
    text(ctx, 'SPACE / ↑  jump — again in the air for a double jump', 640, 566, 17, '#fff', 'center', 600);
    text(ctx, '↓  slide under branches  ·  P  pause  ·  M  mute', 640, 592, 17, '#fff', 'center', 600);
    text(ctx, 'Dodge the oven and the knives. Grab corn. Reach FREEDOM.', 640, 618, 17, '#ffe9a3', 'center', 600);
    const pulse = 0.65 + Math.sin(s.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS SPACE TO RUN', 640, 668, 26, '#fff', 'center', 900);
    ctx.globalAlpha = 1;
    if (s.best > 0) text(ctx, `BEST SCORE ${s.best.toLocaleString('en-US')}`, 640, 96, 18, '#ffe9a3', 'center', 700);
  } else {
    drawHUD(ctx, s);
    if (s.mode === 'paused') {
      ctx.fillStyle = 'rgba(20,12,30,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text(ctx, 'PAUSED', 640, 320, 64, '#fff', 'center', 900);
      text(ctx, 'Press P to keep running', 640, 380, 20, '#ffe9a3', 'center', 600);
    }
    if (s.mode === 'caught' || s.mode === 'escaped') {
      ctx.fillStyle = s.mode === 'escaped' ? 'rgba(40,60,20,0.35)' : 'rgba(40,10,10,0.5)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      panel(ctx, 390, 150, 500, 380);
      if (s.mode === 'escaped') {
        text(ctx, 'ESCAPED!', 640, 210, 64, '#ffd75e', 'center', 900);
        text(ctx, 'Tom made it past the farm, the oven and the knife.', 640, 258, 18, '#fff', 'center', 600);
        text(ctx, 'Thanksgiving is saved — for the turkey, at least.', 640, 284, 18, '#ffe9a3', 'center', 600);
      } else {
        text(ctx, 'CAUGHT!', 640, 210, 64, '#ff7a5c', 'center', 900);
        text(ctx, s.caughtReason === 'farmer' ? 'The farmer caught up with Tom.' : 'Tom ran out of steam — and the farmer was waiting.', 640, 258, 18, '#fff', 'center', 600);
        text(ctx, 'The oven awaits… unless you run again.', 640, 284, 18, '#ffe9a3', 'center', 600);
      }
      const st = s.endStats;
      text(ctx, `SCORE  ${st.score.toLocaleString('en-US')}`, 640, 340, 26, '#fff', 'center', 800);
      text(ctx, `DISTANCE  ${Math.floor(st.distanceM).toLocaleString('en-US')} m      CORN  ${st.corn}      TIME  ${st.timeSec}s`, 640, 378, 18, '#ffe9a3', 'center', 600);
      if (st.score > s.best && s.mode === 'escaped') text(ctx, 'NEW BEST SCORE!', 640, 412, 20, '#ffd75e', 'center', 900);
      else if (st.score > s.best) text(ctx, 'NEW BEST SCORE!', 640, 412, 20, '#ffd75e', 'center', 900);
      const pulse = 0.65 + Math.sin(s.time * 4) * 0.35;
      ctx.globalAlpha = pulse;
      text(ctx, 'PRESS R TO RUN AGAIN', 640, 478, 24, '#fff', 'center', 900);
      ctx.globalAlpha = 1;
    }
    if (s.mode === 'playing' && s.runTime < 4) {
      ctx.globalAlpha = Math.max(0, 1 - s.runTime / 4);
      text(ctx, 'SPACE jump · ↓ slide · grab the corn!', 640, 130, 20, '#fff', 'center', 700);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}
