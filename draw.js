// Everything that is painted on the canvas. Sprites are drawn around (0,0), facing up.
(() => {
  'use strict';
  const { ROAD, rng } = WS;
  const TAU = Math.PI * 2;

  // ---------- Small helpers ----------
  function box(c, x, y, w, h, r, fill) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function dot(c, x, y, r, fill, ry) {
    c.beginPath();
    c.ellipse(x, y, r, ry || r, 0, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }
  function line(c, pts, color, w) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  }
  function star(c, x, y, r1, r2, n, fill) {
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? r2 : r1;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  const shadow = 'rgba(20,25,40,.22)';

  // ---------- Scooter with Wiebe ----------
  function scooter(c, s, o = {}) {
    const { lean = 0, t = 0, turbo = false, shield = false, rider = true } = o;
    const steer = lean * 0.7;
    let body = s.body;
    if (s.pattern === 'rainbow') {
      body = c.createLinearGradient(0, -20, 0, 24);
      ['#ff4d6d', '#ff9f1c', '#ffe14d', '#43c04b', '#2f7de1', '#7a3fd1'].forEach((k, i) => body.addColorStop(i / 5, k));
    } else if (s.pattern === 'gold') {
      body = c.createLinearGradient(-10, -20, 10, 24);
      body.addColorStop(0, '#fff3b0'); body.addColorStop(0.45, '#ffc928'); body.addColorStop(1, '#d99a00');
    }
    if (turbo) {
      for (const [w, l, k] of [[7, 26, '#ff7b1c'], [4, 16, '#ffe14d']]) {
        const len = l + Math.sin(t * 50) * 5;
        c.beginPath(); c.moveTo(-w, 25); c.quadraticCurveTo(0, 25 + len * 2, w, 25); c.fillStyle = k; c.fill();
      }
    }
    // wheels
    c.save(); c.translate(0, -21); c.rotate(steer); box(c, -3, -8, 6, 15, 3, '#1b1d26'); c.restore();
    box(c, -3.5, 14, 7, 15, 3, '#1b1d26');
    // rear body with tail light and number plate
    box(c, -9, 0, 18, 26, 8, s.dark);
    box(c, -8, -1, 16, 24, 7, body);
    if (s.pattern === 'cow') { dot(c, -4, 17, 3.5, '#22242e'); dot(c, 5, 10, 2.6, '#22242e', 4); }
    box(c, -5, 21, 10, 4, 1.5, '#ffd000');
    box(c, -6, 24.4, 12, 2.4, 1, '#ff2d3f');
    // floorboard, front shield, headlight
    box(c, -6, -13, 12, 16, 3, s.dark);
    c.save(); c.translate(0, -14); c.rotate(steer);
    box(c, -9.5, -4, 19, 7, 3.5, body);
    if (s.pattern === 'cow') dot(c, 4, -1, 2.4, '#22242e');
    dot(c, 0, -5, 3.4, '#fff6c9');
    line(c, [[-14, 2], [-8, -1], [8, -1], [14, 2]], '#30333f', 2.6);
    dot(c, -14.5, -2.5, 2.6, '#aeb6c6'); dot(c, 14.5, -2.5, 2.6, '#aeb6c6');
    c.restore();
    box(c, -5.5, 2, 11, 15, 5, '#33261f');
    if (!rider) return;
    // arms, jacket, helmet
    const hx = Math.sin(steer) * 13;
    line(c, [[-8, 5], [-13, -4], [-13 + hx * 0.2, -12 - hx]], '#1f3f7a', 5);
    line(c, [[8, 5], [13, -4], [13 + hx * 0.2, -12 + hx]], '#1f3f7a', 5);
    dot(c, -13 + hx * 0.2, -12.5 - hx, 2.8, '#ffd9b8');
    dot(c, 13 + hx * 0.2, -12.5 + hx, 2.8, '#ffd9b8');
    box(c, -10.5, 0, 21, 12, 6, '#2d5bb0');
    box(c, -6, 5, 12, 11, 4, '#ff9f1c');            // backpack
    line(c, [[-3, 10.5], [3, 10.5]], '#c96f00', 1.6);
    dot(c, 0, -2, 8, s.helmet);
    box(c, -1.8, -9.5, 3.6, 15, 1.5, s.stripe);
    c.beginPath(); c.arc(0, -2, 7.4, Math.PI * 1.2, Math.PI * 1.8); c.strokeStyle = '#1b2a44'; c.lineWidth = 3; c.stroke();
    if (shield) {
      c.beginPath(); c.ellipse(0, 1, 23 + Math.sin(t * 6), 34 + Math.sin(t * 6), 0, 0, TAU);
      c.fillStyle = 'rgba(120,220,255,.2)'; c.fill();
      c.strokeStyle = 'rgba(190,240,255,.95)'; c.lineWidth = 2.5; c.stroke();
    }
  }

  // ---------- Traffic ----------
  const CAR_COLORS = ['#ef476f', '#3a86ff', '#ffbe0b', '#8ac926', '#f1f3f7', '#8d99ae', '#9b5de5', '#fb8500', '#1fb5a8', '#2b2f3b'];
  const SIZE = {
    car: [34, 62], taxi: [34, 62], police: [34, 64], van: [38, 76], ice: [38, 72], bus: [42, 124], tractor: [40, 56],
    bike: [15, 42], kid: [13, 34], oma: [15, 42], racer: [14, 42], cargo: [22, 58],
    fatbike: [19, 44], grandparents: [44, 30],
  };

  function lights(c, w, l) {
    box(c, -w / 2 + 3, -l / 2 - 0.5, 7, 4, 2, '#fff7c2'); box(c, w / 2 - 10, -l / 2 - 0.5, 7, 4, 2, '#fff7c2');
    box(c, -w / 2 + 3, l / 2 - 3, 7, 3.5, 1.5, '#ff2d3f'); box(c, w / 2 - 10, l / 2 - 3, 7, 3.5, 1.5, '#ff2d3f');
  }
  function wheels(c, w, l) {
    for (const sx of [-1, 1]) for (const y of [-l * 0.3, l * 0.27]) box(c, sx * (w / 2) - 3, y - 7, 6, 14, 2, '#1b1d26');
  }

  function car(c, v, t) {
    const [w, l] = SIZE[v.type];
    box(c, -w / 2 + 4, -l / 2 + 5, w, l, 9, shadow);
    if (v.type === 'tractor') {
      box(c, -20, 2, 10, 26, 3, '#1b1d26'); box(c, 10, 2, 10, 26, 3, '#1b1d26');
      box(c, -16, -26, 7, 15, 2, '#1b1d26'); box(c, 9, -26, 7, 15, 2, '#1b1d26');
      box(c, -8, -28, 16, 36, 4, '#3aa23f'); box(c, -12, 0, 24, 24, 4, '#2b7e31');
      box(c, -9, 3, 18, 17, 3, '#ffdf4d'); dot(c, 5, -16, 2.6, '#3a3d48');
      dot(c, 5 + Math.sin(t * 5), -14 + ((t * 20) % 14), 3, 'rgba(90,90,90,.35)');
      return;
    }
    wheels(c, w, l);
    if (v.type === 'bus') {
      box(c, -w / 2, -l / 2, w, l, 6, '#ffcf1a');
      box(c, -w / 2 + 3, -l / 2 + 4, w - 6, 9, 3, '#22344d');
      box(c, -w / 2 + 4, -l / 2 + 18, w - 8, l - 26, 4, '#fff1b8');
      box(c, -9, -24, 18, 14, 3, '#d9c57d'); box(c, -9, 22, 18, 14, 3, '#d9c57d');
      label(c, 'BUS', 0, 6, 13, '#8a6500');
      lights(c, w, l);
      return;
    }
    if (v.type === 'van' || v.type === 'ice') {
      const ice = v.type === 'ice';
      box(c, -w / 2, -l / 2, w, l, 6, ice ? '#ffb3d1' : '#f7f8fa');
      box(c, -w / 2 + 4, -l / 2 + 9, w - 8, 9, 3, '#22344d');
      box(c, -w / 2 + 2, -l / 2 + 23, w - 4, l - 26, 4, ice ? '#fff6e0' : '#ff7a1a');
      if (ice) {
        c.beginPath(); c.moveTo(-7, 12); c.lineTo(7, 12); c.lineTo(0, 29); c.closePath(); c.fillStyle = '#d99346'; c.fill();
        dot(c, -4, 9, 6, '#ff8fb8'); dot(c, 5, 9, 6, '#8fe0c0'); dot(c, 0, 3, 6, '#fff');
      } else {
        label(c, 'PAKKET', 0, 6, 8.5, '#fff'); box(c, -7, 14, 14, 12, 1.5, '#d9a066'); box(c, -1.5, 14, 3, 12, 0, '#f3e3c4');
      }
      lights(c, w, l);
      return;
    }
    const col = v.type === 'taxi' ? '#23252f' : v.type === 'police' ? '#f7f8fa' : CAR_COLORS[v.hue % CAR_COLORS.length];
    box(c, -w / 2, -l / 2, w, l, 10, col);
    if (v.type === 'police') {
      c.save(); box(c, -w / 2, -l / 2, w, l, 10); c.clip();
      for (let i = -2; i < 3; i++) line(c, [[-w / 2, i * 16 + 8], [w / 2, i * 16 - 4]], i % 2 ? '#ff5a36' : '#2456c7', 4);
      c.restore();
    }
    box(c, -w / 2 + 4, -l / 2 + 15, w - 8, 12, 4, '#22344d');      // windscreen
    box(c, -w / 2 + 5, l / 2 - 14, w - 10, 7, 3, '#22344d');       // rear window
    box(c, -w / 2 + 4, -l / 2 + 25, w - 8, l - 40, 5, col);        // roof
    box(c, -w / 2 + 7, -l / 2 + 27, w - 14, l - 46, 4, 'rgba(255,255,255,.2)');
    dot(c, -w / 2 - 2, -l / 2 + 20, 3, col); dot(c, w / 2 + 2, -l / 2 + 20, 3, col);
    if (v.type === 'taxi') { box(c, -11, -3, 22, 9, 2, '#ffd23f'); label(c, 'TAXI', 0, 1.8, 7.5, '#23252f'); }
    if (v.type === 'police') {
      const on = Math.floor(t * 6) % 2;
      box(c, -12, -4, 24, 7, 3, '#1c2c55');
      if (v.chase) {
        const x = on ? -7 : 7;
        dot(c, x * 2, -0.5, 34, 'rgba(60,140,255,.22)'); dot(c, x, -0.5, 14, 'rgba(90,165,255,.5)'); dot(c, x, -0.5, 6, '#d8ebff');
      } else { dot(c, -7, -0.5, 3, '#4f8be0'); dot(c, 7, -0.5, 3, '#4f8be0'); }
    }
    lights(c, w, l);
  }

  function blinker(c, v, side, t) {
    if (Math.floor(t * 7) % 2) return;
    const [w, l] = SIZE[v.type];
    dot(c, (side * w) / 2, -l / 2 + 5, 5, '#ffa51f'); dot(c, (side * w) / 2, l / 2 - 5, 5, '#ffa51f');
  }

  const SHIRTS = ['#ff595e', '#1982c4', '#8ac926', '#ffca3a', '#6a4c93', '#ff924c', '#f8f9fa', '#2ec4b6'];
  const HAIR = ['#5b3a21', '#e8c25a', '#2a1c14', '#b5532b', '#c99a5b'];
  // Opa with his cap and stick, oma with her walker, arm in arm
  function grandparents(c, v, t) {
    const step = Math.sin(t * 5 + v.hue) * 3;
    c.scale(1.2, 1.2);
    for (const x of [-9, 9]) {
      dot(c, x + 3, 5, 9, shadow, 7);
      box(c, x - 5, -4 - step * Math.sign(x), 4, 9, 2, '#3b3533'); box(c, x + 1, -4 + step * Math.sign(x), 4, 9, 2, '#3b3533');
    }
    line(c, [[-16, 0], [-18, -9 - step]], '#8a5a32', 2.4);
    line(c, [[-3, 1], [3, 1]], '#d9b99b', 4);
    line(c, [[3, -1], [4, -10]], '#c9a0dc', 3.4); line(c, [[15, -1], [14, -10]], '#c9a0dc', 3.4);
    box(c, 1, -14, 16, 5, 2, '#d8232a'); dot(c, 2, -13, 2, '#1b1d26'); dot(c, 16, -13, 2, '#1b1d26');
    box(c, -17, -5, 16, 11, 5, '#6b7f5a'); box(c, 1, -5, 16, 11, 5, '#c9a0dc');
    dot(c, -9, -1, 6, '#e9e6df'); dot(c, -9, -2.5, 5.6, '#7a6248'); box(c, -13, -9, 8, 4, 2, '#7a6248');
    dot(c, 9, -1, 6, '#dfe3ea'); dot(c, 9, 3, 3.4, '#c9ced8');
  }

  function heart(c, x, y, r, fill) {
    c.save(); c.translate(x, y); c.scale(r / 10, r / 10);
    c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-14, -1, -7, -11, 0, -4); c.bezierCurveTo(7, -11, 14, -1, 0, 9);
    c.fillStyle = fill; c.fill(); c.restore();
  }

  // Elin waits next to the finish, waving
  function friend(c, t) {
    const wave = Math.sin(t * 9) * 5;
    dot(c, 4, 6, 14, shadow, 10);
    line(c, [[-8, 1], [-17, -13 + wave]], '#ffd9b8', 4.5); line(c, [[8, 1], [14, 9]], '#ffd9b8', 4.5);
    box(c, -11, -6, 22, 14, 7, '#2ec4b6');
    dot(c, 0, 4, 8, '#33211a', 11); dot(c, 0, -1, 8, '#33211a');
    dot(c, 0, -5, 5.5, '#ffd9b8', 4.5);
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.6 + i / 3) % 1;
      c.globalAlpha = 1 - p; heart(c, Math.sin(p * 6 + i * 2) * 10, -18 - p * 46, 5 + p * 4, '#ff3b6b'); c.globalAlpha = 1;
    }
  }

  function bike(c, v, t) {
    if (v.type === 'grandparents') { grandparents(c, v, t); return; }
    const [w, l] = SIZE[v.type];
    const h = l / 2, kid = v.type === 'kid' ? 0.85 : 1;
    const shirt = v.type === 'oma' ? '#c9a0dc' : v.type === 'racer' ? '#ff8a1f' : SHIRTS[v.hue % SHIRTS.length];
    c.save(); c.translate(3, 4); box(c, -w / 2, -h, w, l, 6, shadow); c.restore();
    const pedal = Math.sin(t * 9 + v.hue) * 4;
    let rearY = 0;
    if (v.type === 'cargo') {
      box(c, -2, -h, 4, 12, 2, '#1b1d26'); box(c, -2, h - 14, 4, 14, 2, '#1b1d26');
      box(c, -11, -h + 6, 22, 24, 4, '#a5642e'); box(c, -8.5, -h + 8.5, 17, 19, 3, '#c98549');
      dot(c, -3.5, -h + 14, 4.6, '#e8c25a'); dot(c, 4, -h + 21, 4.6, '#5b3a21');
      rearY = 13;
    } else if (v.type === 'fatbike') {
      box(c, -4.5, -h, 9, 17, 4, '#14161d'); box(c, -4.5, h - 17, 9, 17, 4, '#14161d');
      for (const y of [-h + 4, -h + 9, h - 13, h - 8, h - 3]) line(c, [[-3, y], [3, y]], '#4a4e5c', 1.4);
      line(c, [[0, -h + 11], [0, h - 11]], '#3a3f4d', 7);
      box(c, -4, 5, 8, 14, 3, '#23252f'); dot(c, 0, -h + 2, 2.6, '#fff6c9');
    } else {
      box(c, -1.8, -h, 3.6, 15, 2, '#1b1d26'); box(c, -1.8, h - 15, 3.6, 15, 2, '#1b1d26');
      line(c, [[0, -h + 10], [0, h - 9]], CAR_COLORS[(v.hue + 3) % CAR_COLORS.length], 3);
      if (v.type === 'oma') box(c, -7, h - 13, 14, 9, 2, '#8a5a32');
    }
    c.save(); c.translate(0, rearY); c.scale(kid, kid);
    line(c, [[-8, -11], [8, -11]], '#30333f', 2.4);
    line(c, [[-4, 5], [-5, -2 + pedal]], '#33507d', 4.5); line(c, [[4, 5], [5, -2 - pedal]], '#33507d', 4.5);
    const low = v.type === 'racer' ? -4 : 0;
    line(c, [[-6, 1 + low], [-8, -10]], shirt, 3.6); line(c, [[6, 1 + low], [8, -10]], shirt, 3.6);
    box(c, -8, -3 + low, 16, 11, 5, shirt);
    if (v.type === 'racer') { dot(c, 0, -5, 5.6, '#fff', 7); line(c, [[0, -10], [0, 0]], '#ff3b4e', 1.6); }
    else if (v.type === 'oma') { dot(c, 0, 0, 6, '#dfe3ea'); dot(c, 0, 4, 3.4, '#c9ced8'); }
    else if (v.type === 'kid') { dot(c, 0, -1, 7, '#ffd23f'); line(c, [[-4, 1], [4, 1]], '#ff595e', 2); }
    else { dot(c, 0, -1, 6, HAIR[v.hue % HAIR.length]); if (v.hue % 2) dot(c, 0, 5, 2.6, HAIR[v.hue % HAIR.length], 5); }
    c.restore();
  }

  function label(c, txt, x, y, size, fill, stroke) {
    c.font = `900 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = size * 0.28; c.lineJoin = 'round'; c.strokeText(txt, x, y); }
    c.fillStyle = fill;
    c.fillText(txt, x, y);
  }

  function bubble(c, txt, x, y, below) {
    c.font = '800 13px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
    const w = c.measureText(txt).width + 16;
    box(c, x - w / 2, y - 12, w, 22, 10, '#fff');
    const d = below ? -1 : 1;
    c.beginPath(); c.moveTo(x - 5, y + 9 * d); c.lineTo(x + 5, y + 9 * d); c.lineTo(x, y + 17 * d); c.closePath(); c.fill();
    label(c, txt, x, y - 0.5, 13, '#1b2a44');
  }

  // ---------- Things on the road ----------
  function item(c, it, t) {
    const bob = Math.sin(t * 5 + it.y) * 1.5;
    if (it.kind === 'coin') {
      const sq = Math.abs(Math.cos(t * 3 + it.y * 0.02)) * 0.6 + 0.4;
      c.save(); c.scale(sq, 1);
      dot(c, 0, 0, 10, '#c98a00'); dot(c, 0, 0, 8.6, '#ffd23f'); label(c, '€', 0, 0.8, 12, '#b57700');
      c.restore();
      return;
    }
    if (it.kind === 'ramp') {
      box(c, -25, -23, 52, 56, 4, shadow);
      const g = c.createLinearGradient(0, 28, 0, -28);
      g.addColorStop(0, '#c65f0a'); g.addColorStop(1, '#ffab4a');
      box(c, -26, -28, 52, 56, 4, g);
      for (const y of [12, -4, -20]) line(c, [[-12, y + 8], [0, y], [12, y + 8]], '#fff', 5);
      return;
    }
    if (it.kind === 'puddle' || it.kind === 'ice') {
      const ice = it.kind === 'ice';
      c.save(); c.rotate(it.rot);
      dot(c, 0, 0, 27, ice ? '#c5ebff' : '#4d95c4', 17); dot(c, 15, 9, 14, ice ? '#c5ebff' : '#4d95c4', 10);
      dot(c, -7, -4, 11, ice ? '#f2fbff' : '#86c3e6', 5);
      if (ice) line(c, [[8, -7], [13, 3], [21, 6]], '#fff', 1.5);
      c.restore();
      return;
    }
    // power-ups float in a coloured bubble
    const col = { turbo: '#ff7b1c', helm: '#26b4e8', magneet: '#e63964', hart: '#ff5f8f' }[it.kind];
    c.translate(0, bob);
    dot(c, 0, 0, 21, 'rgba(255,255,255,.35)'); dot(c, 0, 0, 17, '#fff'); dot(c, 0, 0, 14.5, col);
    icon(c, it.kind);
  }
  function icon(c, kind) {
    if (kind === 'turbo') {
      c.beginPath(); [[3, -11], [-7, 2], [-1, 2], [-3, 11], [7, -2], [1, -2]].forEach(([x, y]) => c.lineTo(x, y));
      c.closePath(); c.fillStyle = '#fff'; c.fill();
    } else if (kind === 'helm') {
      c.beginPath(); c.arc(0, 1, 8.5, Math.PI, 0); c.lineTo(8.5, 5); c.lineTo(-8.5, 5); c.closePath(); c.fillStyle = '#fff'; c.fill();
      box(c, 0, -1, 9, 4.5, 2, '#1b2a44');
    } else if (kind === 'magneet') {
      c.beginPath(); c.arc(0, 0, 6, Math.PI, 0); c.lineTo(6, 6); c.moveTo(-6, 0); c.lineTo(-6, 6);
      c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'butt'; c.stroke();
    } else if (kind === 'hart') {
      c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-14, -1, -7, -11, 0, -4); c.bezierCurveTo(7, -11, 14, -1, 0, 9);
      c.fillStyle = '#fff'; c.fill();
    }
  }
  // Mother duck and four ducklings, walking in direction `dir`
  function ducks(c, it, t) {
    const dir = it.dir;
    for (let i = 4; i >= 0; i--) {
      const big = i === 0, x = -dir * (i ? 14 + i * 14 : 0), y = Math.sin(t * 12 + i * 1.6) * 2;
      const up = it.fly || 0, fx = x + dir * up * 30 * (i + 1) * 0.3, fy = y - up * (60 + i * 14);
      const r = big ? 9 : 5.5, col = big ? '#9b6b3f' : '#ffe14d';
      dot(c, fx + 3, fy + 4 + up * 40, r, shadow, r * 0.7);
      if (up) { const f = Math.sin(t * 40) * r; line(c, [[fx, fy - r - f], [fx, fy], [fx, fy + r + f]], col, 4); }
      dot(c, fx, fy, r * 1.25, col, r * 0.8);
      dot(c, fx + dir * r * 1.1, fy, r * 0.62, big ? '#1f7a4a' : '#fff0a0');
      dot(c, fx + dir * r * 1.8, fy, r * 0.35, '#ff8a1f', r * 0.25);
    }
  }

  // ---------- Scenery ----------
  function blob(c, r, a, b) {
    dot(c, 4, 6, r, shadow);
    dot(c, 0, 0, r, a); dot(c, -r * 0.28, -r * 0.3, r * 0.6, b);
  }
  function pine(c, r, a, b, tip) {
    dot(c, 4, 6, r, shadow);
    star(c, 0, 0, r * 1.15, r * 0.75, 9, a); star(c, 0, 0, r * 0.75, r * 0.5, 8, b); dot(c, 0, 0, r * 0.22, tip);
  }
  const ROOFS = [['#c8553d', '#a8412c'], ['#d9803f', '#b9642a'], ['#7a5c58', '#604643'], ['#4f6d8f', '#3c5674']];
  const props = {
    tree: (c, h) => blob(c, 19 + h * 6, '#3f9142', '#5bb053'),
    autumn: (c, h) => blob(c, 19 + h * 6, ['#d9722c', '#c9452e', '#e3a32f'][Math.floor(h * 3)], ['#f0954a', '#e26a4a', '#f7c65a'][Math.floor(h * 3)]),
    bush: (c, h) => { blob(c, 11 + h * 3, '#4d9d48', '#6cba5e'); c.translate(5, 15); blob(c, 9, '#4d9d48', '#6cba5e'); if (h > 0.5) { dot(c, 3, -2, 2, '#ff8fd2'); dot(c, -4, 2, 2, '#fff'); } },
    pine: (c, h) => pine(c, 20 + h * 6, '#2c6e49', '#3f8a5c', '#74b98c'),
    snowpine: (c, h) => pine(c, 20 + h * 6, '#3f8069', '#dceef5', '#fff'),
    lamp: (c, h, t, side) => { line(c, [[0, 0], [side * -26, 0]], '#3b4150', 3); dot(c, 0, 0, 4, '#3b4150'); box(c, side * -30 - 6, -4, 14, 8, 3, '#fff1a8'); },
    bench: (c) => { box(c, -4, -14, 13, 32, 2, shadow); box(c, -7, -16, 5, 32, 1, '#a5642e'); box(c, -1, -16, 5, 32, 1, '#c98549'); },
    reed: (c) => { for (let i = 0; i < 5; i++) { line(c, [[i * 4 - 8, 8], [i * 5 - 10, -6 - (i % 2) * 5]], '#5c8a35', 2); dot(c, i * 5 - 10, -7 - (i % 2) * 5, 2, '#8a5a32', 4); } },
    grass: (c) => { for (let i = 0; i < 5; i++) line(c, [[0, 6], [i * 5 - 10, -8]], '#a7b75a', 2); },
    shell: (c) => { dot(c, 0, 0, 5, '#ffc4b0'); line(c, [[0, 4], [0, -4]], '#e89a84', 1); star(c, 8, 22, 7, 3, 5, '#ff9d5c'); },
    mushroom: (c) => { dot(c, 2, 3, 8, shadow); dot(c, 0, 0, 8, '#e5383b'); dot(c, -3, -2, 2, '#fff'); dot(c, 3, 1, 1.7, '#fff'); dot(c, 1, -5, 1.3, '#fff'); },
    snowman: (c) => { dot(c, 4, 8, 14, shadow); dot(c, 0, 6, 14, '#fff'); dot(c, 0, -3, 9, '#f4f9ff'); dot(c, 0, -4, 5.5, '#2b2f3b'); line(c, [[0, 4], [0, 10]], '#ff8a1f', 3); line(c, [[-12, 4], [-22, -2]], '#7a5138', 2.5); line(c, [[12, 4], [22, -2]], '#7a5138', 2.5); },
    house: (c, h) => {
      const [a, b] = ROOFS[Math.floor(h * 4)];
      box(c, -34, -38, 80, 92, 3, shadow); box(c, -40, -46, 80, 92, 3, a); c.fillStyle = b; c.fillRect(0, -46, 40, 92);
      for (let y = -34; y < 46; y += 12) line(c, [[-40, y], [40, y]], 'rgba(0,0,0,.09)', 1.5);
      line(c, [[0, -46], [0, 46]], 'rgba(255,255,255,.35)', 3);
      box(c, 14, -30, 13, 13, 1, '#8f8a86'); box(c, 17, -27, 7, 7, 1, '#3a3638');
      box(c, -29, 6, 16, 22, 2, '#234a75'); line(c, [[-21, 6], [-21, 28]], '#5b8fc7', 1);
    },
    flat: (c, h) => {
      box(c, -36, -42, 88, 104, 2, shadow); box(c, -44, -52, 88, 104, 2, ['#8d8f99', '#a58f7f', '#77879a', '#9a8a94'][Math.floor(h * 4)]);
      box(c, -38, -46, 76, 92, 2, 'rgba(255,255,255,.18)');
      box(c, -28, -34, 22, 16, 2, '#d5d9e0'); dot(c, -17, -26, 6, '#8d95a3'); box(c, 6, 4, 26, 32, 2, '#5b9d56'); dot(c, 14, 14, 6, '#74bb6a'); dot(c, 24, 26, 6, '#74bb6a');
    },
    pool: (c) => { box(c, -28, -36, 56, 72, 16, '#eee7d8'); box(c, -23, -31, 46, 62, 13, '#4cc3ea'); dot(c, 4, -8, 9, '#ff5f8f'); dot(c, 4, -8, 4.5, '#4cc3ea'); },
    cow: (c, h) => {
      c.rotate(h * 6); box(c, -10, -17, 24, 42, 9, shadow); box(c, -13, -21, 26, 40, 10, '#fff');
      dot(c, -5, -8, 6, '#22242e'); dot(c, 6, 6, 6, '#22242e', 8); box(c, -6, -34, 12, 17, 5, '#fff'); dot(c, 0, -32, 4.5, '#ffb3c1', 3);
      line(c, [[-10, -24], [-6, -25]], '#22242e', 4); line(c, [[10, -24], [6, -25]], '#22242e', 4);
    },
    sheep: (c, h) => { c.rotate(h * 6); dot(c, 3, 4, 14, shadow, 18); for (const [x, y] of [[-6, -8], [6, -8], [-7, 3], [7, 3], [0, 11], [0, 0]]) dot(c, x, y, 8, '#fbf8ef'); dot(c, 0, -17, 5, '#3b3533', 7); },
    hay: (c) => { box(c, -14, -10, 34, 26, 5, shadow); box(c, -18, -14, 34, 26, 5, '#e3bb4a'); line(c, [[-7, -14], [-7, 12]], '#b98f2a', 2); line(c, [[5, -14], [5, 12]], '#b98f2a', 2); },
    windmill: (c, h, t) => {
      dot(c, 6, 9, 32, shadow); dot(c, 0, 0, 30, '#eee7d8'); dot(c, 0, 0, 24, '#8a4b32'); dot(c, 0, 0, 15, '#6d3824');
      c.rotate(t * 0.8 + h * 6);
      for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); line(c, [[0, 0], [0, -58]], '#4b3426', 4); box(c, 1, -57, 13, 42, 1, 'rgba(255,255,255,.88)'); }
      dot(c, 0, 0, 5, '#ffd23f');
    },
    parasol: (c, h) => {
      const a = ['#ff595e', '#1982c4', '#ff924c', '#6a4c93'][Math.floor(h * 4)];
      box(c, 16, -8, 20, 44, 3, '#fff'); box(c, 16, 4, 20, 8, 0, a); dot(c, 7, 9, 27, shadow);
      for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 27, (i * TAU) / 8, ((i + 1) * TAU) / 8); c.fillStyle = i % 2 ? '#fff' : a; c.fill(); }
      dot(c, 0, 0, 3, '#fff');
    },
    towel: (c, h) => { c.rotate(h - 0.5); box(c, -13, -26, 26, 52, 3, '#2ec4b6'); for (const y of [-16, 0, 16]) box(c, -13, y - 3, 26, 6, 0, '#fff'); dot(c, 26, 10, 9, '#ff595e'); dot(c, 24, 8, 4, '#fff'); },
    castle: (c) => { box(c, -18, -18, 40, 40, 4, shadow); box(c, -20, -20, 40, 40, 4, '#e0b866'); for (const x of [-18, 18]) for (const y of [-18, 18]) { dot(c, x, y, 9, '#cfa44f'); dot(c, x, y, 5, '#ecc97e'); } line(c, [[0, 0], [12, -8]], '#7a5138', 2); box(c, 8, -16, 12, 8, 0, '#ff595e'); },
    tent: (c, h) => {
      const a = ['#ff3b4e', '#7a3fd1', '#1fb5a8', '#ff8a1f'][Math.floor(h * 4)];
      dot(c, 6, 9, 42, shadow);
      for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 42, (i * TAU) / 12, ((i + 1) * TAU) / 12); c.fillStyle = i % 2 ? '#fff' : a; c.fill(); }
      dot(c, 0, 0, 5, '#ffd23f');
    },
  };

  // ---------- The world ----------
  // The road bends gently: everything is shifted sideways by curve(y).
  const curve = (y) => Math.min(1, Math.max(0, y / 700)) * (30 * Math.sin(y / 420) + 9 * Math.sin(y / 191 + 1));

  let dark = null; // small offscreen canvas for the night

  function world(c, view, g) {
    const { w, h, scale, dpr } = view;            // w,h in world units
    const { dist, t, look } = g;
    const py = h * view.anchor;                   // screen y of the player
    const cam = curve(dist + 180);
    const sx = (x, y) => w / 2 + x + curve(y) - cam;
    const sy = (y) => py - (y - dist);
    const top = dist + py + 40, bottom = dist - (h - py) - 40;
    const shake = g.shake > 0 ? g.shake * 12 : 0;
    const k = scale * dpr;
    c.setTransform(k, 0, 0, k, Math.sin(t * 90) * shake * k, Math.cos(t * 77) * shake * k);

    const at = (x, y, fn, rot) => {
      c.save();
      c.translate(sx(x, y), sy(y));
      const slope = Math.atan(curve(y + 10) - curve(y - 10)) / 20;
      c.rotate((rot || 0) + slope);
      fn();
      c.restore();
    };

    // ground with soft bands so that speed is visible
    c.fillStyle = look.ground;
    c.fillRect(-20, -20, w + 40, h + 40);
    c.fillStyle = look.ground2;
    for (let y = Math.floor(bottom / 160) * 160; y < top; y += 160) c.fillRect(-20, sy(y + 80), w + 40, 80);

    const ys = [];
    for (let y = bottom; y <= top + 24; y += 24) ys.push(y);
    const band = (x0, x1, fill) => {
      c.beginPath();
      for (const y of ys) c.lineTo(sx(x0, y), sy(y));
      for (let i = ys.length - 1; i >= 0; i--) c.lineTo(sx(x1, ys[i]), sy(ys[i]));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
    const E = ROAD.half, edge = w / 2 + 60;
    if (look.stripes) {
      for (let i = 0; 182 + i * 26 < edge; i++) {
        const x = 182 + i * 26, col = look.stripes[Math.floor(i / 2) % look.stripes.length];
        band(x, x + 17, col); band(-x - 17, -x, look.stripes[(Math.floor(i / 2) + 3) % look.stripes.length]);
      }
      // flower dots
      c.fillStyle = 'rgba(255,255,255,.35)';
      for (let y = Math.floor(bottom / 22) * 22; y < top; y += 22)
        for (let x = 190; x < edge; x += 26) { c.fillRect(sx(x, y), sy(y), 4, 4); c.fillRect(sx(-x, y) - 4, sy(y) + 9, 4, 4); }
    }
    if (look.ditch) { band(204, 238, look.ditch); band(-238, -204, look.ditch); }
    if (look.sea) { band(-edge, -212 - Math.sin(t) * 4, '#fff'); band(-edge, -219 - Math.sin(t) * 4, look.sea); }
    if (look.walk) { band(E, 184, look.walk); band(-184, -E, look.walk); }

    // road, cycle paths and markings
    band(-E - 3, E + 3, 'rgba(255,255,255,.75)');
    band(-E, E, look.road);
    band(-E, -112, '#b8483f'); band(112, E, '#b8483f');
    band(-113.5, -110.5, '#f4f1ea'); band(110.5, 113.5, '#f4f1ea');
    c.lineCap = 'butt';
    const dashes = (x, len, gap, width, color) => {
      c.strokeStyle = color; c.lineWidth = width; c.beginPath();
      for (let y = Math.floor(bottom / (len + gap)) * (len + gap); y < top; y += len + gap) {
        c.moveTo(sx(x, y), sy(y)); c.lineTo(sx(x, y + len), sy(y + len));
      }
      c.stroke();
    };
    dashes(-56, 34, 46, 3, '#eceff4'); dashes(56, 34, 46, 3, '#eceff4');
    band(-3.5, -1, '#f4f1ea'); band(1, 3.5, '#f4f1ea');
    // bicycle symbols on the cycle path
    for (let y = Math.floor(bottom / 420) * 420; y < top; y += 420) {
      for (const x of ROAD.bikes) at(x, y + 100, () => {
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
        c.beginPath(); c.arc(-8, 5, 6, 0, TAU); c.moveTo(14, 5); c.arc(8, 5, 6, 0, TAU);
        c.moveTo(-8, 5); c.lineTo(-3, -5); c.lineTo(5, -5); c.lineTo(8, 5); c.moveTo(-3, -5); c.lineTo(1, 5); c.lineTo(5, -5); c.lineTo(4, -10); c.lineTo(9, -10);
        c.stroke();
      }, x < 0 ? Math.PI : 0);
    }
    if (g.length) {
      for (const [y, txt] of [[60, 'START'], [g.length, g.to.toUpperCase()]]) {
        if (y > bottom && y < top) at(0, y, () => {
          for (let r = 0; r < 3; r++) for (let i = 0; i < 32; i++) { c.fillStyle = (i + r) % 2 ? '#fff' : '#1b1d26'; c.fillRect(-E + i * 10, r * 10 - 15, 10, 10); }
          if (y < 100) label(c, txt, 0, 30, 26, 'rgba(255,255,255,.85)');
        });
      }
    }

    // scenery, larger things further from the road
    const cols = [];
    if (look.near.length) cols.push([206, 95, look.near]);
    for (let x = look.ditch ? 292 : 276; x < edge + 40; x += 112) cols.push([x, 124, look.far]);
    cols.reverse().forEach(([x, gap, list]) => {
      for (const side of [-1, 1]) {
        if (look.sea && side < 0 && x > 230) continue;
        for (let i = Math.floor(bottom / gap) - 1; i * gap < top + 80; i++) {
          const r = rng(i * 131 + x * 7 + side * 977 + 5);
          const kind = list[Math.floor(r() * list.length)];
          if (!kind) continue;
          const y = i * gap + r() * 20, hsh = r();
          c.save(); c.translate(sx(side * x, y), sy(y)); props[kind](c, hsh, t, side); c.restore();
        }
      }
    });

    // items lying on the road
    for (const it of g.items) {
      if (it.y < bottom || it.y > top) continue;
      at(it.x, it.y, () => (it.kind === 'ducks' ? ducks(c, it, t) : item(c, it, t)));
    }
    for (const p of g.particles) if (p.low) particle(c, p, sx, sy);
    const cars = g.vehicles.filter((v) => v.y > bottom - 60 && v.y < top + 90);
    if (g.cop) cars.push(g.cop);
    for (const v of cars) at(v.x, v.y, () => {
      if (v.kind === 'car') { car(c, v, t); if (v.blink) blinker(c, v, v.blink * v.dir, t); } else bike(c, v, t);
    }, v.cross ? (v.vx > 0 ? Math.PI / 2 : -Math.PI / 2) : (v.dir < 0 ? Math.PI : 0) + (v.turn || 0));

    if (g.friend) at(136, g.length + 290, () => { c.scale(1.35, 1.35); friend(c, t); });

    // the player
    const p = g.player;
    if (p && !(p.inv > 0 && !p.turbo && Math.floor(t * 12) % 2)) {
      const lift = p.air > 0 ? Math.sin((1 - p.air / p.airTotal) * Math.PI) : 0;
      at(p.x, dist, () => {
        c.save(); c.translate(4 + lift * 16, 5 + lift * 34); box(c, -10, -24, 20, 50, 9, shadow); c.restore();
        c.scale(1.12 + lift * 0.45, 1.12 + lift * 0.45);
        scooter(c, g.scooter, { lean: p.lean, t, turbo: p.turbo > 0, shield: p.shield });
        if (p.magnet > 0) { c.beginPath(); c.arc(0, 0, 34 + (t * 60) % 30, 0, TAU); c.strokeStyle = 'rgba(255,90,140,.45)'; c.lineWidth = 3; c.stroke(); }
      }, p.lean * 0.55 + (p.spin > 0 ? p.spin * 12 : 0));
    }
    // the finish sign hangs above the road, so it goes on top of the traffic
    if (g.length > bottom && g.length < top) at(0, g.length, () => {
      box(c, -168, -60, 336, 12, 3, shadow);
      for (const x of [-170, 162]) box(c, x, -74, 8, 26, 2, '#8d95a3');
      box(c, -164, -68, 328, 6, 2, '#aeb6c6');
      box(c, -112, -84, 224, 40, 8, '#fff'); box(c, -109, -81, 218, 34, 6, '#0b4ea2');
      label(c, g.to.toUpperCase(), 0, -63.5, 21, '#fff');
    });
    for (const q of g.particles) if (!q.low) particle(c, q, sx, sy);

    if (look.night) night(c, view, g, cars, sx, sy, cols, bottom, top);
    if (look.weather) weather(c, look.weather, w, h, t, g.speed, dist);
    if (p && p.turbo > 0) {
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 14; i++) { const x = ((i * 97.3) % 1) * w + (i * 61) % w, y = ((t * 1500 + i * 211) % (h + 200)) - 100; c.moveTo(x, y); c.lineTo(x, y + 70); }
      c.stroke();
    }

    for (const v of cars) if (v.say) {
      const x = Math.max(58, Math.min(w - 58, sx(v.x, v.y)));
      bubble(c, v.say, x, Math.max(120, sy(v.y) - SIZE[v.type][1] / 2 - 16));
    }
    if (g.friend && g.dist > g.length - 100) {
      const x = sx(136, g.length + 290);
      bubble(c, 'Hoi Wiebe!', Math.min(w - 58, x), sy(g.length + 290) + 42, true);
    }
    for (const f of g.floats) {
      c.globalAlpha = Math.min(1, f.life * 2.5);
      label(c, f.txt, Math.max(70, Math.min(w - 70, sx(f.x, f.y))), sy(f.y) - f.up, f.size, f.color, '#1b2a44');
      c.globalAlpha = 1;
    }
  }

  function particle(c, p, sx, sy) {
    c.globalAlpha = Math.max(0, Math.min(1, p.life / p.fade));
    c.save(); c.translate(sx(p.x, p.y), sy(p.y)); c.rotate(p.rot || 0);
    if (p.shape === 'rect') { c.fillStyle = p.color; c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); }
    else if (p.shape === 'heart') heart(c, 0, 0, p.r * 1.6, p.color);
    else if (p.shape === 'star') star(c, 0, 0, p.r * 1.6, p.r * 0.7, 5, p.color);
    else if (p.shape === 'boom') { star(c, 0, 0, p.r, p.r * 0.6, 11, '#ff5a1f'); star(c, 0, 0, p.r * 0.75, p.r * 0.45, 11, '#ffe14d'); label(c, p.txt || 'BOEM!', 0, 0, p.r * (p.txt ? 0.3 : 0.38), '#c8102e', '#fff'); }
    else dot(c, 0, 0, p.r, p.color);
    c.restore();
    c.globalAlpha = 1;
  }

  function weather(c, kind, w, h, t, speed, dist) {
    if (kind === 'rain') {
      c.fillStyle = 'rgba(30,45,80,.16)'; c.fillRect(-20, -20, w + 40, h + 40);
      c.strokeStyle = 'rgba(205,228,255,.5)'; c.lineWidth = 1.4; c.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = (i * 83.7 + t * 60) % (w + 40) - 20, y = (i * 137.3 + t * (900 + (i % 5) * 60)) % (h + 60) - 30;
        c.moveTo(x, y); c.lineTo(x - 3, y + 20);
      }
      c.stroke();
    } else {
      c.fillStyle = '#fff';
      for (let i = 0; i < 80; i++) {
        const r = 1.4 + (i % 4) * 0.8;
        const x = (i * 71.3 + Math.sin(t + i) * 22 + 2000) % (w + 20) - 10, y = (i * 113.9 + t * 60 + dist * (0.5 + (i % 3) * 0.2)) % (h + 20) - 10;
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
    }
  }

  function night(c, view, g, cars, sx, sy, cols, bottom, top) {
    const q = 0.4, W = Math.ceil(view.w * q), H = Math.ceil(view.h * q);
    if (!dark) dark = document.createElement('canvas');
    if (dark.width !== W || dark.height !== H) { dark.width = W; dark.height = H; }
    const d = dark.getContext('2d');
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.fillStyle = 'rgba(8,10,44,.74)';
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    d.setTransform(q, 0, 0, q, 0, 0);
    const glow = (x, y, r, a) => {
      const gr = d.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const cone = (x, y, dir, len, wide, a) => {
      const gr = d.createLinearGradient(0, y, 0, y - dir * len);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr; d.beginPath();
      d.moveTo(x - 8, y); d.lineTo(x - wide, y - dir * len); d.lineTo(x + wide, y - dir * len); d.lineTo(x + 8, y); d.fill();
    };
    if (g.player) { const x = sx(g.player.x, g.dist), y = sy(g.dist); cone(x, y - 20, 1, 400, 125, 0.95); glow(x, y, 100, 0.9); }
    for (const v of cars) {
      const x = sx(v.x, v.y), y = sy(v.y), l = SIZE[v.type][1] / 2;
      glow(x, y, v.kind === 'car' ? 75 : 45, 0.75);
      if (!v.cross) cone(x, y - v.dir * l, v.dir, v.kind === 'car' ? 170 : 80, v.kind === 'car' ? 46 : 20, 0.7);
    }
    // street lights use the same random numbers as the scenery
    const near = cols[cols.length - 1];
    for (const side of [-1, 1]) for (let i = Math.floor(bottom / near[1]) - 1; i * near[1] < top; i++) {
      const r = rng(i * 131 + near[0] * 7 + side * 977 + 5);
      if (near[2][Math.floor(r() * near[2].length)] !== 'lamp') continue;
      const y = i * near[1] + r() * 20;
      glow(sx(side * (near[0] - 30), y), sy(y), 105, 0.85);
    }
    c.drawImage(dark, 0, 0, view.w, view.h);
  }

  WS.draw = { world, scooter, SIZE };
})();
