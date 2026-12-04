// audio.js — all sound is synthesized with WebAudio: no audio files, no
// network. The context only starts after the player's first gesture.

export function createAudio() {
  const audio = { ctx: null, muted: false, thrustNodes: null };

  function ensure() {
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio.ctx = new AC();
    }
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return audio.ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (audio.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  audio.unlock = () => ensure();
  audio.setMuted = (m) => {
    audio.muted = m;
    if (m) audio.stopThrust();
  };
  audio.click = () => tone(660, 0.07, 'square', 0.05);
  audio.scanTick = () => tone(880, 0.06, 'sine', 0.06);
  audio.scanDone = () => { tone(523, 0.12, 'sine', 0.09); tone(784, 0.2, 'sine', 0.09, 0.1); };
  audio.discover = () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.1, i * 0.09));
  };
  audio.alarm = () => { tone(220, 0.25, 'sawtooth', 0.06, 0, 180); tone(220, 0.25, 'sawtooth', 0.06, 0.3, 180); };
  audio.win = () => {
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.09, i * 0.11));
  };

  /** Continuous engine hum while thrusting; call every frame with on/off. */
  audio.setThrust = (on) => {
    if (audio.muted) on = false;
    const ctx = ensure();
    if (!ctx) return;
    if (on && !audio.thrustNodes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      gain.gain.value = 0.045;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start();
      audio.thrustNodes = { osc, gain };
    } else if (!on && audio.thrustNodes) {
      audio.stopThrust();
    }
  };
  audio.stopThrust = () => {
    if (!audio.thrustNodes) return;
    try { audio.thrustNodes.gain.gain.setTargetAtTime(0.0001, audio.ctx.currentTime, 0.03); audio.thrustNodes.osc.stop(audio.ctx.currentTime + 0.15); } catch { /* already stopped */ }
    audio.thrustNodes = null;
  };

  return audio;
}
