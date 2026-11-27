// The world: a seeded side-scrolling farm the turkey runs through. Everything
// lives in world coordinates (pixels from the start line); the screen shows
// the slice around the scroll position. Obstacles and pickups are spawned in
// patterns ahead of the player and recycled once they pass behind.

import { GROUND_Y, PX_PER_M, ESCAPE_M, zoneAt, runSpeed } from './config.js';
import { makeRng, range, pick, chance } from './random.js';

// Hitbox sizes, in world pixels. Heights are measured up from the ground.
const SHAPES = {
  fence: { w: 46, h: 78 },
  hay: { w: 92, h: 96 },
  pumpkin: { w: 64, h: 52 },
  scarecrow: { w: 60, h: 140 },
  oven: { w: 84, h: 118 },
  pin: { w: 72, h: 34 },
  // The low branch hangs from a limb: its bottom edge sits 52 px above the
  // ground, so a standing turkey (64 px tall) clips it but a sliding turkey
  // (34 px tall) passes cleanly underneath.
  branch: { w: 130, h: 78, bottom: 52 },
  // The swinging knife's collision is a circle at the blade, not a box, but
  // it still needs a size here or add() breaks on an undefined shape.
  knife: { w: 60, h: 60 },
};

function patternFor(rng, zoneName, distM) {
  const table = {
    Barnyard: ['fence', 'hay', 'pumpkin', 'fence', 'pumpkin', 'cornRow', 'cornArc'],
    Cornfield: ['fence', 'scarecrow', 'pumpkin', 'branch', 'cornArc', 'cornRow', 'feather'],
    'Forest Edge': ['branch', 'oven', 'knife', 'pin', 'hay', 'cornArc', 'feather'],
  };
  const options = table[zoneName] || table.Barnyard;
  let kind = pick(rng, options);
  // The oven and the swinging knife are set pieces: never stack them, and
  // never throw one at the player before they have found their feet.
  if ((kind === 'oven' || kind === 'knife') && distM < 450) kind = 'fence';
  return kind;
}

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const entities = [];
  let nextSpawnX = 900; // first obstacle a comfortable run-in ahead
  let scrollPx = 0;
  let time = 0;
  let pieDropped = 0;

  function spawnPattern(x, distM) {
    const zone = zoneAt(distM);
    const kind = patternFor(rng, zone.name, distM);

    function add(kindName, dx, extra = {}) {
      const s = SHAPES[kindName];
      const e = { kind: kindName, x: x + dx, w: s.w, h: s.h, ...extra };
      if (kindName === 'branch') e.bottom = s.bottom;
      if (kindName === 'knife') {
        e.pivotY = GROUND_Y - 268;
        e.len = 205;
        e.phase = range(rng, 0, Math.PI * 2);
        e.amp = 0.85;
        e.omega = range(rng, 2.2, 3.0);
      }
      if (kindName === 'pin') e.roll = range(rng, 0, Math.PI * 2);
      entities.push(e);
      return e;
    }
    function cornArc(cx, top) {
      // Five cobs arcing over an obstacle, the classic risk-reward jump.
      for (let i = 0; i < 5; i += 1) {
        const t = i / 4;
        entities.push({
          kind: 'corn', x: cx - 90 + t * 180, y: GROUND_Y - top - Math.sin(t * Math.PI) * 70,
          w: 26, h: 34, taken: false, bob: range(rng, 0, Math.PI * 2),
        });
      }
    }
    function cornRow(cx, n, yOff = 44) {
      for (let i = 0; i < n; i += 1) {
        entities.push({
          kind: 'corn', x: cx + i * 46, y: GROUND_Y - yOff,
          w: 26, h: 34, taken: false, bob: range(rng, 0, Math.PI * 2),
        });
      }
    }

    switch (kind) {
      case 'fence': add('fence', 0); cornArc(x + 23, 120); break;
      case 'hay': add('hay', 0); cornArc(x + 46, 140); break;
      case 'pumpkin': add('pumpkin', 0); cornRow(x + 90, 3); break;
      case 'scarecrow': add('scarecrow', 0); cornArc(x + 30, 170); break;
      case 'branch': add('branch', 0); cornRow(x + 40, 4, 40); break;
      case 'oven': add('oven', 0); cornArc(x + 61, 175); break;
      case 'pin': add('pin', 0); cornRow(x + 110, 3); break;
      case 'knife': add('knife', 0); break;
      case 'cornRow': cornRow(x, 5); break;
      case 'cornArc': cornArc(x + 90, 130); break;
      case 'feather':
        add(pick(rng, ['fence', 'pumpkin']), 0);
        entities.push({
          kind: 'feather', x: x + 130, y: GROUND_Y - 215,
          w: 32, h: 32, taken: false, bob: 0,
        });
        break;
      default: add('fence', 0);
    }

    // A pie (extra life) is rare: at most two per run, never before 500 m.
    if (distM > 500 && pieDropped < 2 && chance(rng, 0.05)) {
      entities.push({ kind: 'pie', x: x + 260, y: GROUND_Y - 46, w: 42, h: 30, taken: false, bob: 0 });
      pieDropped += 1;
    }
    // Space patterns out with speed: a jump's airtime grows with speed, so
    // a gap that is fine at a stroll strands the turkey mid-air at a sprint.
    return range(rng, 460, 640) + runSpeed(distM) * 0.1;
  }

  function knifeBlade(e) {
    const a = e.amp * Math.sin(e.omega * time + e.phase);
    return {
      x: e.x + Math.sin(a) * e.len,
      y: e.pivotY + Math.cos(a) * e.len,
      r: 26,
      angle: a,
    };
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  return {
    get scrollPx() {
      return scrollPx;
    },
    get time() {
      return time;
    },
    get gateX() {
      return ESCAPE_M * PX_PER_M;
    },
    entities,
    update(dt, speed, distM) {
      time += dt;
      scrollPx = distM * PX_PER_M;
      while (nextSpawnX < scrollPx + 1280 + 900) {
        nextSpawnX += spawnPattern(nextSpawnX, nextSpawnX / PX_PER_M);
      }
      // Recycle anything long past behind the player.
      for (let i = entities.length - 1; i >= 0; i -= 1) {
        const e = entities[i];
        if (e.x + e.w < scrollPx - 260) entities.splice(i, 1);
        if (e.kind === 'pin') e.roll += dt * speed * 0.02;
      }
    },
    // The turkey rect is {x, y(top), w, h} in screen pixels.
    collide(t) {
      const hit = { obstacle: null, pickups: [] };
      const left = scrollPx + t.x;
      for (const e of entities) {
        if (e.taken) continue;
        const ex = e.x - scrollPx; // screen x
        if (ex + e.w < t.x - 40 || ex > t.x + t.w + 40) continue;
        if (e.kind === 'corn' || e.kind === 'feather' || e.kind === 'pie') {
          const ey = e.y;
          if (rectsOverlap(t.x, t.y, t.w, t.h, ex, ey, e.w, e.h)) {
            e.taken = true;
            hit.pickups.push(e);
          }
          continue;
        }
        if (e.kind === 'knife') {
          const b = knifeBlade(e);
          const bx = b.x - scrollPx;
          const cx = Math.max(t.x, Math.min(bx, t.x + t.w));
          const cy = Math.max(t.y, Math.min(b.y, t.y + t.h));
          const dx = bx - cx;
          const dy = b.y - cy;
          if (dx * dx + dy * dy < b.r * b.r) hit.obstacle = e;
          continue;
        }
        const top = e.kind === 'branch' ? GROUND_Y - e.bottom - e.h : GROUND_Y - e.h;
        if (rectsOverlap(t.x, t.y, t.w, t.h, ex, top, e.w, e.h)) hit.obstacle = e;
      }
      return hit;
    },
    knifeBlade(e) {
      const b = knifeBlade(e);
      return { x: b.x - scrollPx, y: b.y, r: b.r, angle: b.angle, pivotY: e.pivotY, len: e.len };
    },
    visible() {
      return entities.filter((e) => e.x - scrollPx > -220 && e.x - scrollPx < 1500);
    },
  };
}
