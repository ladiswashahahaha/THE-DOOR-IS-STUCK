// The weather: what can be picked, that lightning is the same for everybody, and what it changes for the rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseSky, flashAt, skyOf, SKIES, strike } from '../js/weather.js';
import { Match } from '../js/match.js';

const dice = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
const round = (sky) => { const m = new Match({ map: 'house', sky, seed: dice(4) }); m.prepare(); m.begin(); return m; };

test('you get the weather you asked for, and any of them as a surprise', () => {
  for (const s of SKIES) { assert.equal(chooseSky(s.id), s); assert.equal(new Match({ map: 'house', sky: s.id, seed: dice(1) }).sky, s); } const seen = new Set(); for (let k = 0; k < SKIES.length; k++) seen.add(chooseSky('any', () => k / SKIES.length)); assert.equal(seen.size, SKIES.length); assert.equal(skyOf('nonsense').id, 'clear'); assert.ok(chooseSky('__proto__').name);
});
test('every kind has a look and a sound', () => {
  const sky = readFileSync(new URL('../js/sky.js', import.meta.url), 'utf8'), sound = readFileSync(new URL('../js/sound.js', import.meta.url), 'utf8'), air = sound.slice(sound.indexOf('const AIR')).split('};')[0]; for (const { id } of SKIES) { assert.match(sky, new RegExp(`\\n  ${id}: \\{ from`)); assert.match(air, new RegExp(`\\b${id}: `)); }
});
test('lightning comes from the clock alone, now and then, and is over quickly', () => {
  let lit = 0, strikes = 0; for (let t = 0; t < 330; t += 0.05) { const f = flashAt(t); assert.ok(f >= 0 && f <= 1); assert.equal(f, flashAt(t)); if (f > 0.05) lit += 0.05; } for (let n = 0; n < 30; n++) { const s = strike(n); if (s) { strikes++; assert.ok(s.at >= n * 11 && s.at < n * 11 + 11); assert.ok(flashAt(s.at + 0.01) > 0.3); } } assert.ok(strikes > 12 && strikes < 30); assert.ok(lit < 30);
});
test('fog hides people outside, and only there; heavy rain covers footsteps', () => {
  const clear = round('clear'), fog = round('fog'), storm = round('storm'), at = { x: 36, y: 1.6, z: 30 }; for (const m of [clear, fog]) Object.assign(m.fighters[1], { x: 36, y: 0, z: 8.5, shotAt: m.time });
  assert.ok(clear.seenFrom(clear.fighters[1], at) > skyOf('fog').far); assert.ok(fog.seenFrom(fog.fighters[1], at) <= skyOf('fog').far); const inside = { x: 14, y: 1.6, z: 9 }; for (const m of [clear, fog]) Object.assign(m.fighters[1], { x: 13, y: 0, z: 9 }); assert.equal(fog.seenFrom(fog.fighters[1], inside), clear.seenFrom(clear.fighters[1], inside));
  const far = (m, x, z, r) => { m.noise({ ...m.fighters[1], x, z, y: 0 }, r); return m.noises.at(-1).r; }; assert.ok(far(storm, 36, 8.5, 6) < far(clear, 36, 8.5, 6)); assert.equal(far(storm, 13, 9, 6), 6); assert.equal(far(storm, 36, 8.5, 40), 40, 'a gun is as loud as ever');
});
