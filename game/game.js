'use strict';
/* STARFALL FRONTIER — a 3-minute open-world rescue.
   Collect star cores, ram each beacon guardian with your dash to stun it,
   spend 2 cores to light the beacon, light all three, escape at the ark
   before the 180-second storm lands. Pure logic is exported for test.js. */
const WORLD = { w: 2400, h: 1800 };
const ARK = { x: 1200, y: 900, r: 105 };
const BEACON_DEFS = [
  { x: 430, y: 360, name: 'FOREST BEACON', biome: 'forest', color: '#57e6c9' },
  { x: 1970, y: 360, name: 'DESERT BEACON', biome: 'desert', color: '#ffd166' },
  { x: 430, y: 1440, name: 'VOLCANO BEACON', biome: 'volcano', color: '#ef476f' },
];
const CORE_DEFS = [
  [760, 560], [620, 250],           // forest approach
  [1640, 560], [1780, 250],         // desert approach
  [760, 1240], [620, 1550],         // volcano approach
  [1200, 560], [1200, 1240],        // central crossroads
  [1760, 1320], [1980, 1500], [1620, 1560], // swamp reward corner
];
const ENEMY_DEFS = [
  [900, 420], [1500, 420], [900, 1380], [1500, 1380],
  [1200, 300], [1200, 1500], [360, 900], [2040, 900],
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function createGame() {
  return {
    mode: 'ready', // ready | playing | won | lost
    time: 180, elapsed: 0, score: 0, message: '', messageT: 0,
    player: { x: ARK.x, y: ARK.y + 40, vx: 0, vy: 0, face: 1, hp: 3, cores: 0,
              dashT: 0, dashCd: 0, invuln: 0, dashDirX: 1, dashDirY: 0 },
    beacons: BEACON_DEFS.map(d => ({ ...d, lit: false,
      guardian: { x: d.x + 85, y: d.y + 55, homeX: d.x + 85, homeY: d.y + 55, stun: 0 } })),
    cores: CORE_DEFS.map(([x, y]) => ({ x, y, taken: false })),
    enemies: ENEMY_DEFS.map(([x, y], i) => ({ x, y, homeX: x, homeY: y, phase: i * 1.7, stun: 0 })),
  };
}
function litCount(g) { return g.beacons.filter(b => b.lit).length; }
function objective(g) {
  if (g.mode === 'won') return 'YOU ESCAPED THE STORM!';
  if (g.mode === 'lost') return 'THE STORM TOOK THE FRONTIER';
  if (litCount(g) === 3) return 'ALL BEACONS LIT — RUN TO THE GOLDEN ARK RING!';
  const near = g.beacons.find(b => !b.lit && dist(g.player, b) < 150);
  if (near && near.guardian.stun > 0 && g.player.cores >= 2)
    return 'GUARDIAN STUNNED — PRESS ✦ USE TO LIGHT IT!';
  if (near && near.guardian.stun <= 0) return 'DASH INTO THE GUARDIAN TO STUN IT!';
  if (g.player.cores < 2) return 'COLLECT ★ STAR CORES (' + g.player.cores + '/2 for next beacon)';
  return 'GO TO A BEACON — FOLLOW THE LIGHT PILLARS (' + litCount(g) + '/3 lit)';
}
function say(g, text) { g.message = text; g.messageT = 2.4; }

function hurt(g, fromX, fromY) {
  const p = g.player;
  if (p.invuln > 0 || p.dashT > 0) return;
  p.hp -= 1; p.invuln = 2;
  const d = Math.max(1, Math.hypot(p.x - fromX, p.y - fromY));
  p.x += (p.x - fromX) / d * 70; p.y += (p.y - fromY) / d * 70;
  say(g, p.hp > 0 ? 'OUCH! ' + p.hp + ' ♥ LEFT — DASH AWAY!' : 'NO HEARTS LEFT!');
  if (p.hp <= 0) { g.mode = 'lost'; }
}

function step(g, input, dt) {
  if (g.mode !== 'playing') return g;
  dt = Math.min(dt, 0.05);
  const p = g.player;
  g.elapsed += dt; g.time -= dt;
  if (g.messageT > 0) g.messageT -= dt;
  if (g.time <= 0) { g.time = 0; g.mode = 'lost'; say(g, 'THE STORM LANDED!'); return g; }

  let mx = clamp(input.x || 0, -1, 1), my = clamp(input.y || 0, -1, 1);
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  if (mx !== 0) p.face = mx > 0 ? 1 : -1;
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);

  if (input.dash && p.dashCd <= 0 && p.dashT <= 0) {
    const dx = len > 0.1 ? mx : p.face, dy = len > 0.1 ? my : 0;
    const dl = Math.max(0.001, Math.hypot(dx, dy));
    p.dashDirX = dx / dl; p.dashDirY = dy / dl;
    p.dashT = 0.18; p.dashCd = 1.1;
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.x += p.dashDirX * 640 * dt; p.y += p.dashDirY * 640 * dt;
  } else {
    p.x += mx * 275 * dt; p.y += my * 275 * dt;
  }
  p.x = clamp(p.x, 36, WORLD.w - 36); p.y = clamp(p.y, 36, WORLD.h - 36);

  for (const c of g.cores) {
    if (!c.taken && dist(p, c) < 46) {
      c.taken = true; p.cores += 1; g.score += 50;
      say(g, '★ STAR CORE! YOU CARRY ' + p.cores);
    }
  }

  // Patrol drones: wander around home, chase when close, stunned by a ram.
  for (const e of g.enemies) {
    if (e.stun > 0) { e.stun -= dt; continue; }
    const d = dist(p, e);
    if (p.dashT > 0 && d < 58) { e.stun = 3; g.score += 25; say(g, 'DRONE RAMMED — STUNNED!'); continue; }
    let tx, ty, speed;
    if (d < 230) { tx = p.x; ty = p.y; speed = 126; }
    else {
      tx = e.homeX + Math.cos(g.elapsed * 0.55 + e.phase) * 130;
      ty = e.homeY + Math.sin(g.elapsed * 0.55 + e.phase) * 95;
      speed = 85;
    }
    const dd = Math.max(1, Math.hypot(tx - e.x, ty - e.y));
    e.x += (tx - e.x) / dd * speed * dt; e.y += (ty - e.y) / dd * speed * dt;
    if (d < 40) hurt(g, e.x, e.y);
  }

  // Beacon guardians hold their ground until rammed.
  for (const b of g.beacons) {
    const gd = b.guardian;
    if (b.lit) continue;
    if (gd.stun > 0) gd.stun -= dt;
    const d = dist(p, gd);
    if (p.dashT > 0 && d < 72 && gd.stun <= 0) {
      gd.stun = 5; g.score += 100;
      say(g, p.cores >= 2 ? 'GUARDIAN STUNNED — PRESS ✦ USE NOW!' : 'STUNNED! BUT YOU NEED 2 ★ CORES');
    } else if (gd.stun <= 0) {
      if (dist(p, b) < 300 && d > 62) {
        gd.x += (p.x - gd.x) / Math.max(1, d) * 105 * dt;
        gd.y += (p.y - gd.y) / Math.max(1, d) * 105 * dt;
      } else if (dist(p, b) >= 300) {
        gd.x += (gd.homeX - gd.x) * dt * 1.5; gd.y += (gd.homeY - gd.y) * dt * 1.5;
      }
      if (d < 46) hurt(g, gd.x, gd.y);
    }
    if (input.use && dist(p, b) < 150) {
      if (gd.stun <= 0) say(g, 'STUN THE GUARDIAN FIRST — DASH INTO IT!');
      else if (p.cores < 2) say(g, 'NEED 2 ★ CORES — YOU HAVE ' + p.cores);
      else {
        b.lit = true; p.cores -= 2; g.score += 300;
        say(g, b.name + ' LIT! ' + litCount(g) + '/3');
      }
    }
  }

  if (litCount(g) === 3 && dist(p, ARK) < ARK.r) {
    g.mode = 'won';
    g.score += Math.round(g.time) * 5 + p.hp * 100;
    say(g, 'ESCAPED WITH ' + Math.ceil(g.time) + 's TO SPARE!');
  }
  return g;
}

/* ---------------- browser rendering ---------------- */
function biomeAt(x, y) {
  if (x < WORLD.w / 2 && y < WORLD.h / 2) return 'forest';
  if (x >= WORLD.w / 2 && y < WORLD.h / 2) return 'desert';
  if (x < WORLD.w / 2) return 'volcano';
  return 'swamp';
}
const BIOME_FILL = { forest: '#1e5c38', desert: '#d9a441', volcano: '#4a2430', swamp: '#245c4d' };
function hash2(x, y) { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >> 13)) | 0; return ((n * 1274126177) >>> 0) / 4294967295; }

function draw(ctx, g, W, H) {
  const p = g.player;
  const camX = clamp(p.x - W / 2, 0, WORLD.w - W), camY = clamp(p.y - H / 2, 0, WORLD.h - H);
  const sx = x => x - camX, sy = y => y - camY;
  // biome ground in 200px tiles
  for (let ty = Math.floor(camY / 200); ty * 200 < camY + H; ty++)
    for (let tx = Math.floor(camX / 200); tx * 200 < camX + W; tx++) {
      ctx.fillStyle = BIOME_FILL[biomeAt(tx * 200 + 100, ty * 200 + 100)];
      ctx.fillRect(sx(tx * 200), sy(ty * 200), 201, 201);
    }
  // central paths
  ctx.fillStyle = 'rgba(255,235,190,.35)';
  ctx.fillRect(sx(0), sy(ARK.y - 34), WORLD.w, 68);
  ctx.fillRect(sx(ARK.x - 34), sy(0), 68, WORLD.h);
  // deterministic decorations
  for (let gy = Math.floor(camY / 130); gy * 130 < camY + H + 130; gy++)
    for (let gx = Math.floor(camX / 130); gx * 130 < camX + W + 130; gx++) {
      const r = hash2(gx, gy); if (r < 0.45) continue;
      const x = sx(gx * 130 + r * 90), y = sy(gy * 130 + hash2(gy, gx) * 90);
      const biome = biomeAt(gx * 130, gy * 130);
      if (biome === 'forest') {
        ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 4, y, 8, 18);
        ctx.fillStyle = '#123d24'; ctx.beginPath(); ctx.arc(x, y - 14, 24, 0, 7); ctx.fill();
        ctx.fillStyle = '#2e8b57'; ctx.beginPath(); ctx.arc(x - 8, y - 24, 15, 0, 7); ctx.fill();
      } else if (biome === 'desert') {
        ctx.strokeStyle = '#2e7d4f'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x, y - 22);
        ctx.moveTo(x, y - 4); ctx.lineTo(x - 14, y - 4); ctx.lineTo(x - 14, y - 16);
        ctx.moveTo(x, y + 4); ctx.lineTo(x + 14, y + 4); ctx.lineTo(x + 14, y - 8); ctx.stroke();
      } else if (biome === 'volcano') {
        ctx.fillStyle = '#2b2b33'; ctx.beginPath();
        ctx.moveTo(x - 24, y + 16); ctx.lineTo(x, y - 26); ctx.lineTo(x + 24, y + 16); ctx.fill();
        ctx.fillStyle = '#ff6b35'; ctx.beginPath(); ctx.arc(x, y - 18, 6, 0, 7); ctx.fill();
      } else {
        ctx.strokeStyle = '#7fd1a8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * 9, y + 16); ctx.quadraticCurveTo(x + i * 13, y - 8, x + i * 7, y - 24); ctx.stroke(); }
        ctx.fillStyle = 'rgba(120,220,255,.35)'; ctx.beginPath(); ctx.ellipse(x + 22, y + 12, 26, 8, 0, 0, 7); ctx.fill();
      }
    }
  // ark
  ctx.strokeStyle = litCount(g) === 3 ? '#ffe45e' : 'rgba(255,228,94,.55)';
  ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(sx(ARK.x), sy(ARK.y), ARK.r, 0, 7); ctx.stroke();
  ctx.fillStyle = '#e9edf5'; ctx.beginPath();
  ctx.moveTo(sx(ARK.x), sy(ARK.y) - 62); ctx.lineTo(sx(ARK.x) + 34, sy(ARK.y) + 30);
  ctx.lineTo(sx(ARK.x) - 34, sy(ARK.y) + 30); ctx.fill();
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(sx(ARK.x), sy(ARK.y) - 8, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '900 19px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('ARK — ESCAPE HERE', sx(ARK.x), sy(ARK.y) + 62);
  // cores
  for (const c of g.cores) {
    if (c.taken) continue;
    const bob = Math.sin(g.elapsed * 4 + c.x) * 5;
    ctx.fillStyle = 'rgba(255,225,94,.35)'; ctx.beginPath(); ctx.arc(sx(c.x), sy(c.y) + bob, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe45e'; ctx.font = '34px system-ui'; ctx.fillText('★', sx(c.x), sy(c.y) + 12 + bob);
  }
  // beacons + guardians
  for (const b of g.beacons) {
    const grad = ctx.createLinearGradient(0, sy(b.y) - 330, 0, sy(b.y));
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, b.lit ? b.color : 'rgba(255,255,255,.45)');
    ctx.fillStyle = grad; ctx.fillRect(sx(b.x) - (b.lit ? 26 : 13), sy(b.y) - 330, b.lit ? 52 : 26, 330);
    ctx.fillStyle = '#22283d'; ctx.fillRect(sx(b.x) - 26, sy(b.y) - 58, 52, 72);
    ctx.fillStyle = b.lit ? b.color : '#9aa5bd'; ctx.beginPath(); ctx.arc(sx(b.x), sy(b.y) - 74, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 18px system-ui';
    ctx.fillText((b.lit ? '✓ ' : '') + b.name, sx(b.x), sy(b.y) + 42);
    if (!b.lit) {
      const gd = b.guardian, gx = sx(gd.x), gy = sy(gd.y);
      ctx.fillStyle = gd.stun > 0 ? '#8d99ae' : '#7b2d8b';
      ctx.beginPath(); ctx.arc(gx, gy, 34, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx - 12, gy - 6, 8, 0, 7); ctx.arc(gx + 12, gy - 6, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(gx - 12, gy - 6, 4, 0, 7); ctx.arc(gx + 12, gy - 6, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 16px system-ui';
      ctx.fillText(gd.stun > 0 ? '💫 STUNNED ' + Math.ceil(gd.stun) : 'GUARDIAN — RAM IT!', gx, gy - 48);
    }
  }
  // drones
  for (const e of g.enemies) {
    ctx.fillStyle = e.stun > 0 ? '#8d99ae' : '#d90429';
    ctx.beginPath(); ctx.arc(sx(e.x), sy(e.y), 20, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx(e.x) - 28, sy(e.y) - 16); ctx.lineTo(sx(e.x) + 28, sy(e.y) - 16); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx(e.x), sy(e.y), 7, 0, 7); ctx.fill();
  }
  // player
  if (!(p.invuln > 0 && Math.floor(g.elapsed * 12) % 2 === 0)) {
    const x = sx(p.x), y = sy(p.y);
    if (p.dashT > 0) { ctx.fillStyle = 'rgba(255,183,3,.5)'; ctx.beginPath(); ctx.arc(x - p.dashDirX * 34, y - p.dashDirY * 34, 22, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#118ab2'; ctx.beginPath(); ctx.arc(x, y + 8, 21, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd6a5'; ctx.beginPath(); ctx.arc(x, y - 16, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(x, y - 24, 15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + p.face * 6, y - 15, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe45e'; ctx.font = '20px system-ui'; ctx.fillText('★' + p.cores, x, y - 42);
  }
  // storm closing in
  if (g.mode === 'playing' && g.time < 60) {
    const a = (60 - g.time) / 60 * 0.45;
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
    vg.addColorStop(0, 'rgba(40,0,60,0)'); vg.addColorStop(1, 'rgba(40,0,60,' + a + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  // HUD
  ctx.fillStyle = 'rgba(8,12,28,.78)'; ctx.fillRect(10, 10, 560, 86);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '900 27px system-ui';
  ctx.fillText('♥'.repeat(Math.max(0, p.hp)) + '  ★ ' + p.cores + '  🔆 ' + litCount(g) + '/3  ⏰ ' + Math.ceil(g.time) + 's', 24, 46);
  ctx.font = '800 19px system-ui'; ctx.fillStyle = '#ffe45e';
  ctx.fillText(objective(g), 24, 78);
  if (g.messageT > 0) {
    ctx.textAlign = 'center'; ctx.font = '900 30px system-ui'; ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 6;
    ctx.strokeText(g.message, W / 2, 132); ctx.fillText(g.message, W / 2, 132);
  }
  // minimap
  const mmX = W - 196, mmY = 10, mmW = 186, mmH = 140;
  ctx.fillStyle = 'rgba(8,12,28,.8)'; ctx.fillRect(mmX - 6, mmY - 6, mmW + 12, mmH + 12);
  const mx = x => mmX + x / WORLD.w * mmW, my = y => mmY + y / WORLD.h * mmH;
  ctx.fillStyle = '#1e5c38'; ctx.fillRect(mmX, mmY, mmW / 2, mmH / 2);
  ctx.fillStyle = '#d9a441'; ctx.fillRect(mmX + mmW / 2, mmY, mmW / 2, mmH / 2);
  ctx.fillStyle = '#4a2430'; ctx.fillRect(mmX, mmY + mmH / 2, mmW / 2, mmH / 2);
  ctx.fillStyle = '#245c4d'; ctx.fillRect(mmX + mmW / 2, mmY + mmH / 2, mmW / 2, mmH / 2);
  for (const c of g.cores) if (!c.taken) { ctx.fillStyle = '#ffe45e'; ctx.fillRect(mx(c.x) - 2, my(c.y) - 2, 4, 4); }
  for (const b of g.beacons) { ctx.fillStyle = b.lit ? b.color : '#fff'; ctx.beginPath(); ctx.arc(mx(b.x), my(b.y), 6, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx(ARK.x), my(ARK.y), 7, 0, 7); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.stroke();
  // overlays
  if (g.mode !== 'playing') {
    ctx.fillStyle = 'rgba(5,8,22,.68)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe45e'; ctx.font = '900 58px system-ui';
    ctx.fillText(g.mode === 'ready' ? 'STARFALL FRONTIER' : g.mode === 'won' ? '🎉 YOU ESCAPED!' : '🌪 STORM WINS', W / 2, 190);
    ctx.fillStyle = '#fff'; ctx.font = '800 27px system-ui';
    const lines = g.mode === 'ready'
      ? ['Collect ★ cores → DASH-ram guardians → USE to light 3 beacons', 'Then escape at the ark. You have 180 seconds.']
      : ['Score ' + g.score + ' · Beacons ' + litCount(g) + '/3 · Time left ' + Math.ceil(g.time) + 's',
         g.mode === 'won' ? 'The frontier shines again!' : 'Grab cores first, ram, then USE — try again!'];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 252 + i * 42));
    ctx.font = '900 25px system-ui'; ctx.fillStyle = '#57e6c9';
    ctx.fillText(g.mode === 'ready' ? 'Press START below ↓' : 'Press START to play again ↓', W / 2, 372);
  }
}

if (typeof document !== 'undefined') {
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const startBtn = document.getElementById('start');
  const dashBtn = document.getElementById('dash'), useBtn = document.getElementById('use');
  let g = createGame();
  const keys = {}, input = { x: 0, y: 0, dash: false, use: false };
  let joy = null;
  addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') { input.dash = true; e.preventDefault(); }
    if (e.key.toLowerCase() === 'e') input.use = true;
    if (e.key === 'Enter' && g.mode !== 'playing') start();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  function bindButton(el, prop) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); input[prop] = true; el.classList.add('on'); });
    el.addEventListener('pointerup', () => el.classList.remove('on'));
    el.addEventListener('pointerleave', () => el.classList.remove('on'));
  }
  bindButton(dashBtn, 'dash'); bindButton(useBtn, 'use');
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * cv.width, y = (e.clientY - r.top) / r.height * cv.height;
    if (x < cv.width * 0.6) joy = { id: e.pointerId, ox: x, oy: y, x: 0, y: 0 };
  });
  cv.addEventListener('pointermove', e => {
    if (!joy || e.pointerId !== joy.id) return;
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * cv.width, y = (e.clientY - r.top) / r.height * cv.height;
    joy.x = clamp((x - joy.ox) / 55, -1, 1); joy.y = clamp((y - joy.oy) / 55, -1, 1);
  });
  const endJoy = e => { if (joy && e.pointerId === joy.id) joy = null; };
  cv.addEventListener('pointerup', endJoy); cv.addEventListener('pointercancel', endJoy);
  function start() {
    g = createGame(); g.mode = 'playing';
    startBtn.textContent = '↻ RESTART RUN';
    say(g, 'FIND ★ CORES — FOLLOW THE PILLARS!');
  }
  startBtn.addEventListener('click', start);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    input.x = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
    input.y = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
    if (joy && (joy.x || joy.y)) { input.x = joy.x; input.y = joy.y; }
    step(g, input, dt);
    input.dash = false; input.use = false;
    const ready = g.beacons.some(b => !b.lit && b.guardian.stun > 0 && g.player.cores >= 2 && dist(g.player, b) < 150);
    useBtn.classList.toggle('ready', ready);
    draw(ctx, g, cv.width, cv.height);
    if (joy) {
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 46, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(joy.ox + joy.x * 34, joy.oy + joy.y * 34, 20, 0, 7); ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
if (typeof module !== 'undefined') module.exports = { createGame, step, litCount, objective, WORLD, ARK };
