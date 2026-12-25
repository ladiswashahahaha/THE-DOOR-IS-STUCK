// Nothing may take so long that the picture stops: long searches are spread over several steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/world.js';
import { Match } from '../js/match.js';
import { MAPS, SITES, SPAWNS, useMap } from '../js/map.js';
import { ROUTE } from '../js/world.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };

test('a route worked out bit by bit is the same as one worked out at once', () => {
  for (const { id } of MAPS) {
    useMap(id); const w = new World();
    for (const a of SPAWNS) for (const b of SITES) {
      const whole = w.path(a.x, a.z, b.x, b.z, null, 0, b.y), s = w.search(a.x, a.z, b.x, b.z, null, 0, b.y); let steps = 0;
      while (!s.go(ROUTE)) { steps++; w.path(b.x, b.z, a.x, a.z, null, b.y, 0); assert.ok(steps < 200); } // something else looks for a way in between
      assert.ok(whole?.length); assert.deepEqual(s.way, whole);
    }
  }
});
test('no step of a match looks at more than a few thousand squares', () => {
  for (const { id } of MAPS) {
    const m = new Match({ map: id, player: false, seed: dice(11) }); m.prepare(); m.begin(); let worst = 0;
    while (['prep', 'action'].includes(m.phase)) { const was = m.world.looked; m.step(1 / 60); m.events.length = 0; worst = Math.max(worst, m.world.looked - was); }
    assert.ok(worst <= ROUTE * 2, `${id}: ${worst} squares in one step`); assert.ok(m.world.looked > ROUTE * 3, 'the bots did look for routes');
  }
});
test('a bot that has arrived stops, and keeps an eye on the ways in', () => {
  for (const { id } of MAPS) for (const seed of [5, 6]) {
    const m = new Match({ map: id, player: false, seed: dice(seed) }); m.prepare(); m.begin(); const idle = new Map(); let held = 0;
    while (['prep', 'action'].includes(m.phase)) {
      m.step(1 / 60); m.events.length = 0; if (m.phase !== 'action') continue;
      for (const f of m.fighters) { const b = f.brain, waits = f.alive && !b.foe && !f.busy && !f.kick && !f.vault && !f.rope && !b.act && !f.input.x && !f.input.z && f.pace < 0.02; held += waits; idle.set(f, waits && b.moving ? (idle.get(f) ?? 0) + 1 : 0); assert.ok(idle.get(f) < 45, `${id}: ${f.op} stands still but thinks it is walking`); }
    }
    assert.ok(held > 100);
  }
});
test('knocking out a teammate is not a kill', () => {
  const m = new Match({ map: 'house', seed: dice(3) }); m.prepare(); m.begin('hinges'); m.skipPrep(); const [a, b] = m.team('attack'), foe = m.team('defend')[0]; m.hurt(b, 500, a); assert.equal(a.kills, 0); m.hurt(foe, 500, a); assert.equal(a.kills, 1);
});
