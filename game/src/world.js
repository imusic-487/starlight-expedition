// world.js — the Veridian Reach itself: its star, its seven planets, its three
// anomalies, the asteroid belt and the background starfield. All positions are
// fixed by a seeded generator so every expedition charts the same system.

export const WORLD_WIDTH = 5200;
export const WORLD_HEIGHT = 3600;

/** Tiny seeded generator (mulberry32) so the system never reshuffles. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One body worth reaching. `flavor` is the line the log prints on discovery. */
export function buildWorld() {
  const rng = makeRng(20261204);

  const star = { x: 2600, y: 1800, r: 150, name: 'Veridian Prime', kind: 'star' };

  const planets = [
    { id: 'cinder',   name: 'Cinder',        x: 2280, y: 1520, r: 46,  color: '#c65a2e', dark: '#7e3416', kind: 'planet', orbit: 430,  value: 8,  credits: 120, flavor: 'Scorched basalt plains. Old lava tubes run like veins under the crust — a shelter, if anyone ever comes back.' },
    { id: 'thale',    name: 'Thale',         x: 2980, y: 1290, r: 62,  color: '#2e86c8', dark: '#174a75', kind: 'planet', orbit: 640,  value: 10, credits: 150, flavor: 'A world ocean, unbroken horizon to horizon. The scan found plankton blooms the size of continents — life, thriving, unbothered.' },
    { id: 'vireo',    name: 'Vireo',         x: 3420, y: 2050, r: 70,  color: '#3fae5a', dark: '#1f6b34', kind: 'planet', orbit: 900,  value: 10, credits: 150, flavor: 'Jungle canopy over ruined stone terraces. Something farmed here once. The terraces are older than any human colony.' },
    { id: 'kestrel',  name: "Kestrel's Rest",x: 2050, y: 2480, r: 58,  color: '#c89a4e', dark: '#8a6528', kind: 'planet', orbit: 1050, value: 10, credits: 160, flavor: 'Desert dunes hide a crashed lander — not ours. Its beacon still ticks, patient, eighty years on.' },
    { id: 'pell',     name: 'Pell',          x: 3980, y: 1420, r: 54,  color: '#bcd8ea', dark: '#6f93ad', kind: 'planet', orbit: 1420, value: 12, credits: 200, flavor: 'Ice fields cracked in perfect hexagons. Beneath the shelf, the sonar hears water moving — warm water, far from the sun.' },
    { id: 'nimbus',   name: 'Nimbus',        x: 1480, y: 1750, r: 104, color: '#d8a86a', dark: '#9a6b34', kind: 'planet', orbit: 1250, value: 12, credits: 220, flavor: 'A banded gas giant wearing a ring of glittering ice. Its storms spin the wrong way — the Reach keeps its own rules.' },
    { id: 'farwatch', name: 'Farwatch',      x: 4620, y: 2620, r: 40,  color: '#8e9fb5', dark: '#55677f', kind: 'planet', orbit: 2200, value: 18, credits: 320, flavor: 'The farthest rock, cold and quiet. A survey beacon, human-made, blinks here — someone reached this far and never came home.' },
  ];

  const anomalies = [
    { id: 'meridian', name: 'Wreck of the SS Meridian', x: 3150, y: 2650, r: 26, kind: 'anomaly', bonus: 'fuel',  bonusAmount: 35, flavor: 'A derelict colony ship, holds intact. Her tanks still hold fuel — a gift from a crew that never made planetfall.' },
    { id: 'monolith', name: 'The Monolith',             x: 1150, y: 1150, r: 26, kind: 'anomaly', bonus: 'time',  bonusAmount: 75, flavor: 'A black slab, perfect, silent, older than the star. Touching it re-tuned the ship clock — the mission just gained time.' },
    { id: 'asha',     name: 'Comet Asha',              x: 4300, y: 950,  r: 24, kind: 'anomaly', bonus: 'credits', bonusAmount: 400, flavor: 'A comet trailing rare-earth dust. One careful scoop and the expedition fund just doubled.' },
  ];

  // Asteroid belt: decorative hazards between the inner and outer system.
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const d = 1560 + rng() * 260;
    asteroids.push({
      x: star.x + Math.cos(a) * d,
      y: star.y + Math.sin(a) * d * 0.82,
      r: 4 + rng() * 12,
      rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.4,
    });
  }

  // Background stars, three parallax depths.
  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 130; i++) {
      starfield.push({
        x: rng() * WORLD_WIDTH,
        y: rng() * WORLD_HEIGHT,
        r: 0.6 + rng() * (layer + 0.8),
        depth: 0.25 + layer * 0.25,
        tw: rng() * Math.PI * 2,
      });
    }
  }

  // Home beacon: where the expedition launches from.
  const beacon = { x: 2600, y: 2650, name: 'Beacon Halcyon', kind: 'beacon' };

  return { star, planets, anomalies, asteroids, starfield, beacon };
}

/** Distance from a point to the star's danger zone (inside = hull heat). */
export function starDanger(world, x, y) {
  const dx = x - world.star.x;
  const dy = y - world.star.y;
  return Math.hypot(dx, dy) < world.star.r + 90;
}
