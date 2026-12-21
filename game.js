// Game rules, input and menus.
(() => {
  'use strict';
  const { ROAD, SCOOTERS, LEVELS, THEMES, config, generate, audio, draw } = WS;
  const { sfx } = audio;

  const SAVE_KEY = 'wiebe-scooter.save';
  const HEARTS = 3;
  const PW = 8, PL = 21;         // half width / length of the scooter's hit box
  const TURBO_TIME = 4, MAGNET_TIME = 9;
  const DIRECT = 1.25;           // how far the scooter moves per finger movement

  const TIPS = [
    'Toeter naar fietsers en auto\'s voor je: dan gaan ze aan de kant.',
    'Rem af als het druk wordt. Dat is niet laf, dat is slim!',
    'In het gras rijd je langzamer, maar je kunt er wel uitwijken.',
    'Met turbo kan niemand je raken, ook de politie niet.',
    'Zit de politie achter je aan? Geef gas en slalom tussen het verkeer door!',
    'Politieauto\'s zijn breed. Jij past met je scooter overal tussendoor!',
    'Kijk ver vooruit, dan zie je op tijd wat er aankomt.',
    'De linkerkant is voor tegenliggers. Rechts rijden is veiliger!',
    'Altijd een helm op. Een gouden helm-bel vangt een botsing op!',
  ];

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const overlay = $('overlay');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Saved progress ----------
  const save = { unlocked: 1, stars: {}, best: {}, coins: 0, owned: ['rood'], scooter: 'rood', muted: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch { /* start fresh */ }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
  }
  const myScooter = () => SCOOTERS.find((s) => s.id === save.scooter) || SCOOTERS[0];

  // ---------- State ----------
  const view = { w: 460, h: 800, scale: 1, dpr: 1, anchor: 0.74 };
  let state = 'menu';            // menu | intro | count | play | finish | crash | paused | over | done
  let resumeState = 'play';
  let cfg = config(Math.max(1, save.unlocked));
  let data = null;               // generated traffic and items
  let g = null;                  // everything the renderer needs
  let stats = null;
  let stateTime = 0, lastCount = 0;
  const input = { left: false, right: false, gas: false, brake: false, drag: null };

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toward = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

  function newWorld(c) {
    return {
      dist: 0, t: g ? g.t : 0, speed: 0, shake: 0, look: c.look, length: c.length, to: c.to, friend: c.friend,
      cop: null, items: [], vehicles: [], particles: [], floats: [], scooter: myScooter(),
      player: { x: 28, vx: 0, lean: 0, target: null, air: 0, airTotal: 1, inv: 0, turbo: 0, magnet: 0, shield: false, slip: 0, spin: 0 },
    };
  }

  function startLevel(n) {
    cfg = config(n);
    data = generate(cfg);
    g = newWorld(cfg);
    g.items = data.items.map((i) => ({ ...i }));
    data.queue = data.traffic.slice();
    data.waiting = [];
    data.chases = cfg.chases.map((f) => f * cfg.length);
    stats = { hearts: HEARTS, coins: 0, points: 0, dodged: 0, near: 0, escaped: 0, hits: 0, combo: 0, comboT: 0, nearCombo: 0, nearT: 0, time: 0, horn: 0 };
    input.drag = null;
    audio.unlock();
    setState('count');
    lastCount = 4;
    hud();
  }

  function setState(s) {
    state = s;
    stateTime = 0;
    document.body.dataset.state = s;
    if (s === 'count' || s === 'play') { overlay.hidden = true; overlay.innerHTML = ''; }
  }

  // ---------- Effects ----------
  function burst(x, y, n, make) { for (let i = 0; i < n; i++) g.particles.push({ x, y, vx: 0, vy: 0, life: 0.6, fade: 0.4, r: 3, ...make(i) }); }
  function float(txt, x, y, color = '#fff', size = 20) { g.floats.push({ txt, x, y, color, size, up: 30, life: 1.1 }); }
  function sparkle(x, y, color) {
    burst(x, y, 7, () => ({ vx: rand(-90, 90), vy: rand(-60, 120) + g.speed * 0.5, color, shape: 'star', life: 0.45, r: rand(2, 4) }));
  }
  function confetti() {
    burst(g.player.x, g.dist, 14, () => ({
      x: rand(-180, 180), y: g.dist + rand(200, 560), vx: rand(-40, 40), vy: rand(-150, 20), vr: rand(-8, 8), rot: rand(0, 6),
      color: pick(g.friend ? ['#ff4d6d', '#ff8fb8', '#ff3b6b', '#fff'] : ['#ff4d6d', '#ffd23f', '#43c04b', '#2f7de1', '#ff8a1f', '#fff']), shape: g.friend ? 'heart' : 'rect', r: rand(4, 7), life: 1.8,
    }));
  }

  // ---------- Traffic ----------
  // Cars sit a bit left or right in their lane, so you can't just ride between two lanes
  const offset = (s) => (s.v * 34 % 2 - 1) * (56 - draw.SIZE[s.type][0]) * 0.45;
  const laneX = (s) => (s.kind === 'bike' ? ROAD.bikes[s.dir > 0 ? 1 : 0] : ROAD.lanes[s.lane] + offset(s));
  function half(v) {
    const [w, l] = draw.SIZE[v.type];
    return v.cross ? [l / 2, w / 2] : [w / 2, l / 2];
  }
  const ahead = () => view.h * view.anchor;

  function trySpawn(s) {
    const [w, l] = draw.SIZE[s.type];
    const y = g.dist + ahead() + l / 2 + 30;
    if (s.cross) {
      const side = s.dir > 0 ? 1 : -1;
      // Grandparents walk slowly, so they are already partly across
      const slow = s.type === 'grandparents';
      const x = side * (slow ? 70 + s.v * 100 : 215), pace = slow ? 26 + s.v * 10 : 55 + s.v * 35;
      g.vehicles.push({ ...s, x, y: y - (slow ? 0 : 40), vx: -side * pace, speed: 0, minGap: 99 });
      return true;
    }
    const x = laneX(s);
    if (g.vehicles.some((v) => Math.abs(v.x - x) < w && Math.abs(v.y - y) < half(v)[1] + l / 2 + 26)) return false;
    let f;
    if (s.kind === 'car') f = s.type === 'tractor' ? 0.3 : (s.dir > 0 ? 0.5 : 0.38) + s.v * 0.12;
    else f = s.type === 'grandparents' ? 0.09 : s.type === 'fatbike' ? 0.6 : s.type === 'racer' ? 0.5 : 0.28 + s.v * 0.1;
    const cruise = f * cfg.cruise;
    g.vehicles.push({ ...s, x, base: x, y, cruise, speed: cruise, minGap: 99, phase: s.v * 6 });
    return true;
  }

  function spawnTraffic() {
    while (data.queue.length && data.queue[0].d <= g.dist) data.waiting.push(data.queue.shift());
    data.waiting = data.waiting.filter((s) => {
      if (trySpawn(s)) return false;
      if (s.kind === 'car') {            // lane is full: try the one next to it
        s.lane ^= 1;
        if (trySpawn(s)) return false;
      }
      return true;
    });
  }

  function laneFree(v, x) {
    const p = g.player;
    if (Math.abs(p.x - x) < 28 && Math.abs(g.dist - v.y) < 75) return false;
    return !g.vehicles.some((o) => o !== v && Math.abs(o.x - x) < 30 && Math.abs(o.y - v.y) < half(o)[1] + half(v)[1] + 24);
  }
  function changeLane(v) {
    const x = ROAD.lanes[v.lane ^ 1] + offset(v);
    if (!laneFree(v, x)) return false;
    v.lane ^= 1;
    v.blink = Math.sign(x - v.base);
    v.wait = v.dir < 0 ? 0.35 : 0.6;
    v.goal = x;
    return true;
  }

  function updateTraffic(dt) {
    const p = g.player;
    for (const v of g.vehicles) {
      if (v.sayT > 0 && (v.sayT -= dt) <= 0) v.say = null;
      if (v.pushed) {                    // hopped aside for the turbo scooter
        v.x += v.pushed * 420 * dt;
        v.y += v.speed * v.dir * dt;
        v.turn = (v.turn || 0) + v.pushed * dt * 2;
        continue;
      }
      if (v.cross) { v.x += v.vx * dt; continue; }

      // keep distance from whatever is in front, including the player
      const [vw, vl] = half(v);
      let limit = v.cruise;
      for (const o of g.vehicles) {
        if (o === v || o.pushed) continue;
        const [ow, ol] = half(o);
        if (Math.abs(o.x - v.x) > vw + ow - 2) continue;
        const gap = (o.y - v.y) * v.dir - vl - ol;
        if (gap > -10 && gap < 60) limit = Math.min(limit, o.cross ? 0 : o.dir === v.dir ? Math.max(0, o.speed * (gap < 25 ? 0.7 : 1)) : v.cruise);
      }
      if (v.dir > 0 && p.air <= 0 && Math.abs(p.x - v.x) < vw + PW + 2) {
        const gap = g.dist - v.y - vl - PL;
        if (gap > -8 && gap < 70) limit = Math.min(limit, g.speed * (gap < 30 ? 0.8 : 1));
      }
      v.speed = toward(v.speed, limit, dt * 320);
      v.y += v.speed * v.dir * dt;

      if (v.kind === 'bike') {
        if (v.aside) v.base = toward(v.base, v.aside, dt * 70);
        v.x = v.base + Math.sin(g.t * 2.1 + v.phase) * (v.aside ? 3 : v.wobble);
      } else {
        const dy = v.y - g.dist;
        // Oncoming cars close in fast, so they never swerve into the lane you're in
        const intoYou = v.dir < 0 && Math.abs(ROAD.lanes[v.lane ^ 1] - p.x) < 50;
        if (v.change && dy > (v.dir < 0 ? 330 : 180) && dy < (v.dir < 0 ? 620 : 430) && !intoYou && changeLane(v)) v.change = false;
        if (v.goal !== undefined) {
          if ((v.wait -= dt) <= 0) {
            v.base = toward(v.base, v.goal, dt * (v.dir < 0 ? 110 : 75));
            v.turn = Math.sign(v.goal - v.base) * 0.16 * v.dir;
            if (v.base === v.goal) { v.goal = undefined; v.blink = 0; v.turn = 0; }
          }
          v.x = v.base;
        }
      }
    }
    g.vehicles = g.vehicles.filter((v) => v.y > g.dist - 420 && v.y < g.dist + ahead() + 420 && Math.abs(v.x) < 420);
  }

  // ---------- Police chase ----------
  function endChase(c) { c.leaving = true; c.chase = false; }

  function updateChase(dt) {
    const p = g.player, below = view.h * (1 - view.anchor);
    if (state === 'play' && !g.cop && data.chases.length && g.dist >= data.chases[0]) {
      data.chases.shift();
      g.cop = {
        kind: 'car', type: 'police', chase: true, dir: 1, hue: 0, x: clamp(p.x, -110, 110), y: g.dist - below - 40,
        speed: cfg.cruise * 1.5, left: cfg.chaseTime, siren: 0,
      };
      say(g.cop, 'Stop! Politie!');
      float('Politie! Geef gas!', p.x, g.dist + 70, '#8ec5ff', 25);
    }
    const c = g.cop;
    if (!c) return;
    if (c.sayT > 0 && (c.sayT -= dt) <= 0) c.say = null;

    if (c.leaving || state !== 'play') {
      c.speed = toward(c.speed, 0, dt * 260);
      c.turn = 0;
    } else {
      if ((c.siren -= dt) <= 0) { c.siren = 0.45; c.high = !c.high; sfx.siren(c.high); }
      const [cw, cl] = half(c);
      const gap = g.dist - c.y - cl - PL;
      // It closes in quickly from afar, then creeps up on you
      let want = cfg.cruise * (gap > 190 ? 1.5 : cfg.copSpeed);
      if (p.inv > 0 && gap < 80) want = Math.min(want, g.speed * 0.9);   // a fair chance after a crash
      let tx = p.x;
      for (const v of g.vehicles) {
        if (v.pushed) continue;
        const [vw, vl] = half(v);
        const dx = v.x - c.x, dy = v.y - c.y - cl - vl;
        if (dy > 110 || dy < -2 * cl || v.y > g.dist || Math.abs(dx) > cw + vw + 4) continue;
        tx = v.x + (dx > 0 ? -1 : 1) * (cw + vw + 12);                   // try to steer around it
        if (dy < 0 && Math.abs(dx) < cw + vw - 5) {                      // bump: costs a lot of speed
          v.pushed = dx > 0 ? 1 : -1;
          say(v, pick(['Hop!', 'Hé!', 'Zo hé!']));
          c.speed *= 0.45;
          sfx.land();
        }
      }
      c.speed = toward(c.speed, want, dt * (want < c.speed ? 420 : 230));
      const vx = clamp((clamp(tx, -140, 140) - c.x) * 4, -150, 150);
      c.x += vx * dt;
      c.turn = (vx / 150) * 0.18;
      c.left -= dt;
      if (Math.abs(p.x - c.x) < cw + PW - 3 && Math.abs(g.dist - c.y) < cl + PL - 3 && p.air <= 0 && p.inv <= 0 && p.turbo <= 0) {
        endChase(c);
        crash(c);
      } else if (c.left <= 0 || (gap > 380 && c.near)) {
        endChase(c);
        stats.escaped++;
        score(200);
        say(c, pick(['Te snel voor mij!', 'Ik geef het op!']));
        float('Ontsnapt! +200', p.x, g.dist + 60, '#b8f58a', 26);
        sfx.power();
      }
      if (gap < 240) c.near = true;
    }
    c.y += c.speed * dt;
    if (c.y < g.dist - below - 90) g.cop = null;
  }

  function say(v, txt) { v.say = txt; v.sayT = 1.3; }

  function horn() {
    if (state !== 'play' || stats.horn > 0) return;
    stats.horn = 0.8;
    sfx.horn();
    burst(g.player.x, g.dist + 30, 3, (i) => ({ vy: g.speed + 160, vx: (i - 1) * 60, r: 5 - i, color: '#ffe14d', shape: 'star', life: 0.4 }));
    let spoken = 0;
    for (const v of g.vehicles) {
      const dy = v.y - g.dist;
      if (dy < 0 || dy > 380 || v.pushed) continue;
      if (Math.abs(v.x - g.player.x) > 60) continue;
      if (v.kind === 'bike') {
        if (!v.cross) v.aside = v.dir > 0 ? 170 : -170;
        else v.vx *= 1.8;
        if (spoken++ < 2) { say(v, pick(v.type === 'grandparents' ? ['Dag jongen!', 'Wat zeg je?', 'Rustig maar!'] : ['Ga je gang!', 'Tring tring!', 'Oeps, sorry!', 'Ja ja!', 'Hoi Wiebe!'])); if (v.type !== 'grandparents') sfx.bell(); }
      } else if (v.dir > 0) {
        const ok = v.goal === undefined && changeLane(v);
        if (spoken++ < 2) say(v, ok ? pick(['Kom maar!', 'Ga je gang!', 'Hoi Wiebe!']) : pick(['Rustig aan!', 'Kan niet!', 'Wacht even!']));
      } else if (spoken++ < 2) { say(v, 'TUUT!'); sfx.carHorn(); }
    }
    for (const it of g.items) {
      if (it.kind === 'ducks' && it.walking && !it.fly && it.y - g.dist < 420 && it.y > g.dist) scareDucks(it, 40);
    }
  }

  function scareDucks(it, points) {
    it.fly = 0.01;
    sfx.quack();
    if (points) { score(points); float('Kwak! +' + points, clamp(it.x, -120, 120), it.y, '#ffe14d', 18); }
  }

  function score(n) { stats.points += n; }

  // ---------- Collisions ----------
  function crash(v) {
    const p = g.player;
    if (p.turbo > 0) {
      v.pushed = v.x >= p.x ? 1 : -1;
      say(v, pick(['Hop!', 'Wauw!', 'Zo hé!']));
      score(30);
      sfx.near();
      return;
    }
    if (p.inv > 0) return;
    v.hit = true;
    g.speed *= 0.25;
    if (!calm.matches) g.shake = 0.6;
    p.target = null;
    if (p.shield) {
      p.shield = false;
      p.inv = 1.6;
      sfx.shield();
      float('Helm gered!', p.x, g.dist + 40, '#9fe8ff', 22);
      sparkle(p.x, g.dist, '#9fe8ff');
      return;
    }
    stats.hearts--;
    stats.hits++;
    stats.combo = stats.nearCombo = 0;
    p.inv = 2.2;
    p.spin = 0.55;
    p.vx = Math.sign(p.x - v.x || 1) * 190;
    sfx.crash();
    if (navigator.vibrate) navigator.vibrate(120);
    say(v, v === g.cop ? 'Gepakt!' : v.type === 'grandparents' ? pick(['Lieve help!', 'Kijk toch uit!', 'Die jeugd!']) : v.kind === 'bike' ? pick(['Hé, kijk uit!', 'Pas op joh!', 'Au!']) : pick(['Mijn auto!', 'Kijk uit!', 'Hé daar!']));
    g.particles.push({ x: p.x, y: g.dist + 24, vx: 0, vy: 0, life: 0.7, fade: 0.25, r: 46, shape: 'boom', txt: v === g.cop ? 'GEPAKT!' : '' });
    burst(p.x, g.dist, 16, () => ({ vx: rand(-220, 220), vy: rand(-160, 220), color: pick(['#ffd23f', '#ff8a1f', '#fff']), r: rand(2, 6), life: 0.7 }));
    if (stats.hearts <= 0) setState('crash');
    hud();
  }

  function checkVehicles() {
    const p = g.player;
    for (const v of g.vehicles) {
      if (v.pushed) continue;
      const [vw, vl] = half(v);
      const dx = Math.abs(v.x - p.x) - vw - PW, dy = Math.abs(v.y - g.dist) - vl - PL;
      if (p.air > 0) {
        if (dx < 0 && dy < -10 && !v.jumped) {
          v.jumped = true;
          score(100);
          float('Eroverheen! +100', p.x, g.dist + 60, '#ffe14d', 20);
          sfx.near();
        }
        continue;
      }
      if (dy < 0) v.minGap = Math.min(v.minGap, dx);
      if (dx < -4 && dy < -5 && !v.hit) crash(v);          // a little forgiving
      if (state !== 'play') return;
      if (!v.passed && v.y < g.dist - vl - PL) {
        v.passed = true;
        if (v.hit) continue;
        stats.dodged++;
        score(10);
        if (v.minGap < 13 && !v.jumped && p.inv <= 0 && p.turbo <= 0) {
          stats.near++;
          stats.nearCombo++;
          stats.nearT = 3.5;
          const pts = 25 * Math.min(stats.nearCombo, 5);
          score(pts);
          sfx.near();
          float((stats.nearCombo > 1 ? `Net aan x${stats.nearCombo}! +` : 'Net aan! +') + pts, p.x, g.dist + 40, '#8ef0ff', 19);
        }
      }
    }
  }

  function checkItems(dt) {
    const p = g.player;
    for (const it of g.items) {
      const dy = it.y - g.dist;
      if (it.kind === 'ducks') {
        if (!it.dir) it.dir = it.x < 0 ? 1 : -1;
        if (dy < 520) it.walking = true;
        if (it.fly) it.fly += dt * 1.6;
        else if (it.walking) it.x += it.dir * 62 * dt;
        if (!it.fly && !it.seen && dy < -30 && it.walking) { it.seen = true; score(50); float('Netjes! +50', p.x, g.dist + 40, '#b8f58a', 18); }
        if (!it.fly && Math.abs(dy) < 26 && p.air <= 0) {
          const back = it.x - it.dir * 76, x0 = Math.min(it.x, back) - 14, x1 = Math.max(it.x, back) + 14;
          if (p.x > x0 && p.x < x1) { scareDucks(it, 0); g.speed *= 0.4; float('KWAK!', p.x, g.dist + 40, '#ffb23f', 26); }
        }
        if (it.fly > 6 || Math.abs(it.x) > 330) it.gone = true;
        continue;
      }
      if (dy > 260 || dy < -60) continue;
      if (it.kind === 'coin') {
        const dx = p.x - it.x, d = Math.hypot(dx, dy);
        if (p.magnet > 0 && d < 190) { it.x += (dx / d) * 520 * dt; it.y -= (dy / d) * 520 * dt - g.speed * dt * 0.8; }
        if (Math.abs(p.x - it.x) < 22 && Math.abs(it.y - g.dist) < 32) {
          it.gone = true;
          stats.coins++;
          stats.combo = stats.comboT > 0 ? stats.combo + 1 : 0;
          stats.comboT = 0.7;
          score(5);
          sfx.coin(stats.combo);
          sparkle(it.x, it.y, '#ffe14d');
          hud();
        }
        continue;
      }
      if (p.air > 0) continue;
      const reach = it.kind === 'ramp' ? 28 : 27;
      if (Math.abs(p.x - it.x) > reach || Math.abs(dy) > 30) continue;
      if (it.kind === 'ramp') {
        if (it.used) continue;
        it.used = true;
        p.airTotal = p.air = 1.05;
        g.speed = Math.max(g.speed, cfg.cruise * 1.05);
        sfx.jump();
        float('Joehoe!', p.x, g.dist + 60, '#fff', 24);
      } else if (it.kind === 'puddle' || it.kind === 'ice') {
        if (it.used || p.turbo > 0) continue;
        it.used = true;
        p.slip = it.kind === 'ice' ? 1.1 : 0.7;
        p.vx += (Math.random() < 0.5 ? -1 : 1) * (it.kind === 'ice' ? 120 : 70);
        sfx.splash();
        float('Glad!', p.x, g.dist + 40, '#d6f0ff', 20);
        burst(p.x, g.dist, 16, () => ({ vx: rand(-170, 170), vy: rand(0, 200) + g.speed * 0.4, color: '#bfe6ff', r: rand(2, 5), low: true }));
      } else {
        it.gone = true;
        const [txt, col] = {
          turbo: ['TURBO!', '#ffb23f'], helm: ['Gouden helm!', '#9fe8ff'], magneet: ['Muntmagneet!', '#ff9fbd'], hart: ['Extra hart!', '#ff9fbd'],
        }[it.kind];
        float(txt, p.x, g.dist + 50, col, 25);
        sparkle(it.x, it.y, col);
        score(25);
        if (it.kind === 'turbo') { p.turbo = TURBO_TIME; sfx.turbo(); } else sfx.power();
        if (it.kind === 'helm') p.shield = true;
        if (it.kind === 'magneet') p.magnet = MAGNET_TIME;
        if (it.kind === 'hart') { if (stats.hearts < HEARTS) stats.hearts++; else score(75); hud(); }
      }
    }
    g.items = g.items.filter((i) => !i.gone && i.y > g.dist - 420);
  }

  // ---------- The scooter ----------
  function updatePlayer(dt) {
    const p = g.player;
    for (const k of ['inv', 'turbo', 'magnet', 'slip', 'spin']) p[k] = Math.max(0, p[k] - dt);
    if (p.air > 0 && (p.air -= dt) <= 0) {
      p.air = 0;
      p.inv = Math.max(p.inv, 0.45);          // soft landing
      sfx.land();
      burst(p.x, g.dist - 15, 10, () => ({ vx: rand(-120, 120), vy: rand(0, 90), color: 'rgba(235,235,235,.8)', r: rand(3, 6), low: true }));
    }

    const grass = Math.abs(p.x) > 172 && p.air <= 0;
    let want = cfg.cruise * (input.brake ? 0.35 : input.gas ? 1.3 : 1);
    if (p.turbo > 0) want = cfg.cruise * 1.65;
    else if (grass) want *= 0.55;
    g.speed = toward(g.speed, want, dt * (want < g.speed ? (input.brake ? 480 : 260) : p.turbo > 0 ? 600 : 190));

    // steering: keys, or follow the finger
    let vx = 0;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir) { vx = dir * 265; p.target = null; }
    else if (p.target !== null) vx = clamp((p.target - p.x) * 13, -460, 460);
    const grip = p.slip > 0 ? 2.2 : 15;
    p.vx += (vx - p.vx) * Math.min(1, dt * grip);
    p.x += p.vx * dt;
    if (Math.abs(p.x) > ROAD.limit) { p.x = clamp(p.x, -ROAD.limit, ROAD.limit); p.vx = 0; }
    p.lean += (clamp(p.vx / 420, -1, 1) * 0.6 - p.lean) * Math.min(1, dt * 14);
    g.dist += g.speed * dt;

    if (grass && Math.random() < dt * 25) burst(p.x, g.dist - 22, 1, () => ({ vx: rand(-50, 50), vy: rand(20, 90), color: g.look.ground2, r: rand(3, 5), low: true }));
    if (Math.random() < dt * (p.turbo > 0 ? 50 : 9)) burst(p.x + rand(-3, 3), g.dist - 26, 1, () => ({ vx: rand(-14, 14), vy: g.speed * 0.3, color: p.turbo > 0 ? '#ffb23f' : 'rgba(225,228,235,.6)', r: rand(2, 5), low: true }));
  }

  function updateEffects(dt) {
    g.shake = Math.max(0, g.shake - dt);
    for (const q of g.particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.rot = (q.rot || 0) + (q.vr || 0) * dt; q.life -= dt; }
    for (const f of g.floats) { f.up += 55 * dt; f.y += g.speed * dt; f.life -= dt; }
    g.particles = g.particles.filter((q) => q.life > 0);
    g.floats = g.floats.filter((f) => f.life > 0);
  }

  // ---------- Main update ----------
  function update(dt) {
    if (state === 'paused') return;
    g.t += dt;
    stateTime += dt;
    if (state === 'menu') {              // the scooter cruises behind the menu
      g.speed = 170;
      g.dist += g.speed * dt;
      g.player.x = 28 + Math.sin(g.t * 0.7) * 26;
      g.player.lean = Math.cos(g.t * 0.7) * 0.15;
      updateEffects(dt);
      return;
    }
    if (state === 'count') {
      const left = 3 - Math.floor(stateTime / 0.7);
      if (left !== lastCount) {
        lastCount = left;
        $('count').textContent = left > 0 ? left : 'Rijden!';
        $('count').classList.remove('pop');
        $('count').classList.toggle('word', left <= 0);
        void $('count').offsetWidth;
        $('count').classList.add('pop');
        if (left > 0) sfx.count(); else sfx.go();
      }
      if (left <= 0) { setState('play'); setTimeout(() => { $('count').textContent = ''; }, 700); }
      return;
    }
    if (state === 'play') {
      stats.time += dt;
      for (const k of ['comboT', 'nearT', 'horn']) stats[k] = Math.max(0, stats[k] - dt);
      if (!stats.nearT) stats.nearCombo = 0;
      updatePlayer(dt);
      spawnTraffic();
      updateTraffic(dt);
      checkItems(dt);
      checkVehicles();
      if (state === 'play') updateChase(dt);
      updateEffects(dt);
      if (state === 'play' && g.dist >= g.length) finish();
      return;
    }
    if (state === 'crash' || state === 'finish') {
      const p = g.player;
      p.spin = Math.max(0, p.spin - dt);
      p.air = Math.max(0, p.air - dt);
      if (state === 'finish') { p.inv = 0; p.lean *= 0.9; }
      g.speed = toward(g.speed, 0, dt * (state === 'finish' ? 170 : 300));
      g.dist += g.speed * dt;
      updateTraffic(dt);
      updateChase(dt);
      updateEffects(dt);
      if (state === 'finish' && Math.random() < dt * 5) confetti();
      if (stateTime > (state === 'finish' ? 2 : 1.4)) (state === 'finish' ? showDone : showOver)();
      return;
    }
    updateEffects(dt);
  }

  function finish() {
    setState('finish');
    if (g.cop && !g.cop.leaving) {       // safely at the finish: also an escape
      endChase(g.cop);
      stats.escaped++;
      score(200);
    }
    sfx.win();
    confetti();
    confetti();
    float('Je bent er!', 0, g.dist + 120, '#ffe14d', 32);
    // the traffic makes room at the finish
    g.vehicles = g.vehicles.filter((v) => v.y < g.dist - 60);
    const bonus = Math.max(0, Math.round((cfg.seconds - stats.time) * 15));
    stats.bonus = bonus + stats.hearts * 100;
    stats.points += stats.bonus;
    const stars = [true, stats.hits === 0, stats.coins >= Math.ceil(data.coins * 0.5)];
    stats.stars = stars;
    stats.record = stats.points > (save.best[cfg.n] || 0);
    if (stats.record) save.best[cfg.n] = stats.points;
    save.stars[cfg.n] = Math.max(save.stars[cfg.n] || 0, stars.filter(Boolean).length);
    save.coins += stats.coins;
    save.unlocked = Math.max(save.unlocked, cfg.n + 1);
    persist();
  }

  // ---------- HUD ----------
  const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21C3 14 2 9 4 6s6-3 8 1c2-4 6-4 8-1s1 8-8 15z"/></svg>';
  let lastPower = '';
  function hud() {
    $('hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<i class="${i < stats.hearts ? '' : 'lost'}">${HEART}</i>`).join('');
    $('hearts').setAttribute('aria-label', `${stats.hearts} van ${HEARTS} harten`);
    $('coins').textContent = stats.coins;
    $('levelNo').textContent = 'Level ' + cfg.n;
    $('dest').textContent = cfg.to;
  }
  function hudFrame() {
    if (!stats || state === 'menu') return;
    $('score').textContent = stats.points;
    $('speed').textContent = Math.round(g.speed / 8.2);
    const f = clamp(g.dist / g.length, 0, 1);
    $('bar').style.transform = `scaleX(${f})`;
    $('me').style.left = f * 100 + '%';
    const p = g.player;
    const cop = g.cop && !g.cop.leaving && state === 'play' ? g.cop : null;
    const power = cop ? ['Politie!', cop.left / cfg.chaseTime, '#4da3ff'] : p.turbo > 0 ? ['Turbo', p.turbo / TURBO_TIME, '#ff8a1f'] : p.magnet > 0 ? ['Magneet', p.magnet / MAGNET_TIME, '#ff5f8f'] : null;
    const key = power ? power[0] : '';
    if (key !== lastPower) { lastPower = key; $('power').hidden = !power; if (power) { $('powerName').textContent = power[0]; $('powerBar').style.background = power[2]; } }
    if (power) $('powerBar').style.transform = `scaleX(${power[1]})`;
  }

  // ---------- Menus ----------
  const SIGN = {
    car: '<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 3 45 40H3z" fill="#fff" stroke="#d8232a" stroke-width="5" stroke-linejoin="round"/><path d="M15 32v-5l3-6h12l3 6v5h-3v2h-3v-2h-6v2h-3v-2z" fill="#16181f"/><path d="M19 26l1.6-3h6.8l1.6 3z" fill="#fff"/></svg>',
    bike: '<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 3 45 40H3z" fill="#fff" stroke="#d8232a" stroke-width="5" stroke-linejoin="round"/><g fill="none" stroke="#16181f" stroke-width="1.8"><circle cx="18" cy="31" r="4"/><circle cx="30" cy="31" r="4"/><path d="M18 31l3-6h7l2 6M21 25l3 6 4-6-1-3h3M19 23h4"/></g></svg>',
  };
  SIGN.walk = '<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 3 45 40H3z" fill="#fff" stroke="#d8232a" stroke-width="5" stroke-linejoin="round"/><g fill="none" stroke="#16181f" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 22v7l-2 6M19 29l3 6M19 24l-4 4v7M29 22v7l-2 6M29 29l3 6M29 24l4 4"/></g><circle cx="19" cy="18" r="2.4" fill="#16181f"/><circle cx="29" cy="18" r="2.4" fill="#16181f"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.800l-6.300 3.600 1.500-7.100L1.800 9.400 9 8.600z"/></svg>';
  const COIN = '<span class="coin" aria-hidden="true">€</span>';
  const starRow = (n) => `<span class="stars" role="img" aria-label="${n} van 3 sterren">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
  const plate = '<h1 class="plate"><span class="nl">NL</span><span>WIEBE\'S <br>SCOOTER</span></h1>';

  function show(html, cls = '') {
    overlay.innerHTML = `<div class="card ${cls}">${html}</div>`;
    overlay.hidden = false;
    overlay.querySelectorAll('canvas[data-scooter]').forEach((c) => {
      const s = SCOOTERS.find((q) => q.id === c.dataset.scooter), k = c.width / 78;
      const q = c.getContext('2d');
      q.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
      q.rotate(+c.dataset.rot || 0);
      draw.scooter(q, s, {});
    });
  }

  function showMenu() {
    if (state !== 'menu') { cfg = config(save.unlocked); g = newWorld(cfg); g.length = 0; g.dist = 2000; stats = null; setState('menu'); }
    const total = Object.values(save.stars).reduce((a, b) => a + b, 0);
    show(`${plate}
      <p class="lead">Rijd naar je bestemming en ontwijk alle auto's en fietsen!</p>
      <button class="btn primary" data-do="intro" data-n="${save.unlocked}">${save.unlocked > 1 ? 'Verder met level ' + save.unlocked : 'Rijden!'}</button>
      <div class="row"><button class="btn" data-do="levels">Levels</button><button class="btn" data-do="garage">Garage</button></div>
      <div class="purse"><span>${COIN} ${save.coins}</span><span class="stars"><i class="on">${STAR}</i></span><span>${total}</span></div>
      <p class="help touch">Veeg om te sturen. Gebruik de knoppen voor gas, rem en toeter.</p>
      <p class="help keys"><kbd>←</kbd> <kbd>→</kbd> sturen, <kbd>↑</kbd> gas, <kbd>↓</kbd> rem, <kbd>spatie</kbd> toeter, <kbd>P</kbd> pauze</p>`, 'home');
  }

  function showLevels() {
    let cells = '';
    const count = Math.max(LEVELS.length, Math.ceil(save.unlocked / 5) * 5);
    for (let n = 1; n <= count; n++) {
      const c = config(n), open = n <= save.unlocked;
      cells += `<button class="level ${open ? '' : 'locked'}" data-do="intro" data-n="${n}" ${open ? '' : 'disabled'} style="--c:${THEMES[c.theme].ground}">
        <b>${n}</b><span>${open ? c.to : 'Op slot'}</span>${starRow(save.stars[n] || 0)}</button>`;
    }
    show(`<h2 class="sign">Kies een level</h2><div class="grid scroll">${cells}</div><button class="btn" data-do="menu">Terug</button>`);
  }

  function showIntro(n) {
    const c = config(n);
    show(`<h2 class="sign"><small>Level ${n}</small>${c.name}</h2>
      <p class="lead">${c.text}</p>
      <div class="traffic"><div>${SIGN.car}<b>${c.cars}</b><span>auto's</span></div><div>${SIGN.bike}<b>${c.bikes}</b><span>fietsen</span></div>${c.grandparents ? `<div>${SIGN.walk}<b>${c.grandparents * 2}</b><span>opa's en oma's</span></div>` : ''}</div>
      ${save.best[n] ? `<p class="help">Jouw record: ${save.best[n]} punten</p>` : ''}
      <button class="btn primary" data-do="play" data-n="${n}">Start</button>
      <button class="btn" data-do="menu">Terug</button>`);
  }

  function showGarage(msg) {
    const cells = SCOOTERS.map((s) => {
      const own = save.owned.includes(s.id), on = save.scooter === s.id;
      return `<button class="ride ${on ? 'on' : ''} ${own ? '' : 'sale'}" data-do="ride" data-id="${s.id}">
        <canvas width="156" height="156" data-scooter="${s.id}" data-rot="0.5"></canvas><b>${s.name}</b>
        <span>${on ? 'Hier rijd je op' : own ? 'Kiezen' : COIN + ' ' + s.price}</span></button>`;
    }).join('');
    const top = overlay.querySelector('.scroll') ? overlay.querySelector('.scroll').scrollTop : 0;
    show(`<h2 class="sign">Garage</h2><p class="lead">${msg || `Je hebt ${save.coins} munten.`}</p>
      <div class="grid two scroll">${cells}</div><button class="btn" data-do="menu">Terug</button>`);
    overlay.querySelector('.scroll').scrollTop = top;
  }

  function chooseRide(id) {
    const s = SCOOTERS.find((q) => q.id === id);
    let msg;
    if (!save.owned.includes(id)) {
      if (save.coins < s.price) { sfx.no(); return showGarage(`Nog ${s.price - save.coins} munten sparen voor de ${s.name}.`); }
      save.coins -= s.price;
      save.owned.push(id);
      sfx.buy();
      msg = `Gefeliciteerd met je ${s.name}!`;
    }
    save.scooter = id;
    g.scooter = s;
    persist();
    showGarage(msg);
  }

  function showDone() {
    setState('done');
    const labels = ['Gehaald', 'Geen botsing', `${Math.ceil(data.coins * 0.5)} munten`];
    show(`<h2 class="sign"><small>Level ${cfg.n} gehaald</small>${cfg.done || cfg.to + ' bereikt!'}</h2>
      <div class="medals">${stats.stars.map((on, i) => `<div class="${on ? 'on' : ''}" style="--i:${i}">${STAR}<span>${labels[i]}</span></div>`).join('')}</div>
      <dl><dt>Verkeer ontweken</dt><dd>${stats.dodged}</dd><dt>Net aan</dt><dd>${stats.near}</dd>
      <dt>Politie ontsnapt</dt><dd>${stats.escaped} van ${cfg.chases.length}</dd><dt>Munten</dt><dd>${stats.coins} van ${data.coins}</dd><dt>Bonus</dt><dd>${stats.bonus}</dd>
      <dt class="sum">Score</dt><dd class="sum">${stats.points}</dd></dl>
      ${stats.record ? '<p class="record">Nieuw record!</p>' : ''}
      <button class="btn primary" data-do="intro" data-n="${cfg.n + 1}">Volgende level</button>
      <div class="row"><button class="btn" data-do="play" data-n="${cfg.n}">Nog een keer</button><button class="btn" data-do="menu">Menu</button></div>`);
  }

  function showOver() {
    setState('over');
    sfx.lose();
    save.coins += stats.coins;
    persist();
    const pct = Math.floor(clamp(g.dist / g.length, 0, 1) * 100);
    show(`<h2 class="sign"><small>Level ${cfg.n}</small>Oeps, kapot!</h2>
      <p class="lead">Je was al op ${pct}% van de weg naar: ${cfg.to}. Je ${stats.coins} munten mag je houden.</p>
      <p class="tip"><b>Tip</b> ${pick(TIPS)}</p>
      <button class="btn primary" data-do="play" data-n="${cfg.n}">Opnieuw proberen</button>
      <button class="btn" data-do="menu">Menu</button>`);
  }

  function pause() {
    if (state === 'play' || state === 'count') {
      resumeState = state;
      state = 'paused';
      document.body.dataset.state = 'paused';
      releaseAll();
      show(`<h2 class="sign">Pauze</h2>
        <button class="btn primary" data-do="resume">Verder rijden</button>
        <button class="btn" data-do="play" data-n="${cfg.n}">Opnieuw beginnen</button>
        <button class="btn" data-do="menu">Stoppen</button>`);
    } else if (state === 'paused') resume();
  }
  function resume() {
    const t = stateTime;
    setState(resumeState);
    stateTime = t;
  }

  const actions = {
    menu: showMenu, levels: showLevels, garage: () => showGarage(), pause, resume,
    intro: (d) => showIntro(+d.n), play: (d) => startLevel(+d.n), ride: (d) => chooseRide(d.id),
    mute: () => { save.muted = !save.muted; persist(); applyMute(); },
  };
  function applyMute() {
    audio.setMuted(save.muted);
    $('mute').classList.toggle('off', save.muted);
    $('mute').setAttribute('aria-label', save.muted ? 'Geluid aan' : 'Geluid uit');
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    audio.unlock();
    if (b.dataset.do !== 'ride') sfx.click();
    b.blur();
    actions[b.dataset.do](b.dataset);
  });

  // ---------- Input ----------
  function releaseAll() {
    input.left = input.right = input.gas = input.brake = false;
    input.drag = null;
    if (g) g.player.target = null;
    document.querySelectorAll('.pedal.down').forEach((b) => b.classList.remove('down'));
  }

  // Swipe anywhere on the road: the scooter follows the finger's movement
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (state !== 'play' && state !== 'count') return;
    input.drag = { id: e.pointerId, x: e.clientX };
    g.player.target = g.player.x;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    const d = input.drag;
    if (!d || d.id !== e.pointerId) return;
    const p = g.player;
    if (p.target === null) p.target = p.x;
    p.target = clamp(p.target + ((e.clientX - d.x) / view.scale) * DIRECT, -ROAD.limit, ROAD.limit);
    d.x = e.clientX;
  });
  for (const ev of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(ev, (e) => { if (input.drag && input.drag.id === e.pointerId) input.drag = null; });
  }

  document.querySelectorAll('.pedal').forEach((b) => {
    const k = b.dataset.pedal;
    const set = (on) => {
      b.classList.toggle('down', on);
      if (k === 'horn') { if (on) horn(); } else input[k] = on;
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      set(true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => set(false));
  });

  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYS[e.code] && overlay.hidden) { input[KEYS[e.code]] = true; e.preventDefault(); audio.unlock(); return; }
    if (e.repeat) return;
    if (e.code === 'Space' && overlay.hidden) { horn(); e.preventDefault(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') pause();
    else if (e.code === 'KeyM') actions.mute();
    else if (e.code === 'Enter' && !overlay.hidden && !(document.activeElement && document.activeElement.dataset.do)) {
      const b = overlay.querySelector('.primary');
      if (b) { b.click(); e.preventDefault(); }
    }
  });
  addEventListener('keyup', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'count')) pause(); });

  // Stop Safari's own gestures (scrolling, zooming, text magnifier) outside scrollable lists
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  document.querySelectorAll('.pedal').forEach((b) => b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }));

  // ---------- Size and loop ----------
  function resize() {
    const W = window.innerWidth, H = window.innerHeight;
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    // The whole road always fits; larger screens show more of the surroundings
    view.scale = Math.min(W / 420, H / 660);
    view.w = W / view.scale;
    view.h = H / view.scale;
    // Room behind the scooter for the police car
    view.anchor = W < H ? 0.62 : 0.6;
    canvas.width = Math.round(W * view.dpr);
    canvas.height = Math.round(H * view.dpr);
  }
  addEventListener('resize', resize);

  function render() {
    draw.world(ctx, view, g);
    hudFrame();
  }

  let last = 0;
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0);
    last = now;
    update(dt);
    render();
    audio.frame(state === 'play', g.speed, g.player.turbo > 0);
    requestAnimationFrame(loop);
  }

  // Test hook: open the page with #debug to inspect or fast-forward the game
  if (location.hash === '#debug') {
    window.debugGame = {
      get g() { return g; }, get state() { return state; }, get stats() { return stats; }, get cfg() { return cfg; }, get data() { return data; },
      save, input, view, startLevel, horn, render,
      run(seconds, each) { for (let i = 0; i < seconds * 60; i++) { if (each) each(); update(1 / 60); } render(); },
    };
  }

  resize();
  applyMute();
  state = '';
  showMenu();
  requestAnimationFrame(loop);

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
