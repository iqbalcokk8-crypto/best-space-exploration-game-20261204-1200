// LUMEN DRIFT — tiny synthesized sounds. One job: blips and chimes from a
// WebAudio oscillator, no audio files, silent when the browser says no.
export function createAudio() {
  return { ctx: null, enabled: true };
}

function ensure(audio) {
  if (!audio.enabled) return null;
  try {
    if (!audio.ctx) audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  } catch (err) {
    audio.enabled = false;
    return null;
  }
}

export function blip(audio, freq, dur, type, vol) {
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch (err) { /* sound is decoration; never break the game */ }
}

export function playScan(audio) { blip(audio, 880, 0.25, 'sine', 0.06); blip(audio, 1320, 0.3, 'sine', 0.04); }
export function playPickup(audio) { blip(audio, 660, 0.12, 'triangle', 0.07); }
export function playDiscovery(audio) { blip(audio, 523, 0.2, 'sine', 0.08); blip(audio, 784, 0.3, 'sine', 0.08); blip(audio, 1046, 0.4, 'sine', 0.06); }
export function playAlarm(audio) { blip(audio, 220, 0.3, 'square', 0.05); }
export function playDock(audio) { blip(audio, 440, 0.15, 'triangle', 0.06); blip(audio, 587, 0.2, 'triangle', 0.06); }
