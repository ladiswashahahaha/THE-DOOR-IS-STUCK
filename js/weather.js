// What it is like outside: the time of day and the weather. The same for everybody in a match. Nothing here draws anything:
// js/sky.js does that, and js/sound.js does the noise. This is the list, what it changes for the rules, and when lightning strikes.

// glow: how well somebody outside stands out (0 black, 1 lit). far: metres you can see out there. hush: what is left of the
// sound of somebody moving about outside.
export const SKIES = [
  { id: 'clear', name: 'Clear night', glow: 0.35, far: 99, hush: 1 },
  { id: 'rain', name: 'Rain', glow: 0.28, far: 28, hush: 0.7 },
  { id: 'storm', name: 'Thunderstorm', glow: 0.22, far: 24, hush: 0.6 },
  { id: 'fog', name: 'Fog', glow: 0.35, far: 13, hush: 0.9 },
  { id: 'snow', name: 'Snow', glow: 0.5, far: 26, hush: 0.85 },
  { id: 'dusk', name: 'Sunset', glow: 0.8, far: 99, hush: 1 },
  { id: 'dawn', name: 'Early morning', glow: 0.65, far: 45, hush: 1 },
];
export const skyOf = (id) => SKIES.find((s) => s.id === id) ?? SKIES[0];
/** The one that was asked for. Anything else, 'any' too, is a surprise. */
export const chooseSky = (id, random = Math.random) => SKIES.find((s) => s.id === id) ?? SKIES[Math.floor(random() * SKIES.length)];

// ---------- Lightning ----------
// Worked out from the time in the match and nothing else, so everybody online sees the same flash without a word being sent.
const EVERY = 11, dice = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** The strike in a stretch of time, if there is one: when, how many metres away, and from which side. */
export function strike(n) { return n < 0 || dice(n, 1) < 0.25 ? null : { n, at: (n + 0.1 + dice(n, 2) * 0.7) * EVERY, far: 250 + 2200 * dice(n, 3) ** 1.5, turn: dice(n, 4) * 6.283 }; }
export const strikeAt = (time) => strike(Math.floor(time / EVERY));
/** How bright the sky is lit up right now, 0 to 1: one flash, and a weaker one right behind it. */
export function flashAt(time) {
  const s = strikeAt(time), t = s ? time - s.at : -1; if (t < 0 || t > 1.2) return 0; const near = 1 - 0.55 * (s.far / 2450);
  return near * Math.min(1, Math.exp(-t * 9) + (t > 0.34 ? 0.55 * Math.exp(-(t - 0.34) * 5) : 0));
}
