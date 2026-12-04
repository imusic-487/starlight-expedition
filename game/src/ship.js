// ship.js — the SS Lumen: Newtonian thrust and drift. Fuel only burns while
// the engine fires; coasting is free, which is the whole routing decision.

export const SHIP_THRUST = 210;      // px/s^2 while the engine burns
export const SHIP_TURN = 3.4;        // rad/s
export const SHIP_BRAKE = 0.9;       // velocity kept per second while braking
export const SHIP_MAX_SPEED = 420;   // px/s
export const FUEL_BURN = 2.4;        // fuel per second of full thrust
export const FUEL_MAX = 100;

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,   // nose up at launch
    thrusting: false,
    turning: 0,
    braking: false,
    trail: [],             // exhaust particles, newest first
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Step the ship one frame. Returns the fuel burned this frame.
 * `input` is { thrust, turn, brake } from input.js.
 */
export function stepShip(ship, input, dt, fuelLeft) {
  let burned = 0;
  ship.thrusting = false;
  ship.braking = false;
  ship.turning = input.turn;

  if (input.turn !== 0) ship.angle += input.turn * SHIP_TURN * dt;

  if (input.thrust && fuelLeft > 0) {
    const ax = Math.cos(ship.angle) * SHIP_THRUST;
    const ay = Math.sin(ship.angle) * SHIP_THRUST;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    burned = FUEL_BURN * dt;
    ship.thrusting = true;
    spawnExhaust(ship);
  }

  if (input.brake) {
    const keep = Math.pow(SHIP_BRAKE, dt * 60);
    ship.vx *= keep;
    ship.vy *= keep;
    ship.braking = true;
  }

  // Gentle drag keeps the ship from running away forever; drift stays visible.
  const drag = Math.pow(0.995, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;

  const sp = speedOf(ship);
  if (sp > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / sp) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / sp) * SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: bounce softly off the chart boundary.
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 5140) { ship.x = 5140; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 3540) { ship.y = 3540; ship.vy = -Math.abs(ship.vy) * 0.5; }

  for (const p of ship.trail) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  ship.trail = ship.trail.filter((p) => p.life > 0);

  return burned;
}

function spawnExhaust(ship) {
  const back = ship.angle + Math.PI;
  const spread = 0.35;
  const a = back + (Math.random() - 0.5) * spread;
  const sp = 140 + Math.random() * 90;
  ship.trail.push({
    x: ship.x + Math.cos(back) * 16,
    y: ship.y + Math.sin(back) * 16,
    vx: Math.cos(a) * sp + ship.vx * 0.3,
    vy: Math.sin(a) * sp + ship.vy * 0.3,
    life: 0.45 + Math.random() * 0.25,
    max: 0.7,
    r: 2.5 + Math.random() * 2.5,
  });
  if (ship.trail.length > 90) ship.trail.splice(0, ship.trail.length - 90);
}
