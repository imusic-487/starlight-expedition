// input.js — keyboard and mouse. Keys are tracked as a live set so holding
// thrust while turning works; clicks are converted to world coordinates by the
// caller, which owns the camera.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    click: null,          // { x, y } in canvas pixels, consumed by main.js
    anyKeyPressed: false, // set on any keydown, used to start from the title
  };

  const KEYMAP = {
    KeyW: 'thrust', ArrowUp: 'thrust',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyS: 'brake', ArrowDown: 'brake',
    KeyE: 'scan',
    KeyP: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'confirm',
    Space: 'confirm',
    Escape: 'pause',
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (action) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    input.anyKeyPressed = true;
    if (action === 'scan') input.scanPressed = true;
    if (action === 'pause') input.pausePressed = true;
    if (action === 'restart') input.restartPressed = true;
    if (action === 'confirm') input.confirmPressed = true;
    if (action === 'mute') input.mutePressed = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  return input;
}

/** The frame's control state, read fresh each tick. */
export function readControls(input) {
  const k = input.keys;
  return {
    thrust: k.has('KeyW') || k.has('ArrowUp'),
    turn: (k.has('KeyA') || k.has('ArrowLeft') ? -1 : 0) + (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0),
    brake: k.has('KeyS') || k.has('ArrowDown'),
  };
}

/** One-shot flags, cleared after the frame reads them. */
export function consumePresses(input) {
  const out = {
    scan: !!input.scanPressed,
    pause: !!input.pausePressed,
    restart: !!input.restartPressed,
    confirm: !!input.confirmPressed,
    mute: !!input.mutePressed,
    anyKey: input.anyKeyPressed,
  };
  input.scanPressed = false;
  input.pausePressed = false;
  input.restartPressed = false;
  input.confirmPressed = false;
  input.mutePressed = false;
  input.anyKeyPressed = false;
  return out;
}
