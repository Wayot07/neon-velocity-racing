// Synthesised sound only: no audio files. A tiny WebAudio engine hum whose
// pitch follows speed, plus beeps, chimes and a bass pulse loop. Everything is
// guarded so a browser without audio (or a headless run) never breaks the game.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let musicTimer = null;
  let muted = false;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass, gain follows speed.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 28;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looped noise through a bandpass.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(master);
      noise.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, duration, type, volume, when = 0) {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + when;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    } catch { /* sound is decoration, never fatal */ }
  }

  // A minimal bass pulse loop: a driving minor-key line under the race.
  const BASS = [55, 0, 55, 0, 65.41, 0, 55, 0, 49, 0, 49, 0, 58.27, 0, 73.42, 0];
  function startMusic() {
    if (!ctx || musicTimer !== null) return;
    musicTimer = setInterval(() => {
      if (muted || !ctx) return;
      const note = BASS[musicStep % BASS.length];
      musicStep += 1;
      if (note > 0) tone(note, 0.22, 'triangle', 0.11);
      if (musicStep % 4 === 2) tone(880, 0.05, 'square', 0.02);
    }, 190);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    /** Call from a user gesture (start / click): creates the context. */
    unlock() {
      if (ensure()) {
        resume();
        startMusic();
      }
    },
    setMuted(value) {
      muted = value;
      if (master && ctx) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    /** Continuous engine + skid levels, called every frame while racing. */
    drive(speedRatio, boosting, skidding, racing) {
      if (!ctx || muted) return;
      try {
        const t = ctx.currentTime;
        engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0.02, t, 0.08);
        const pitch = 52 + speedRatio * 190 + (boosting ? 60 : 0);
        engineOsc.frequency.setTargetAtTime(pitch, t, 0.06);
        engineOsc2.frequency.setTargetAtTime(pitch / 2, t, 0.06);
        skidGain.gain.setTargetAtTime(skidding && speedRatio > 0.15 ? 0.06 : 0, t, 0.05);
      } catch { /* ignore */ }
    },
    countBeep(final) {
      if (ensure()) tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14);
    },
    pickup() {
      if (!ensure()) return;
      tone(660, 0.12, 'sine', 0.16);
      tone(990, 0.18, 'sine', 0.16, 0.08);
    },
    checkpoint() {
      if (!ensure()) return;
      tone(523.25, 0.12, 'triangle', 0.15);
      tone(783.99, 0.2, 'triangle', 0.15, 0.09);
    },
    bump() {
      if (!ensure()) return;
      tone(110, 0.22, 'sawtooth', 0.2);
      tone(70, 0.3, 'square', 0.14, 0.02);
    },
    boost() {
      if (!ensure()) return;
      tone(220, 0.5, 'sawtooth', 0.1);
      tone(440, 0.4, 'sawtooth', 0.08, 0.1);
    },
    fanfare() {
      if (!ensure()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      notes.forEach((freq, i) => tone(freq, 0.32, 'triangle', 0.16, i * 0.14));
      stopMusic();
    },
    stopMusic,
  };
}
