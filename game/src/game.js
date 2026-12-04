// game.js — the expedition itself: mission state, scanning, discoveries, the
// log, and the win/lose rules. It owns no drawing and no input; main.js drives
// it one frame at a time.

import { buildWorld, starDanger, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createShip, stepShip, speedOf, FUEL_MAX } from './ship.js';

export const MISSION_TIME = 480;      // 8:00 on the mission clock
export const SCAN_RANGE = 170;        // px beyond a body's edge to scan it
export const SCAN_SECONDS = 2.5;
export const TOTAL_DISCOVERIES = 10;  // 7 planets + 3 anomalies

export function createGame() {
  const world = buildWorld();
  return {
    phase: 'title',            // title | playing | paused | won | lost
    world,
    ship: createShip(world.beacon.x, world.beacon.y - 40),
    fuel: FUEL_MAX,
    timeLeft: MISSION_TIME,
    credits: 0,
    surveyed: 0,               // percent
    found: new Set(),          // ids of scanned planets + anomalies
    log: [],
    target: null,              // nav target body
    scanning: null,            // { body, t } while a scan runs
    scanPulse: 0,              // expanding ring after a scan finishes
    banner: null,              // { title, sub, until }
    endReason: '',
    elapsed: 0,
    lowFuelWarned: false,
    lowTimeWarned: false,
    starHeat: 0,               // seconds spent too close to the star
  };
}

export function startExpedition(game) {
  const fresh = createGame();
  Object.assign(game, fresh);
  game.phase = 'playing';
  addLog(game, 'Expedition launched', 'Beacon Halcyon behind you. Seven planets, three anomalies, one tank of fuel.');
}

/** The nearest unscanned body within scan range of the ship, if any. */
export function scanCandidate(game) {
  const { ship, world } = game;
  const bodies = [...world.planets, ...world.anomalies];
  let best = null;
  let bestD = Infinity;
  for (const b of bodies) {
    if (game.found.has(b.id)) continue;
    const d = Math.hypot(ship.x - b.x, ship.y - b.y) - b.r;
    if (d < SCAN_RANGE && d < bestD) { best = b; bestD = d; }
  }
  return best;
}

export function startScan(game, body) {
  if (game.fuel < 4) return false;
  game.fuel -= 4;
  game.scanning = { body, t: 0 };
  return true;
}

function completeScan(game) {
  const body = game.scanning.body;
  game.scanning = null;
  game.scanPulse = 1;
  game.found.add(body.id);
  game.surveyed = Math.round((game.found.size / TOTAL_DISCOVERIES) * 100);
  game.credits += body.credits ?? 0;
  const isAnomaly = body.kind === 'anomaly';
  addLog(game, body.name, body.flavor, isAnomaly);
  showBanner(game, isAnomaly ? 'ANOMALY FOUND' : 'PLANET CHARTED', `${body.name}  ·  +${body.credits ?? 0} credits`);
  if (isAnomaly) applyBonus(game, body);
  if (game.target && game.target.id === body.id) game.target = null;
  return isAnomaly;
}

function applyBonus(game, anomaly) {
  if (anomaly.bonus === 'fuel') {
    game.fuel = Math.min(FUEL_MAX, game.fuel + anomaly.bonusAmount);
    addLog(game, 'Fuel recovered', `+${anomaly.bonusAmount} fuel siphoned from the ${anomaly.name}.`);
  } else if (anomaly.bonus === 'time') {
    game.timeLeft += anomaly.bonusAmount;
    addLog(game, 'Time gained', `+${anomaly.bonusAmount}s on the mission clock — the Monolith re-tuned the ship.`);
  } else if (anomaly.bonus === 'credits') {
    game.credits += anomaly.bonusAmount;
  }
}

export function showBanner(game, title, sub) {
  game.banner = { title, sub, until: game.elapsed + 3.2 };
}

export function addLog(game, title, text, anomaly = false) {
  game.log.unshift({ title, text, anomaly, clock: formatClock(game.timeLeft) });
  if (game.log.length > 7) game.log.length = 7;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** One frame of the expedition. Returns sound events for main.js to play. */
export function stepGame(game, input, dt) {
  const events = [];
  if (game.phase !== 'playing') return events;

  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.scanPulse > 0) game.scanPulse = Math.max(0, game.scanPulse - dt * 0.5);
  if (game.banner && game.elapsed > game.banner.until) game.banner = null;

  // Mission clock warnings.
  if (game.timeLeft <= 60 && !game.lowTimeWarned) {
    game.lowTimeWarned = true;
    events.push('alarm');
    addLog(game, 'One minute left', 'Mission control is calling you home. Finish the survey or fly back rich — your call.');
  }
  if (game.fuel <= 20 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    events.push('alarm');
    addLog(game, 'Fuel low', 'Tank under 20. Every burn from here is a bet on the way home.');
  }

  // Fly the ship.
  const burned = stepShip(game.ship, input, dt, game.fuel);
  game.fuel = Math.max(0, game.fuel - burned);

  // The star cooks the hull: lingering inside its glow drains fuel fast.
  if (starDanger(game.world, game.ship.x, game.ship.y)) {
    game.starHeat += dt;
    game.fuel = Math.max(0, game.fuel - 6 * dt);
    if (game.starHeat > 1 && Math.floor(game.starHeat * 2) !== Math.floor((game.starHeat - dt) * 2)) {
      events.push('alarm');
    }
  } else {
    game.starHeat = 0;
  }

  // Scanning.
  if (game.scanning) {
    const s = game.scanning;
    s.t += dt;
    if (Math.floor(s.t * 4) !== Math.floor((s.t - dt) * 4)) events.push('scanTick');
    if (s.t >= SCAN_SECONDS) {
      const anomaly = completeScan(game);
      events.push(anomaly ? 'discover' : 'scanDone');
    }
  }

  // Win: the whole Reach charted. Lose: out of fuel, or out of time.
  if (game.found.size === TOTAL_DISCOVERIES) {
    game.phase = 'won';
    game.endReason = 'Every planet charted, every anomaly logged. The Veridian Reach has a map now — and your name is on it.';
    events.push('win');
  } else if (game.fuel <= 0 && speedOf(game.ship) < 12) {
    game.phase = 'lost';
    game.endReason = 'The tank ran dry and the Lumen drifted silent among the stars. The data aboard was never sent home.';
    events.push('alarm');
  } else if (game.timeLeft <= 0) {
    game.phase = 'lost';
    game.endReason = 'Mission control recalled the expedition at 00:00. Whatever is still out there stays uncharted — this time.';
    events.push('alarm');
  }
  return events;
}

/** Pick the nearest unscanned body to a world point (for click-to-target). */
export function pickBody(game, wx, wy) {
  const bodies = [...game.world.planets, ...game.world.anomalies];
  let best = null;
  let bestD = Infinity;
  for (const b of bodies) {
    const d = Math.hypot(wx - b.x, wy - b.y);
    if (d < b.r + 40 && d < bestD) { best = b; bestD = d; }
  }
  return best;
}

/** Demo staging for screenshots: the same state the game reaches by playing,
 *  set directly so a still frame can show each act of the expedition. */
export function applyDemo(game, demo) {
  if (!demo) return;
  if (demo === 'title') return; // title screen is the default state
  startExpedition(game);
  const w = game.world;
  const near = (body, dist = 190) => {
    game.ship.x = body.x - dist;
    game.ship.y = body.y - 60;
    game.ship.angle = 0;
    game.ship.vx = 40; game.ship.vy = 12;
  };
  if (demo === 'cruise') {
    const thale = w.planets.find((p) => p.id === 'thale');
    near(thale);
    game.ship.thrusting = true;
    game.fuel = 78;
    game.credits = 270;
    game.target = w.planets.find((p) => p.id === 'pell');
    discover(game, w.planets[0]);
    discover(game, w.planets[1]);
    addLog(game, 'Nav set: Pell', 'Long burn ahead. Fuel 78 — enough to get there and scan, if the drift is kind.');
  } else if (demo === 'scan') {
    const vireo = w.planets.find((p) => p.id === 'vireo');
    near(vireo, vireo.r + 120);
    game.ship.vx = 0; game.ship.vy = 0;
    game.fuel = 61;
    game.credits = 430;
    discover(game, w.planets[0]);
    discover(game, w.planets[1]);
    discover(game, w.anomalies[0]);
    game.scanning = { body: vireo, t: 1.4 };
    game.target = vireo;
  } else if (demo === 'win') {
    game.phase = 'won';
    game.surveyed = 100;
    game.credits = 2190;
    game.fuel = 34;
    game.timeLeft = 96;
    game.endReason = 'Every planet charted, every anomaly logged. The Veridian Reach has a map now — and your name is on it.';
    for (const b of [...w.planets, ...w.anomalies]) game.found.add(b.id);
    addLog(game, 'Farwatch', w.planets.find((p) => p.id === 'farwatch').flavor, false);
    addLog(game, 'The Monolith', w.anomalies.find((a) => a.id === 'monolith').flavor, true);
    addLog(game, 'Nimbus', w.planets.find((p) => p.id === 'nimbus').flavor, false);
    game.ship.x = w.planets.find((p) => p.id === 'farwatch').x - 200;
    game.ship.y = w.planets.find((p) => p.id === 'farwatch').y - 80;
  }
}

/** Record a discovery without the scan animation (demo staging only). */
function discover(game, body) {
  game.found.add(body.id);
  game.surveyed = Math.round((game.found.size / TOTAL_DISCOVERIES) * 100);
  game.credits += body.credits ?? 0;
  addLog(game, body.name, body.flavor, body.kind === 'anomaly');
}
