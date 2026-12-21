// All sound is synthesised with Web Audio, so there are no audio files to load.
(() => {
  'use strict';
  let ctx = null, master, engine, engineGain, engineFilter, noiseBuf;
  let muted = false, nextNote = 0, step = 0;

  // Browsers only allow sound after a tap or key press
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.6;
      master.connect(ctx.destination);

      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 50;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engine.start();

      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, { type = 'square', vol = 0.12, at = 0, to } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, { vol = 0.3, freq = 900, at = 0 } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'lowpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t);
    s.stop(t + dur);
  }

  const tune = (notes, len, opt) => notes.forEach((n, i) => tone(n, len * 1.6, { ...opt, at: i * len }));

  const sfx = {
    coin: (combo = 0) => {
      const f = 880 * Math.pow(2, Math.min(combo, 12) / 12);
      tone(f, 0.07, { vol: 0.08 });
      tone(f * 1.5, 0.14, { vol: 0.08, at: 0.06 });
    },
    horn: () => {
      for (const f of [392, 494]) {
        tone(f, 0.13, { vol: 0.16 });
        tone(f, 0.26, { vol: 0.16, at: 0.17 });
      }
    },
    carHorn: () => { for (const f of [262, 330]) tone(f, 0.35, { type: 'sawtooth', vol: 0.07 }); },
    bell: () => { for (let i = 0; i < 4; i++) tone(2100, 0.1, { type: 'sine', vol: 0.08, at: i * 0.07 }); },
    crash: () => { noise(0.5, { vol: 0.5 }); tone(180, 0.4, { type: 'sawtooth', vol: 0.2, to: 40 }); },
    quack: () => { for (let i = 0; i < 3; i++) tone(520, 0.1, { type: 'sawtooth', vol: 0.1, at: i * 0.13, to: 300 }); },
    splash: () => noise(0.35, { vol: 0.2, freq: 2600 }),
    power: () => tune([523, 659, 784, 1047], 0.07, { vol: 0.1 }),
    turbo: () => { tone(160, 0.7, { type: 'sawtooth', vol: 0.14, to: 1100 }); noise(0.6, { vol: 0.2, freq: 1800 }); },
    jump: () => tone(280, 0.4, { vol: 0.1, to: 900 }),
    land: () => noise(0.15, { vol: 0.25, freq: 500 }),
    near: () => tone(1250, 0.12, { type: 'triangle', vol: 0.14, to: 1700 }),
    shield: () => tone(900, 0.4, { type: 'triangle', vol: 0.2, to: 220 }),
    siren: (high) => tone(high ? 580 : 435, 0.42, { type: 'triangle', vol: 0.09 }),
    count: () => tone(440, 0.18, { vol: 0.12 }),
    go: () => tone(880, 0.4, { vol: 0.12 }),
    win: () => tune([523, 523, 523, 659, 784, 659, 784, 1047], 0.13, { vol: 0.12 }),
    lose: () => tune([392, 370, 349, 262], 0.22, { type: 'triangle', vol: 0.18 }),
    click: () => tone(660, 0.05, { vol: 0.06 }),
    buy: () => tune([659, 784, 988, 1319], 0.09, { vol: 0.1 }),
    no: () => tone(180, 0.2, { vol: 0.1 }),
  };

  // A cheerful four-chord loop; -1 is a rest
  const LEAD = [
    7, -1, 12, 11, -1, 7, 4, -1, 5, -1, 9, 7, -1, 5, 4, -1,
    4, -1, 9, 7, -1, 4, 0, -1, 2, 4, 5, 7, -1, 11, 7, -1,
  ];
  const BASS = [0, 5, 9, 7];
  const hz = (semi) => 261.63 * Math.pow(2, semi / 12);

  function frame(playing, speed, fast) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engineGain.gain.setTargetAtTime(playing ? 0.055 : 0, t, 0.08);
    engine.frequency.setTargetAtTime(38 + speed * 0.24, t, 0.06);
    engineFilter.frequency.setTargetAtTime(220 + speed * 1.3, t, 0.08);
    if (!playing || muted) { nextNote = 0; return; }
    if (nextNote < t) nextNote = t + 0.05;
    while (nextNote < t + 0.12) {
      const at = nextNote - t;
      const i = step % 32;
      const root = BASS[Math.floor(i / 8)];
      if (i % 2 === 0) tone(hz(root - 24 + (i % 4 ? 12 : 0)), 0.14, { type: 'triangle', vol: 0.13, at });
      if (LEAD[i] >= 0) tone(hz(LEAD[i]), 0.13, { vol: 0.028, at });
      if (i % 4 === 2) noise(0.04, { vol: 0.04, freq: 7000, at });
      nextNote += fast ? 0.105 : 0.14;
      step++;
    }
  }

  function setMuted(m) {
    muted = m;
    if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.02);
  }

  WS.audio = { unlock, sfx, frame, setMuted };
})();
