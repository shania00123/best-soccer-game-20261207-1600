// Every sound is made in code with WebAudio — a thump, a whistle, a crowd swell
// and a goal horn. Nothing is loaded, nothing is copied: the match brings its own
// noise. Sound starts only after the first gesture (the browser's rule), and M
// mutes it.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock,
    setMuted(value) {
      muted = !!value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    // A boot thumped with the foot: a low sine that drops fast.
    kick(power = 0.5) {
      tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.4, 55);
      noiseBurst(0.05, 0.12, 900);
    },
    // The referee's pea whistle: two short blasts, or one long one at full time.
    whistle(long = false) {
      if (!ensure() || muted) return;
      const blast = (start, dur) => {
        const t = ctx.currentTime + start;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(1980, t + dur / 2);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        gain.gain.setValueAtTime(0.12, t + dur - 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      };
      if (long) {
        blast(0, 0.5);
        blast(0.6, 0.5);
        blast(1.2, 0.9);
      } else {
        blast(0, 0.22);
        blast(0.3, 0.22);
      }
    },
    // The crowd rises: filtered noise that swells, holds, and falls away.
    cheer() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const dur = 2.4;
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        const env = Math.min(1, i / (ctx.sampleRate * 0.25)) * (1 - i / len);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
      cheerNodes = src;
    },
    // A goal horn: three stacked saws that hold, then fall.
    horn() {
      tone(220, 1.1, 'sawtooth', 0.16);
      tone(277, 1.1, 'sawtooth', 0.12);
      tone(330, 1.1, 'sawtooth', 0.12);
    },
    click() {
      tone(880, 0.05, 'triangle', 0.12);
    },
  };
}
