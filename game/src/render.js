// render.js — everything the eye sees on the canvas: the parallax starfield,
// the star's glow, each planet as a place, the ship, thrust, scan rings, the
// nav line and the minimap. The DOM panels carry the HUD; this file draws
// the world.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { speedOf } from './ship.js';

export function createCamera(canvas) {
  return {
    x: 0, y: 0,
    w: canvas.width, h: canvas.height,
    follow(sx, sy) {
      this.x = Math.max(0, Math.min(WORLD_WIDTH - this.w, sx - this.w / 2));
      this.y = Math.max(0, Math.min(WORLD_HEIGHT - this.h, sy - this.h / 2));
    },
  };
}

export function render(ctx, game, camera, now) {
  const { world, ship } = game;
  ctx.clearRect(0, 0, camera.w, camera.h);

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, camera.h);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.6, '#070b1a');
  bg.addColorStop(1, '#0a0618');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, camera.w, camera.h);

  drawStarfield(ctx, world, camera, now);
  drawNebula(ctx, camera, now);
  drawAsteroids(ctx, world, camera);
  drawStar(ctx, world, camera, now);
  drawBeacon(ctx, world, camera, now);
  for (const p of world.planets) drawPlanet(ctx, p, game, camera, now);
  for (const a of world.anomalies) drawAnomaly(ctx, a, game, camera, now);
  drawNavLine(ctx, game, camera);
  drawTrail(ctx, ship, camera);
  drawShip(ctx, ship, camera, now);
  if (game.scanning) drawScan(ctx, game, camera, now);
  if (game.scanPulse > 0) drawPulse(ctx, game, camera);
  drawMinimap(ctx, game, camera);
  drawStarWarning(ctx, game, camera);
}

function drawStarfield(ctx, world, camera, now) {
  for (const s of world.starfield) {
    const x = (s.x - camera.x * s.depth) % WORLD_WIDTH;
    const y = (s.y - camera.y * s.depth) % WORLD_HEIGHT;
    const sx = x < 0 ? x + WORLD_WIDTH : x;
    const sy = y < 0 ? y + WORLD_HEIGHT : y;
    if (sx < -4 || sx > camera.w + 4 || sy < -4 || sy > camera.h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(now / 700 + s.tw);
    ctx.globalAlpha = tw * (0.5 + s.depth * 0.5);
    ctx.fillStyle = s.depth > 0.6 ? '#cfe4ff' : '#8fa6c2';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, camera, now) {
  // Two slow, faint colour washes so the black never reads as empty.
  const nebulae = [
    { x: 700, y: 300, r: 520, c: 'rgba(46, 80, 160, 0.10)' },
    { x: 4200, y: 2900, r: 640, c: 'rgba(120, 50, 140, 0.08)' },
    { x: 3300, y: 800, r: 460, c: 'rgba(30, 120, 110, 0.07)' },
  ];
  for (const n of nebulae) {
    const sx = n.x - camera.x;
    const sy = n.y - camera.y;
    if (sx < -n.r || sx > camera.w + n.r || sy < -n.r || sy > camera.h + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
}

function drawStar(ctx, world, camera, now) {
  const s = world.star;
  const sx = s.x - camera.x;
  const sy = s.y - camera.y;
  if (sx < -400 || sx > camera.w + 400 || sy < -400 || sy > camera.h + 400) return;
  const flicker = 1 + 0.02 * Math.sin(now / 240);
  const glow = ctx.createRadialGradient(sx, sy, s.r * 0.4, sx, sy, s.r * 3.2 * flicker);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.20)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - s.r * 3.2, sy - s.r * 3.2, s.r * 6.4, s.r * 6.4);
  const body = ctx.createRadialGradient(sx - s.r * 0.25, sy - s.r * 0.25, s.r * 0.1, sx, sy, s.r);
  body.addColorStop(0, '#fff6cf');
  body.addColorStop(0.55, '#ffd76a');
  body.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, s.name, sx, sy - s.r - 16, '#ffd76a');
}

function drawBeacon(ctx, world, camera, now) {
  const b = world.beacon;
  const sx = b.x - camera.x;
  const sy = b.y - camera.y;
  if (sx < -60 || sx > camera.w + 60 || sy < -60 || sy > camera.h + 60) return;
  const pulse = 0.5 + 0.5 * Math.sin(now / 500);
  ctx.strokeStyle = `rgba(123, 228, 149, ${0.25 + pulse * 0.45})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, 18 + pulse * 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7be495';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, b.name, sx, sy + 30, '#7be495');
}

function drawPlanet(ctx, p, game, camera, now) {
  const sx = p.x - camera.x;
  const sy = p.y - camera.y;
  if (sx < -p.r - 120 || sx > camera.w + p.r + 120 || sy < -p.r - 120 || sy > camera.h + p.r + 120) return;
  const found = game.found.has(p.id);
  const targeted = game.target && game.target.id === p.id;

  // Orbit ring around the star, faint.
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(game.world.star.x - camera.x, game.world.star.y - camera.y, p.orbit, p.orbit * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rings for the gas giant.
  if (p.id === 'nimbus') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(220, 190, 140, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 1.7, p.r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 190, 140, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r * 1.95, p.r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Body: lit from the star's direction.
  const dx = game.world.star.x - p.x;
  const dy = game.world.star.y - p.y;
  const dl = Math.hypot(dx, dy) || 1;
  const lx = sx + (dx / dl) * p.r * 0.35;
  const ly = sy + (dy / dl) * p.r * 0.35;
  const g = ctx.createRadialGradient(lx, ly, p.r * 0.1, sx, sy, p.r);
  g.addColorStop(0, lighten(p.color));
  g.addColorStop(0.55, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.fill();

  // Surface marks: a few darker patches so it reads as terrain, not a ball.
  ctx.fillStyle = p.dark;
  ctx.globalAlpha = 0.35;
  const marks = planetMarks(p);
  for (const m of marks) {
    ctx.beginPath();
    ctx.arc(sx + m[0] * p.r, sy + m[1] * p.r, m[2] * p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Atmosphere rim on the lit side.
  ctx.strokeStyle = hexA(p.color, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r - 1, 0, Math.PI * 2);
  ctx.stroke();

  // Scan-range ring while the ship is close enough to scan.
  const shipD = Math.hypot(game.ship.x - p.x, game.ship.y - p.y) - p.r;
  if (!found && shipD < 170) {
    ctx.strokeStyle = 'rgba(123, 228, 149, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, p.r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Target marker.
  if (targeted) {
    ctx.strokeStyle = '#6fd3ff';
    ctx.lineWidth = 2;
    const a = now / 300;
    for (let i = 0; i < 4; i++) {
      const ang = a + (i * Math.PI) / 2;
      const x1 = sx + Math.cos(ang) * (p.r + 22);
      const y1 = sy + Math.sin(ang) * (p.r + 22);
      const x2 = sx + Math.cos(ang) * (p.r + 34);
      const y2 = sy + Math.sin(ang) * (p.r + 34);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  // Charted checkmark.
  if (found) {
    ctx.fillStyle = '#7be495';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✓', sx + p.r * 0.72, sy - p.r * 0.62);
  }

  label(ctx, p.name, sx, sy + p.r + 18, found ? '#7be495' : '#dfe9f5');
  if (!found) label(ctx, 'uncharted', sx, sy + p.r + 34, '#8fa6c2', 10);
}

function planetMarks(p) {
  // Fixed marks per planet id, so terrain never reshuffles.
  const seed = p.id.charCodeAt(0) + p.id.length * 7;
  const marks = [];
  for (let i = 0; i < 5; i++) {
    const a = ((seed * (i + 3)) % 100) / 100 * Math.PI * 2;
    const d = 0.25 + ((seed * (i + 11)) % 50) / 100 * 0.55;
    marks.push([Math.cos(a) * d, Math.sin(a) * d, 0.14 + ((seed * (i + 5)) % 30) / 100 * 0.2]);
  }
  return marks;
}

function drawAnomaly(ctx, a, game, camera, now) {
  const sx = a.x - camera.x;
  const sy = a.y - camera.y;
  if (sx < -120 || sx > camera.w + 120 || sy < -120 || sy > camera.h + 120) return;
  const found = game.found.has(a.id);
  const pulse = 0.5 + 0.5 * Math.sin(now / 420);
  const color = found ? '#7be495' : '#ffc857';

  ctx.strokeStyle = hexA(color, 0.35 + pulse * 0.4);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, a.r + 14 + pulse * 6, 0, Math.PI * 2);
  ctx.stroke();

  // Diamond marker.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 12);
  ctx.lineTo(sx + 9, sy);
  ctx.lineTo(sx, sy + 12);
  ctx.lineTo(sx - 9, sy);
  ctx.closePath();
  ctx.fill();

  label(ctx, a.name, sx, sy + a.r + 26, color);
  if (!found) label(ctx, '? anomaly', sx, sy + a.r + 42, '#8fa6c2', 10);
}

function drawAsteroids(ctx, world, camera) {
  ctx.fillStyle = '#6b7686';
  for (const a of world.asteroids) {
    const sx = a.x - camera.x;
    const sy = a.y - camera.y;
    if (sx < -20 || sx > camera.w + 20 || sy < -20 || sy > camera.h + 20) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.rot);
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.5);
    ctx.lineTo(-a.r * 0.4, -a.r);
    ctx.lineTo(a.r * 0.7, -a.r * 0.5);
    ctx.lineTo(a.r, a.r * 0.4);
    ctx.lineTo(a.r * 0.3, a.r);
    ctx.lineTo(-a.r * 0.6, a.r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawNavLine(ctx, game, camera) {
  if (!game.target) return;
  const { ship } = game;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  const tx = game.target.x - camera.x;
  const ty = game.target.y - camera.y;
  ctx.strokeStyle = 'rgba(111, 211, 255, 0.45)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  const dist = Math.round(Math.hypot(game.target.x - ship.x, game.target.y - ship.y));
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  ctx.fillStyle = '#6fd3ff';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${dist} km`, mx, my - 8);
}

function drawTrail(ctx, ship, camera) {
  for (const p of ship.trail) {
    const a = Math.max(0, p.life / p.max);
    ctx.fillStyle = `rgba(255, ${160 + Math.floor(60 * a)}, 60, ${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.r * a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, ship, camera, now) {
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);

  // Engine flame while thrusting.
  if (ship.thrusting) {
    const f = 14 + Math.random() * 14;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + f);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + f);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a slim survey ship — needle nose, swept wings, twin tanks.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(5, -6);
  ctx.lineTo(13, 6);
  ctx.lineTo(7, 10);
  ctx.lineTo(3, 6);
  ctx.lineTo(-3, 6);
  ctx.lineTo(-7, 10);
  ctx.lineTo(-13, 6);
  ctx.lineTo(-5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e86ff';
  ctx.fillRect(-2, -12, 4, 8); // cockpit stripe
  ctx.fillStyle = '#c65a2e';
  ctx.fillRect(-7, 4, 3, 6);   // port tank
  ctx.fillRect(4, 4, 3, 6);    // starboard tank
  ctx.restore();

  // Speed streaks when moving fast.
  const sp = speedOf(ship);
  if (sp > 220) {
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 14;
      const len = sp * 0.08;
      ctx.beginPath();
      ctx.moveTo(sx - ship.vx * 0.06 + off, sy - ship.vy * 0.06);
      ctx.lineTo(sx - ship.vx * 0.06 - (ship.vx / sp) * len + off, sy - ship.vy * 0.06 - (ship.vy / sp) * len);
      ctx.stroke();
    }
  }
}

function drawScan(ctx, game, camera, now) {
  const s = game.scanning;
  const body = s.body;
  const sx = body.x - camera.x;
  const sy = body.y - camera.y;
  const prog = s.t / 2.5;
  // Expanding scan ring.
  ctx.strokeStyle = `rgba(123, 228, 149, ${0.9 - prog * 0.5})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, body.r + 10 + prog * 90, 0, Math.PI * 2);
  ctx.stroke();
  // Sweeping arc.
  ctx.strokeStyle = '#7be495';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, body.r + 24, now / 160, now / 160 + Math.PI * 1.2);
  ctx.stroke();
  ctx.fillStyle = '#7be495';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(prog * 100)}%`, sx, sy - body.r - 28);
}

function drawPulse(ctx, game, camera) {
  const last = [...game.found].pop();
  if (!last) return;
  const body = [...game.world.planets, ...game.world.anomalies].find((b) => b.id === last);
  if (!body) return;
  const p = 1 - game.scanPulse;
  ctx.strokeStyle = `rgba(255, 200, 87, ${game.scanPulse * 0.8})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(body.x - camera.x, body.y - camera.y, body.r + 20 + p * 160, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMinimap(ctx, game, camera) {
  const mw = 200;
  const mh = 140;
  const mx = camera.w - mw - 14;
  const my = camera.h - mh - 14;
  const kx = mw / WORLD_WIDTH;
  const ky = mh / WORLD_HEIGHT;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.82)';
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 8);
  ctx.fill();
  ctx.stroke();
  const px = (x) => mx + x * kx;
  const py = (y) => my + y * ky;
  // Star.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(px(game.world.star.x), py(game.world.star.y), 4, 0, Math.PI * 2);
  ctx.fill();
  // Planets: charted green, uncharted pale.
  for (const p of game.world.planets) {
    ctx.fillStyle = game.found.has(p.id) ? '#7be495' : '#dfe9f5';
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of game.world.anomalies) {
    ctx.fillStyle = game.found.has(a.id) ? '#7be495' : '#ffc857';
    ctx.beginPath();
    ctx.arc(px(a.x), py(a.y), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship.
  ctx.fillStyle = '#6fd3ff';
  ctx.beginPath();
  ctx.arc(px(game.ship.x), py(game.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Viewport box.
  ctx.strokeStyle = 'rgba(111, 211, 255, 0.5)';
  ctx.strokeRect(px(camera.x), py(camera.y), camera.w * kx, camera.h * ky);
  ctx.fillStyle = '#8fa6c2';
  ctx.font = '9px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CHART · VERIDIAN REACH', mx + 6, my + 11);
}

function drawStarWarning(ctx, game, camera) {
  if (game.starHeat <= 0) return;
  ctx.fillStyle = 'rgba(255, 80, 60, 0.9)';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ HULL HEAT — PULL AWAY FROM THE STAR', camera.w / 2, 96);
}

function label(ctx, text, x, y, color, size = 12) {
  ctx.fillStyle = color;
  ctx.font = `${size}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
