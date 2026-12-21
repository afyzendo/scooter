// Level definitions and the generator that fills a level with traffic and pickups.
// Distances are in world units; x = 0 is the middle of the road.
(() => {
  'use strict';

  const ROAD = {
    half: 160,                    // edge of the asphalt
    lanes: [-84, -28, 28, 84],    // car lanes: 0,1 oncoming, 2,3 our direction
    bikes: [-136, 136],           // red cycle paths: left oncoming, right our direction
    limit: 186,                   // how far into the verge you can ride
  };

  // `walk`: paved footpath next to the road. `near` / `far`: scenery (see draw.js).
  const THEMES = {
    wijk: { ground: '#7cc35a', ground2: '#73b952', road: '#565b66', walk: '#cfc8ba', near: ['tree', 'bush', 'lamp', 'bush', 'tree'], far: ['house', 'house', 'tree', 'house', 'pool'] },
    dorp: { ground: '#8bc862', ground2: '#81be59', road: '#5b5a62', walk: '#d8bfa4', near: ['bush', 'tree', 'bench', 'lamp'], far: ['house', 'tree', 'house', 'tree', 'sheep'] },
    bollen: { ground: '#6fb24c', ground2: '#68a946', road: '#5a5f69', near: [], far: ['', '', '', '', '', '', 'windmill'], stripes: ['#ff4d6d', '#ffd23f', '#ff8fd2', '#ff7b1c', '#b06cf0', '#fff3f7'] },
    polder: { ground: '#93cc5c', ground2: '#89c253', road: '#62666e', ditch: '#5bb8dd', near: ['', 'reed', '', 'reed'], far: ['cow', '', 'cow', 'windmill', 'sheep', 'hay'] },
    stad: { ground: '#b3aca2', ground2: '#aaa399', road: '#4a4e59', walk: '#d3ccc0', near: ['lamp', 'tree', 'bench', ''], far: ['flat', 'flat', 'house', 'flat'] },
    strand: { ground: '#f3dc9c', ground2: '#edd491', road: '#6a6b72', near: ['', 'shell', 'grass', ''], far: ['parasol', 'towel', '', 'parasol', 'castle'], sea: '#3fb6d9' },
    bos: { ground: '#8a9a45', ground2: '#81903e', road: '#55575c', near: ['autumn', 'bush', 'pine', 'mushroom'], far: ['pine', 'autumn', 'pine', 'autumn', 'tree'] },
    regen: { ground: '#5f8a5c', ground2: '#588254', road: '#3f4552', walk: '#98a0a5', near: ['lamp', 'tree', '', 'bush'], far: ['house', 'flat', 'tree', 'house'], weather: 'rain' },
    nacht: { ground: '#4f7f52', ground2: '#49774c', road: '#454a59', walk: '#a59fae', near: ['lamp', '', 'tree', ''], far: ['flat', 'tent', 'house', 'tent'], night: true },
    winter: { ground: '#eef5fb', ground2: '#e2edf6', road: '#6c7685', walk: '#d3deea', near: ['snowpine', '', 'snowman', ''], far: ['snowpine', 'house', 'snowpine', 'snowman'], weather: 'snow' },
  };

  const LEVELS = [
    { theme: 'wijk', to: 'School', name: 'Naar school', text: 'De bel gaat zo. Rijd rustig door de wijk!' },
    { theme: 'dorp', to: 'Bakker', name: 'Naar de bakker', text: 'Haal warme broodjes. Pas op voor overstekende eendjes!' },
    { theme: 'bollen', to: 'Opa & oma', name: 'Naar opa en oma', text: 'Dwars door de bollenvelden. Let op de plassen!' },
    {
      theme: 'polder', to: 'Elin', name: 'Naar Elin', text: 'Elin wacht op je! Pas op voor snelle fatbikes en wandelende opa\'s en oma\'s.',
      done: 'Je bent bij Elin!', friend: true,
      fatbikes: 6,        // this many of the bicycles are fatbikes
      grandparents: 5,    // couples out for a walk, on top of the other traffic
    },
    { theme: 'stad', to: 'Stadion', name: 'Naar de wedstrijd', text: 'Druk in de stad: auto\'s wisselen hier van baan!' },
    { theme: 'strand', to: 'Strand', name: 'Naar het strand', text: 'Iedereen wil naar zee. Fietsers steken zomaar over!' },
    { theme: 'bos', to: 'Boshut', name: 'Naar de boshut', text: 'Herfst in het bos. Spring over het verkeer heen!' },
    { theme: 'regen', to: 'Bioscoop', name: 'Naar de bioscoop', text: 'Het regent pijpenstelen. De plassen zijn glad!' },
    { theme: 'nacht', to: 'Kermis', name: 'Naar de kermis', text: 'Licht aan! In het donker zie je minder.' },
    { theme: 'winter', to: 'IJsbaan', name: 'Naar de ijsbaan', text: 'Sneeuw, ijs en heel veel verkeer. Kun jij dit?' },
  ];

  // Every level has strictly more cars and more bicycles than the one before.
  // After level 10 the routes repeat, busier each time.
  function config(n) {
    const base = LEVELS[(n - 1) % LEVELS.length];
    const extra = n > LEVELS.length;
    const cruise = Math.min(390, 225 + 15 * (n - 1));
    const seconds = Math.min(85, 42 + 2 * (n - 1));
    return {
      n,
      ...base,
      text: extra ? 'Dezelfde weg, maar nog veel meer verkeer!' : base.text,
      look: THEMES[base.theme],
      cars: 12 + 5 * (n - 1),
      bikes: 8 + 3 * (n - 1),
      cruise,
      // Police chases: where they start (part of the route), how fast and how long
      chases: n < 4 ? [0.4] : n < 9 ? [0.25, 0.65] : [0.18, 0.45, 0.72],
      copSpeed: Math.min(1.2, 1.09 + 0.01 * n),   // 1 = your normal speed, gas = 1.3
      chaseTime: Math.min(13, 8 + 0.5 * n),
      length: Math.round(cruise * seconds),
      seconds,
    };
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Seeded, so a level is the same every time and you can get better at it.
  function generate(cfg) {
    const r = rng(cfg.n * 7919 + 13);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const { n, length: L } = cfg;

    const carTypes = ['car', 'car', 'car'];
    if (n >= 2) carTypes.push('van', 'taxi');
    if (n >= 3) carTypes.push('ice');
    if (n >= 4) carTypes.push('police');
    if (n >= 5) carTypes.push('bus');
    if (cfg.theme === 'polder' || cfg.theme === 'bollen') carTypes.push('tractor', 'tractor', 'tractor');
    const bikeTypes = ['bike', 'bike', 'kid'];
    if (n >= 2) bikeTypes.push('oma');
    if (n >= 3) bikeTypes.push('cargo');
    if (n >= 4) bikeTypes.push('racer');

    const traffic = [];
    const spread = (count, fn) => {
      const from = 250, to = L - 1100;
      for (let i = 0; i < count; i++) {
        traffic.push({ d: from + ((i + r()) / count) * (to - from), ...fn() });
      }
    };
    spread(cfg.cars, () => {
      const same = r() < 0.55;
      return {
        kind: 'car', type: pick(carTypes), dir: same ? 1 : -1,
        lane: (same ? 2 : 0) + (r() < 0.5 ? 0 : 1),
        change: n >= 5 && r() < 0.35, hue: Math.floor(r() * 99), v: r(),
      };
    });
    spread(cfg.bikes, () => {
      const same = r() < 0.6;
      const cross = n >= 6 && r() < 0.18;
      return {
        kind: 'bike', type: cross ? 'bike' : pick(bikeTypes), dir: same ? 1 : -1, cross,
        wobble: !cross && n >= 4 && r() < 0.4 ? 16 : 3, hue: Math.floor(r() * 99), v: r(),
      };
    });
    if (cfg.fatbikes) {
      const plain = traffic.filter((s) => s.kind === 'bike' && !s.cross);
      const count = Math.min(cfg.fatbikes, plain.length);
      for (let i = 0; i < count; i++) plain[Math.floor(((i + 0.5) * plain.length) / count)].type = 'fatbike';
    }
    if (cfg.grandparents) {
      let i = 0;
      spread(cfg.grandparents, () => ({
        kind: 'bike', type: 'grandparents', dir: r() < 0.6 ? 1 : -1, cross: i++ % 2 === 0, wobble: 0, hue: i, v: r(),
      }));
    }
    traffic.sort((a, b) => a.d - b.d);

    // Things that lie on the road
    const items = [];
    const lanes = [...ROAD.lanes, 136];
    const coin = (x, y) => items.push({ kind: 'coin', x, y });
    let y = 480, x = 28, k = 0;
    while (y < L - 420) {
      const mod = k % 6;
      if (mod === 3 && n >= 2) {
        // Ramp with coins to grab in the air
        const rx = pick(ROAD.lanes.slice(1));
        items.push({ kind: 'ramp', x: rx, y });
        for (let i = 0; i < 6; i++) coin(rx, y + 70 + i * 34);
        y += 420;
      } else if (mod === 1 || mod === 4) {
        const kinds = ['turbo', 'helm', 'magneet', 'turbo'];
        if (k > 6) kinds.push('hart', 'hart');
        items.push({ kind: pick(kinds), x: pick(lanes), y });
        y += 190;
      } else {
        const to = pick(lanes);
        const count = 7 + Math.floor(r() * 4);
        const wave = r() < 0.35;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const e = t * t * (3 - 2 * t);
          coin(wave ? x + Math.sin(t * Math.PI * 2) * 24 : x + (to - x) * e, y + i * 36);
        }
        if (!wave) x = to;
        y += count * 36 + 130;
      }
      if (n >= 3 && r() < (cfg.look.weather ? 0.75 : 0.3)) {
        items.push({ kind: cfg.look.weather === 'snow' ? 'ice' : 'puddle', x: pick(lanes), y: y - 50, rot: r() * 3 });
      }
      if (n >= 2 && mod === 5) {
        items.push({ kind: 'ducks', x: r() < 0.5 ? -200 : 200, y: y + 40 });
        y += 130;
      }
      k++;
    }
    return { traffic, items, coins: items.filter((i) => i.kind === 'coin').length };
  }

  const SCOOTERS = [
    { id: 'rood', name: 'Rode Raket', price: 0, body: '#e63946', dark: '#a81f2d', helmet: '#ffffff', stripe: '#e63946' },
    { id: 'blauw', name: 'Blauwe Bliksem', price: 60, body: '#2f7de1', dark: '#1a4f9c', helmet: '#ffd23f', stripe: '#2f7de1' },
    { id: 'groen', name: 'Groene Kikker', price: 120, body: '#43c04b', dark: '#25812e', helmet: '#43c04b', stripe: '#ffffff' },
    { id: 'oranje', name: 'Oranje Leeuw', price: 200, body: '#ff8a1f', dark: '#c55d00', helmet: '#ff8a1f', stripe: '#ffffff' },
    { id: 'zwart', name: 'Zwarte Panter', price: 300, body: '#2b2d38', dark: '#111219', helmet: '#2b2d38', stripe: '#ff3b4e' },
    { id: 'koe', name: 'Boe-scooter', price: 400, body: '#ffffff', dark: '#b9bec9', helmet: '#ffffff', stripe: '#ff9fbd', pattern: 'cow' },
    { id: 'regenboog', name: 'Regenboog', price: 550, body: '#ff4d6d', dark: '#7a3fd1', helmet: '#ffffff', stripe: '#7a3fd1', pattern: 'rainbow' },
    { id: 'goud', name: 'Gouden Wiebe', price: 800, body: '#ffc928', dark: '#b97f00', helmet: '#ffc928', stripe: '#ffffff', pattern: 'gold' },
  ];

  window.WS = { ROAD, THEMES, LEVELS, SCOOTERS, config, generate, rng };
})();
