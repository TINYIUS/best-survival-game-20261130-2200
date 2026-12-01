// Every sound in Emberwild is synthesised with the Web Audio API — no audio files.
// The context is created lazily on the first player gesture, and every call is guarded,
// so a browser that refuses audio never breaks the game.
export function createSounds() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Audio is decoration; a failure here must never stop the game.
    }
  }

  function noise(dur, vol, cutoff) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t = c.currentTime;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(t);
    } catch {
      // See tone(): audio never breaks the game.
    }
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
    eat() { tone(300, 0.07, 'square', 0.12, 180); tone(240, 0.09, 'square', 0.1, 150); },
    hurt() { tone(180, 0.22, 'sawtooth', 0.3, 60); noise(0.12, 0.25, 500); },
    swing() { noise(0.12, 0.18, 2400); },
    wolfHit() { tone(320, 0.1, 'square', 0.2, 140); },
    wolfDie() { tone(420, 0.5, 'sawtooth', 0.22, 50); },
    grunt() { tone(110, 0.3, 'sawtooth', 0.2, 70); tone(90, 0.25, 'square', 0.12, 60); },
    growl() { tone(85, 0.7, 'sawtooth', 0.16, 55); },
    build() { noise(0.25, 0.35, 700); tone(220, 0.18, 'triangle', 0.2, 110); },
    cook() { noise(0.4, 0.25, 1600); tone(520, 0.3, 'sine', 0.12, 780); },
    chime() { tone(523, 0.35, 'sine', 0.16); tone(784, 0.5, 'sine', 0.14); },
    nightfall() { tone(392, 0.4, 'sine', 0.14, 330); tone(262, 0.6, 'sine', 0.14, 196); },
    gameOver() { tone(330, 0.5, 'triangle', 0.2, 220); tone(220, 0.9, 'triangle', 0.2, 110); },
  };
}
