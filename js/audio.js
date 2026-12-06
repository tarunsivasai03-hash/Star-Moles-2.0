/* Star Moles! — sound effects, synthesized live with the Web Audio API.
   No audio files are downloaded. The feeding chime climbs a pentatonic
   scale as the combo grows, so a long streak plays a little melody. */
(() => {
  const NS = (window.StarMoles = window.StarMoles || {});

  let ctx = null;
  let master = null;
  let enabled = true;

  // Browsers only allow audio after a user gesture; call unlock() from one.
  const unlock = () => {
    if (!enabled) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.32;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
    } catch {
      ctx = null;
    }
    return ctx;
  };

  const setEnabled = (on) => {
    enabled = on;
    if (!on && ctx && ctx.state === "running") ctx.suspend();
    if (on) unlock();
  };

  const freq = (semitonesFromC5) => 523.25 * 2 ** (semitonesFromC5 / 12);

  // One enveloped oscillator note.
  const tone = ({ f, type = "sine", at = 0, dur = 0.12, vol = 0.5, slide = null, attack = 0.006 }) => {
    if (!enabled || !unlock()) return;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const PENTA = [0, 2, 4, 7, 9];
  const comboNote = (combo) => {
    const step = Math.min(combo, 14);
    return PENTA[step % 5] + 12 * Math.floor(step / 5);
  };

  const Sound = {
    unlock,
    setEnabled,
    get enabled() { return enabled; },

    pop: () => tone({ f: 330, type: "sine", dur: 0.07, vol: 0.12, slide: 520 }),

    feed: (combo) => {
      const n = comboNote(combo);
      tone({ f: freq(n - 12), type: "triangle", dur: 0.14, vol: 0.4 });
      tone({ f: freq(n), type: "sine", at: 0.05, dur: 0.16, vol: 0.3 });
    },

    king: (combo) => {
      const n = comboNote(combo);
      [0, 4, 7].forEach((s, i) => tone({ f: freq(n - 12 + s), type: "triangle", at: i * 0.05, dur: 0.16, vol: 0.35 }));
    },

    golden: () => {
      [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone({ f: freq(s), type: "sine", at: i * 0.045, dur: 0.22, vol: 0.28 }));
    },

    freeze: () => {
      [24, 19, 28, 24].forEach((s, i) => tone({ f: freq(s), type: "sine", at: i * 0.07, dur: 0.35, vol: 0.18 }));
      tone({ f: 1800, type: "triangle", dur: 0.6, vol: 0.05, slide: 900 });
    },

    wake: () => {
      tone({ f: 180, type: "square", dur: 0.22, vol: 0.18, slide: 70 });
      tone({ f: 120, type: "sawtooth", at: 0.03, dur: 0.2, vol: 0.12, slide: 60 });
    },

    miss: () => tone({ f: 300, type: "triangle", dur: 0.25, vol: 0.18, slide: 150 }),

    whiff: () => tone({ f: 140, type: "sine", dur: 0.08, vol: 0.2, slide: 90 }),

    nap: () => tone({ f: freq(-5), type: "sine", dur: 0.3, vol: 0.12, slide: freq(-10) }),

    levelUp: () => {
      [0, 4, 7, 12].forEach((s, i) => tone({ f: freq(s), type: "square", at: i * 0.08, dur: 0.12, vol: 0.09 }));
    },

    tick: () => tone({ f: 880, type: "square", dur: 0.04, vol: 0.06 }),

    count: () => tone({ f: 440, type: "triangle", dur: 0.12, vol: 0.3 }),

    go: () => tone({ f: 880, type: "triangle", dur: 0.28, vol: 0.35 }),

    click: () => tone({ f: 660, type: "sine", dur: 0.05, vol: 0.12 }),

    achievement: () => {
      [7, 12, 16, 19].forEach((s, i) => tone({ f: freq(s), type: "triangle", at: i * 0.07, dur: 0.2, vol: 0.2 }));
    },

    win: () => {
      const melody = [0, 4, 7, 12, 7, 12, 16];
      melody.forEach((s, i) => tone({ f: freq(s), type: "triangle", at: i * 0.11, dur: 0.22, vol: 0.3 }));
      tone({ f: freq(-12), type: "sine", at: 0.66, dur: 0.6, vol: 0.25 });
    },

    lose: () => {
      [7, 4, 0, -5].forEach((s, i) => tone({ f: freq(s), type: "triangle", at: i * 0.14, dur: 0.24, vol: 0.25 }));
    },
  };

  NS.Sound = Sound;
})();
