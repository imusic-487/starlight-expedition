// main.js — boot and the game loop. Owns the canvas, the HUD DOM, the
// title/end overlays and the per-frame wiring between input, game and render.

import { createGame, startExpedition, stepGame, scanCandidate, startScan, pickBody, applyDemo, formatClock } from './game.js';
import { createInput, readControls, consumePresses } from './input.js';
import { createCamera, render } from './render.js';
import { createAudio } from './audio.js';
import { speedOf } from './ship.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const game = createGame();
const camera = createCamera(canvas);

// HUD elements.
const el = (id) => document.getElementById(id);
const fuelBar = el('fuel-bar');
const fuelValue = el('fuel-value');
const surveyBar = el('survey-bar');
const surveyValue = el('survey-value');
const creditsValue = el('credits-value');
const timeValue = el('time-value');
const speedValue = el('speed-value');
const logList = el('log-list');
const targetValue = el('target-value');
const scanBox = el('hud-scan');
const scanBar = el('scan-bar');
const scanValue = el('scan-value');
const banner = el('banner');
const bannerTitle = el('banner-title');
const bannerSub = el('banner-sub');
const overlay = el('overlay');
const endScreen = el('end-screen');
const statusLine = el('status');

// Fit the canvas to its display size (the screenshots are 1280x800).
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(640, Math.round(rect.width));
  const h = Math.max(480, Math.round(rect.height));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    camera.w = w;
    camera.h = h;
  }
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Demo staging for screenshots (?demo=cruise|scan|win). Same code path as
// playing; it only sets the opening state.
const demo = new URLSearchParams(location.search).get('demo');
if (demo && demo !== 'title') {
  applyDemo(game, demo);
  overlay.classList.add('hidden');
  if (game.phase === 'won') showEndScreen();
}
if (demo === 'title') {
  // Title screen over a live starfield: keep the world rendering behind it.
  game.phase = 'title';
}

let last = performance.now();
let shownLogCount = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const presses = consumePresses(input);
  const controls = readControls(input);

  if (presses.mute) {
    audio.setMuted(!audio.muted);
    addStatus(audio.muted ? 'Sound muted.' : 'Sound on.');
  }

  // Title screen: any key or click launches.
  if (game.phase === 'title') {
    if (presses.confirm || presses.anyKey || input.click) {
      audio.unlock();
      audio.click();
      startExpedition(game);
      overlay.classList.add('hidden');
      input.click = null;
    }
    camera.follow(game.ship.x, game.ship.y);
    render(ctx, game, camera, now);
    requestAnimationFrame(frame);
    return;
  }

  // End screens: R or Enter flies again.
  if (game.phase === 'won' || game.phase === 'lost') {
    if (presses.restart || presses.confirm) restart();
    audio.setThrust(false);
    syncHud();
    render(ctx, game, camera, now);
    requestAnimationFrame(frame);
    return;
  }

  // Pause.
  if (presses.pause) {
    game.phase = game.phase === 'paused' ? 'playing' : 'paused';
    addStatus(game.phase === 'paused' ? 'Paused.' : 'Resumed.');
  }
  if (presses.restart) restart();

  if (game.phase === 'playing') {
    // Click a body to set (or clear) the nav target.
    if (input.click) {
      const wx = input.click.x + camera.x;
      const wy = input.click.y + camera.y;
      const body = pickBody(game, wx, wy);
      if (body) {
        game.target = body;
        audio.click();
        addStatus(`Nav target set: ${body.name}.`);
      } else if (game.target) {
        game.target = null;
      }
      input.click = null;
    }

    // Scan when the player asks and something is in range.
    if (presses.scan && !game.scanning) {
      const body = scanCandidate(game);
      if (body) {
        if (startScan(game, body)) {
          audio.scanTick();
          addStatus(`Scanning ${body.name}…`);
        } else {
          addStatus('Not enough fuel to run the scanner.');
        }
      } else {
        addStatus('Nothing to scan in range. Fly closer to a planet or anomaly.');
      }
    }

    const events = stepGame(game, controls, dt);
    for (const e of events) playEvent(e);
    audio.setThrust(game.ship.thrusting);

    if (game.phase === 'won' || game.phase === 'lost') showEndScreen();
  } else {
    audio.setThrust(false);
  }

  camera.follow(game.ship.x, game.ship.y);
  render(ctx, game, camera, now);
  syncHud();
  requestAnimationFrame(frame);
}

function playEvent(e) {
  if (e === 'scanTick') audio.scanTick();
  else if (e === 'scanDone') audio.scanDone();
  else if (e === 'discover') audio.discover();
  else if (e === 'alarm') audio.alarm();
  else if (e === 'win') audio.win();
}

function restart() {
  startExpedition(game);
  endScreen.classList.add('hidden');
  overlay.classList.add('hidden');
  shownLogCount = 0;
  logList.innerHTML = '';
  addStatus('Expedition launched.');
}

function showEndScreen() {
  const won = game.phase === 'won';
  el('end-kicker').textContent = won ? 'EXPEDITION COMPLETE' : 'EXPEDITION ENDED';
  el('end-title').textContent = won ? 'REACH CHARTED' : 'THE REACH KEEPS ITS SECRETS';
  el('end-story').textContent = game.endReason;
  el('end-survey').textContent = `${game.surveyed}%`;
  el('end-found').textContent = `${game.found.size} / 10`;
  el('end-credits').textContent = String(game.credits);
  el('end-fuel').textContent = String(Math.round(game.fuel));
  el('end-time').textContent = formatClock(game.timeLeft);
  endScreen.classList.remove('hidden');
  addStatus(won ? 'Expedition complete: the Reach is charted.' : 'Expedition ended.');
}

function syncHud() {
  fuelBar.style.width = `${game.fuel}%`;
  fuelBar.classList.toggle('low', game.fuel <= 20);
  fuelValue.textContent = String(Math.round(game.fuel));
  surveyBar.style.width = `${game.surveyed}%`;
  surveyValue.textContent = `${game.surveyed}%`;
  creditsValue.textContent = String(game.credits);
  timeValue.textContent = formatClock(game.timeLeft);
  timeValue.style.color = game.timeLeft <= 60 ? '#ff6b6b' : '';
  speedValue.textContent = String(Math.round(speedOf(game.ship)));

  targetValue.textContent = game.target
    ? `${game.target.name} · ${Math.round(Math.hypot(game.target.x - game.ship.x, game.target.y - game.ship.y))} km`
    : '— none —';

  if (game.scanning) {
    scanBox.classList.remove('hidden');
    const prog = Math.min(1, game.scanning.t / 2.5);
    scanBar.style.width = `${Math.round(prog * 100)}%`;
    scanValue.textContent = `${game.scanning.body.name} — ${Math.round(prog * 100)}%`;
  } else {
    scanBox.classList.add('hidden');
  }

  if (game.banner) {
    banner.classList.remove('hidden');
    bannerTitle.textContent = game.banner.title;
    bannerSub.textContent = game.banner.sub;
  } else {
    banner.classList.add('hidden');
  }

  // Append only new log entries to the DOM list.
  while (shownLogCount < game.log.length) {
    const entry = game.log[shownLogCount];
    const li = document.createElement('li');
    if (entry.anomaly) li.classList.add('anomaly');
    const title = document.createElement('b');
    title.textContent = entry.title;
    const clock = document.createElement('span');
    clock.className = 'lt';
    clock.textContent = `T-${entry.clock}`;
    li.append(title, document.createTextNode(` — ${entry.text}`), clock);
    logList.append(li);
    shownLogCount++;
  }
  while (logList.children.length > 7) logList.removeChild(logList.firstChild);
}

function addStatus(text) {
  statusLine.textContent = text;
}

el('launch-btn').addEventListener('click', () => {
  audio.unlock();
  audio.click();
  startExpedition(game);
  overlay.classList.add('hidden');
});
el('again-btn').addEventListener('click', restart);

requestAnimationFrame(frame);
