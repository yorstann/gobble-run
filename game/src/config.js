// Gobble Run — tuning and world constants.
// One logical playfield: 1280 x 720. The canvas is scaled to the window, but
// every gameplay number below is in logical pixels, so physics and screenshots
// are identical on any screen.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600; // top of the dirt path
export const TURKEY_X = 230; // the turkey's fixed screen position
export const PX_PER_M = 50; // scrolling: 50 px of world = 1 m of escape

export const GRAVITY = 2300;
export const JUMP_V = -1000;
export const DOUBLE_JUMP_V = -780;
export const MAX_FALL = 1150;

// Speed ramps with distance so the late game feels like a real chase.
export function runSpeed(distanceM) {
  return Math.min(720, 380 + distanceM * 0.24);
}

// The escape is 1400 m long, split into three moods plus the gate.
export const ZONES = [
  { name: 'Barnyard', from: 0, to: 400, sky: ['#ffd98a', '#ff9d5c', '#7e4a8a'], sun: '#fff3b0' },
  { name: 'Cornfield', from: 400, to: 900, sky: ['#ffb347', '#f97b4a', '#5d3a78'], sun: '#ffe9a3' },
  { name: 'Forest Edge', from: 900, to: 1400, sky: ['#e88a5a', '#b0526e', '#3a2b5c'], sun: '#ffcf8a' },
  { name: 'Freedom', from: 1400, to: Infinity, sky: ['#ffe6a3', '#ffd06e', '#8a5aa0'], sun: '#fff8d0' },
];

export function zoneAt(distanceM) {
  for (const z of ZONES) if (distanceM >= z.from && distanceM < z.to) return z;
  return ZONES[ZONES.length - 1];
}

export const ESCAPE_M = 1400;
export const MAX_LIVES = 3;

// Scoring: every metre counts, corn is the bread and butter, a golden
// feather is a jackpot, and escaping with lives left pays a bonus.
export const SCORE = { corn: 50, feather: 150, escape: 1000, lifeBonus: 250 };

// How close the farmer gets when you stumble: 1.0 means he grabs you.
export const DANGER = { hit: 0.24, decayPerSec: 0.018, cornRelief: 0.012, start: 0.22 };
