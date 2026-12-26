'use strict';
const assert = require('node:assert');
const { createGame, step, litCount, objective, ARK } = require('./game/game.js');
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }
function run(g, seconds, input) {
  for (let t = 0; t < seconds; t += 1 / 60) step(g, typeof input === 'function' ? input(g) : input, 1 / 60);
}
function toward(g, tx, ty, extra = {}) {
  const dx = tx - g.player.x, dy = ty - g.player.y, d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d, ...extra };
}

check('starts ready with 3 unlit beacons and 180s', () => {
  const g = createGame();
  assert.equal(g.mode, 'ready'); assert.equal(g.time, 180); assert.equal(litCount(g), 0);
  assert.match(objective(g), /COLLECT/);
});
check('no input: storm timer runs out and you lose', () => {
  const g = createGame(); g.mode = 'playing';
  run(g, 181, { x: 0, y: 0 });
  assert.equal(g.mode, 'lost'); assert.equal(g.time, 0);
});
check('walking onto a core collects it', () => {
  const g = createGame(); g.mode = 'playing';
  const c = g.cores[6]; g.player.x = c.x; g.player.y = c.y;
  step(g, { x: 0, y: 0 }, 1 / 60);
  assert.equal(g.player.cores, 1); assert.equal(c.taken, true);
});
check('USE without stunning the guardian does not light the beacon', () => {
  const g = createGame(); g.mode = 'playing'; g.player.cores = 2;
  g.player.x = g.beacons[0].x + 40; g.player.y = g.beacons[0].y;
  step(g, { x: 0, y: 0, use: true }, 1 / 60);
  assert.equal(g.beacons[0].lit, false); assert.equal(g.player.cores, 2);
});
check('dash-ram stuns guardian, USE spends 2 cores and lights beacon', () => {
  const g = createGame(); g.mode = 'playing'; g.player.cores = 2;
  const b = g.beacons[0];
  g.player.x = b.guardian.x - 90; g.player.y = b.guardian.y;
  run(g, 0.6, gg => toward(gg, b.guardian.x, b.guardian.y, { dash: true }));
  assert.ok(b.guardian.stun > 0, 'guardian stunned');
  g.player.x = b.x + 40; g.player.y = b.y;
  step(g, { x: 0, y: 0, use: true }, 1 / 60);
  assert.equal(b.lit, true); assert.equal(g.player.cores, 0);
});
check('USE with a stunned guardian but only 1 core is refused', () => {
  const g = createGame(); g.mode = 'playing'; g.player.cores = 1;
  const b = g.beacons[1]; b.guardian.stun = 4;
  g.player.x = b.x; g.player.y = b.y + 40;
  step(g, { x: 0, y: 0, use: true }, 1 / 60);
  assert.equal(b.lit, false); assert.equal(g.player.cores, 1);
});
check('drone contact costs a heart, dash-ram stuns the drone instead', () => {
  const g = createGame(); g.mode = 'playing';
  const e = g.enemies[0]; g.player.x = e.x + 30; g.player.y = e.y;
  step(g, { x: 0, y: 0 }, 1 / 60);
  assert.equal(g.player.hp, 2);
  const g2 = createGame(); g2.mode = 'playing';
  const e2 = g2.enemies[0]; g2.player.x = e2.x - 80; g2.player.y = e2.y;
  run(g2, 0.5, gg => toward(gg, e2.x, e2.y, { dash: true }));
  assert.ok(e2.stun > 0); assert.equal(g2.player.hp, 3);
});
check('all beacons lit + back at ark wins with time bonus', () => {
  const g = createGame(); g.mode = 'playing';
  g.beacons.forEach(b => { b.lit = true; });
  g.player.x = ARK.x; g.player.y = ARK.y;
  step(g, { x: 0, y: 0 }, 1 / 60);
  assert.equal(g.mode, 'won'); assert.ok(g.score > 0);
});
check('bot playthrough: cores -> ram -> light x3 -> escape, inside 180s', () => {
  const g = createGame(); g.mode = 'playing';
  let guard = 0;
  while (g.mode === 'playing' && guard++ < 60 * 180) {
    const p = g.player;
    const targetBeacon = g.beacons.find(b => !b.lit);
    let input;
    if (!targetBeacon) {
      input = toward(g, ARK.x, ARK.y, { dash: p.dashCd <= 0 });
    } else if (p.cores < 2) {
      const core = g.cores.filter(c => !c.taken)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      input = toward(g, core.x, core.y, { dash: p.dashCd <= 0 && Math.hypot(core.x - p.x, core.y - p.y) > 300 });
    } else if (targetBeacon.guardian.stun <= 0) {
      const gd = targetBeacon.guardian;
      const d = Math.hypot(gd.x - p.x, gd.y - p.y);
      input = toward(g, gd.x, gd.y, { dash: d < 190 && p.dashCd <= 0 });
    } else {
      const d = Math.hypot(targetBeacon.x - p.x, targetBeacon.y - p.y);
      input = toward(g, targetBeacon.x, targetBeacon.y, { use: d < 140 });
    }
    for (const e of g.enemies) {
      if (e.stun > 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 200 && d > 0) { input.x += (p.x - e.x) / d * 1.6; input.y += (p.y - e.y) / d * 1.6; }
    }
    const threat = g.enemies.find(e => e.stun <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 95);
    if (threat && p.dashCd <= 0 && p.invuln <= 0) {
      input = toward(g, p.x + (p.x - threat.x), p.y + (p.y - threat.y), { dash: true });
    }
    step(g, input, 1 / 60);
  }
  console.log('   bot:', g.mode, 'elapsed', g.elapsed.toFixed(1) + 's', 'hp', g.player.hp, 'score', g.score);
  assert.equal(g.mode, 'won');
  assert.ok(g.elapsed < 150, 'bot finishes with margin');
});
console.log(passed + ' tests passed');
