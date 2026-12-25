"""Cuts the game's sounds out of real recordings. Needs numpy, scipy and ffmpeg. Not needed to play.

    python3 tools/sounds.py SRC

SRC holds the recordings (all CC0, see assets/sound/LICENSE.txt for who made them), as clones of these repositories:
    guns     github.com/buddingmonkey/FreeFirearmsSFXLibrary
    kenney   github.com/zuujis-cc0/opengameart-kenney-sound-effect
    oga-N    github.com/zuujis-cc0/opengameart-sound-effect-N
    kimpact  github.com/Boyquotes/kenney-impact-sounds-for-godot

Writes assets/sound/*.mp3, each a row of short takes after one click that marks where time starts (an mp3 begins a
little late, and how much differs per browser), and js/takes.js, which says where every take is.
"""
import json, os, subprocess, sys
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfiltfilt, resample_poly

SRC, HERE, SR = Path(sys.argv[1]), Path(__file__).resolve().parent.parent, 48000
G = 'guns/Master Tracks/'
AR, AK, SK, PPQ, C45, NOVA, MOSIN, SW, SAV = (G + d + '/' for d in ('AR-15', 'AK-47', 'Carl Gustav M45_Swedish K', 'Walther PPQ', '1911', 'Nova', 'Mosin Nagant', 'Smith & Wesson 642', 'Savage 10 .300 Blackout'))
METAL, FALL, HUNDRED, HUNDRED2 = 'oga-10/100-cc0-metal-and-wood-sfx/', 'oga-10/75-cc0-breaking-falling-hit-sfx/', 'oga-10/100-cc0-sfx/', 'oga-9/100-cc0-sfx-2/'
SHOP, BANG, HITS, WOOD, VOICE, TOWEL, SWISH = 'oga-11/68-workshop-sounds/', 'oga-9/25-cc0-bang-firework-sfx/', 'oga-12/37-hitspunches/', 'oga-12/35-wooden-crackshitsdestructions/', 'oga-12/15-vocal-male-strainhurtpainjump-sounds/', 'oga-12/12-wet-towel-hittingfallingpunching-floor-sounds/', 'oga-12/swish-bamboo-stick-weapon-swhoshes/'
FANT, KDD, RPG, STEP = 'oga-11/fantozzis-footsteps-grasssand-stone/', 'oga-11/different-steps-on-wood-stone-leaves-gravel-and-mud/', 'kenney/50-rpg-sound-effects/', 'kimpact/'

db = lambda x: 10 ** (x / 20)


@lru_cache(None)
def load(name):
    """A recording as one channel. The name may leave out folders and the ending."""
    folder, _, last = name.rpartition('/')
    hit = next((p for ext in ('wav', 'flac', 'ogg', 'mp3') for p in sorted((SRC / folder).rglob('*.' + ext)) if p.name in (last, f'{last}.{ext}', f'{last}.mp3.{ext}')), None)
    if not hit: raise SystemExit(f'Not found: {name}')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(hit), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).astype(np.float64)
    return a - a.mean()


def onsets(a, gap=0.15, over=-18):
    """Where something starts, in seconds."""
    n = SR // 100; e = 20 * np.log10(np.sqrt((a[:len(a) // n * n].reshape(-1, n) ** 2).mean(1)) + 1e-9); e -= e.max(); out = []
    for i in range(1, len(e)):
        if e[i] > over and e[max(0, i - 3):i].min() < e[i] - 10 and (not out or i / 100 - out[-1] > gap): out.append(i / 100)
    return out or [0]


def band(a, lo=None, hi=None, order=2):
    if lo: a = sosfiltfilt(butter(order, lo, 'high', fs=SR, output='sos'), a)
    if hi: a = sosfiltfilt(butter(order, hi, 'low', fs=SR, output='sos'), a)
    return a


def squeeze(a, ratio, most=26, soft=0.004):
    """Lifts the tail towards the peak, the way a microphone that is too close to a gun does."""
    n = int(SR * soft); e = np.sqrt(np.convolve(a * a, np.ones(n) / n, 'same')) + 1e-7
    step = SR // 2000; steps = e[:len(e) // step * step].reshape(-1, step).max(1); fall = np.exp(-step / (SR * 0.009)); v = 0.0; hold = []
    for x in steps: v = max(x, v * fall + x * (1 - fall)); hold.append(v)
    hold = np.interp(np.arange(len(a)), np.arange(len(hold)) * step, hold)
    return a * np.minimum((hold / hold.max()) ** -(1 - 1 / ratio), db(most))


def take(name, at=None, n=None, dur=0.5, rate=1.0, lo=None, hi=None, gain=0, squash=None, drive=0, low=0, fade=0.35, lead=0.003, delay=0.0):
    """One piece of a recording: from second `at`, or from the n-th thing that happens in it. At its own peak, plus gain."""
    a = load(name)
    if at is None:
        on = onsets(a); at = on[min(n or 0, len(on) - 1)]; w = a[int(max(0, at - 0.012) * SR):int((at + 0.03) * SR)]; big = np.abs(w)
        at = max(0, at - 0.012) + np.argmax(big > big.max() * 0.12) / SR - lead # the very first sign of it
    s = max(0, int(at * SR)); a = a[s:s + int(dur * rate * SR)].copy()
    if rate != 1: a = resample_poly(a, 200, round(200 * rate))
    if squash: a = squeeze(a, squash)
    if lo or hi: a = band(a, lo, hi)
    if low: a = a + band(a, 45, 170) * (db(low) - 1)
    a /= np.abs(a).max() + 1e-9
    if drive: a = np.tanh(a * db(drive)) / np.tanh(db(drive))
    k = int(len(a) * fade); a[len(a) - k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; r = min(48, len(a)); a[:r] *= np.linspace(0, 1, r)
    return np.concatenate([np.zeros(int(delay * SR)), a * db(gain)])


def mix(*parts):
    out = np.zeros(max(map(len, parts)))
    for p in parts: out[:len(p)] += p
    return out


def slide(a, length=0.72):
    """Something heavy pulled along: no hit at the start, it swells and dies away."""
    a = np.pad(a, (0, max(0, int(length * SR) - len(a))))[:int(length * SR)]; flat = squeeze(a, 2.2, most=16)
    return flat * np.sin(np.linspace(0, np.pi, len(a))) ** 0.7


def even(a, want=-13.5):
    """A bang has to have the same weight every time: evens out its first fifth of a second until that is `want` decibels loud."""
    loud = lambda x: 20 * np.log10(np.sqrt(np.mean((x[:SR // 5] / np.abs(x).max() * 0.89) ** 2)) + 1e-9); lo, hi = 1.0, 3.5
    if loud(a) >= want: return a
    for _ in range(9):
        r = (lo + hi) / 2; lo, hi = (r, hi) if loud(squeeze(a, r, most=14)) < want else (lo, r)
    return squeeze(a, hi, most=14)


def shots(names, dur=1.1, ratio=2.9, low=5, drive=15, **more): return [take(f, n=i, dur=dur, squash=ratio, low=low, drive=drive, fade=0.6, **{'lo': 42, **more}) for f, count in names for i in range(count)]


def loop(name, at, dur, over=1.0, **filters):
    """A stretch that can go round: its end is blended into its start."""
    a = band(load(name)[int(at * SR):int((at + dur + over) * SR)], filters.get('lo'), filters.get('hi')); k = int(over * SR); t = np.linspace(0, np.pi / 2, k)
    body = a[:len(a) - k].copy(); body[:k] = body[:k] * np.sin(t) + a[len(a) - k:] * np.cos(t); return body / (np.abs(body).max() + 1e-9)


# ---------- Guns: as heard behind them, and from far away ----------
guns = {
    'rifle': shots([(AR + 'D_31', 3), (AR + 'D_32', 2)]), 'rifle_far': shots([(AR + 'D_25', 2), (AR + 'D_26', 2)], dur=1.7, ratio=2.2, low=2, drive=9),
    'lmg': shots([(AK + 'C_25', 5)]), 'lmg_far': shots([(AK + 'C_17', 2), (AK + 'C_23', 1)], dur=1.7, ratio=2.2, low=2, drive=9),
    'smg': shots([(SK + 'G_25', 3), (SK + 'G_31', 3)], dur=0.8), 'smg_far': shots([(SK + 'G_13', 3)], dur=1.4, ratio=2.1, low=2, drive=9),
    'autopistol': shots([(PPQ + 'X_39', 3), (PPQ + 'X_41', 3)], dur=0.8), 'autopistol_far': shots([(PPQ + 'X_31', 2), (PPQ + 'X_33', 2)], dur=1.4, ratio=2.1, low=2, drive=9),
    'pistol': shots([(C45 + 'A_41', 3), (C45 + 'A_42', 2)], dur=1.0), 'pistol_far': shots([(C45 + 'A_39', 2), (C45 + 'A_40', 2)], dur=1.6, ratio=2.1, low=2, drive=9),
    'revolver': shots([(SW + 'V_25', 2), (SW + 'V_27', 2)], dur=1.1, low=7, drive=16), 'revolver_far': shots([(SW + 'V_21', 2), (SW + 'V_23', 2)], dur=1.7, ratio=2.1, low=2, drive=9),
    'shotgun': shots([(NOVA + 'O_19', 2), (NOVA + 'O_21', 2)], dur=1.4, low=7, drive=16), 'shotgun_far': shots([(NOVA + 'O_15', 2), (NOVA + 'O_17', 2)], dur=2.0, ratio=2.2, low=3, drive=9),
    'marksman': shots([(MOSIN + 'M_19', 3), (MOSIN + 'M_21', 2)], dur=1.4, low=6, drive=16), 'marksman_far': shots([(MOSIN + 'M_23', 3)], dur=2.0, ratio=2.2, low=3, drive=9),
    'hush': shots([(SAV + 'T_29', 2), (SAV + 'T_31', 2)], dur=0.6, ratio=1.7, low=3, drive=9, hi=9000), 'hush_small': shots([(PPQ + 'X_29', 6)], dur=0.4, ratio=1.5, low=3, drive=9, hi=9000),
    'snap': [take(AR + f, n=i, dur=0.045, lo=1800, squash=1.6, fade=0.7) for f, i in (('D_31', 0), ('D_31', 1), ('D_32', 0), ('D_32', 1))],
}
for name in ('rifle', 'lmg', 'smg', 'autopistol', 'pistol', 'revolver', 'shotgun', 'marksman'): guns[name] = [even(a, -13 if name in ('shotgun', 'marksman', 'revolver') else -14) for a in guns[name]]
part = lambda f, n=0, dur=0.35, **k: take(f, n=n, dur=dur, squash=1.4, lo=90, **k)
# ---------- What hands do to them ----------
guns |= {
    'rifle_out': [part(AR + 'D_5', dur=0.5)], 'rifle_in': [part(AR + 'D_4', dur=0.5)], 'rifle_bolt': [part(AR + 'D_13'), part(AR + 'D_7')],
    'lmg_out': [part(AK + 'C_11', dur=0.45)], 'lmg_in': [part(AK + 'C_10', dur=0.45)], 'lmg_bolt': [mix(part(AK + 'C_12', gain=-3), part(AK + 'C_13', delay=0.24))],
    'smg_out': [part(SK + 'G_9')], 'smg_in': [part(SK + 'G_8')], 'smg_bolt': [part(SK + 'G_10', dur=0.5)],
    'pistol_out': [part(C45 + 'A_5', dur=0.4)], 'pistol_in': [part(C45 + 'A_4')], 'pistol_bolt': [part(C45 + 'A_17')],
    'autopistol_out': [part(PPQ + 'X_5')], 'autopistol_in': [part(PPQ + 'X_4')], 'autopistol_bolt': [part(PPQ + 'X_17')],
    'marksman_out': [part(AK + 'C_11', dur=0.45, rate=0.9)], 'marksman_in': [part(AK + 'C_10', dur=0.45, rate=0.9)], 'marksman_bolt': [part(MOSIN + 'M_6', dur=0.4)],
    'revolver_out': [mix(part(SW + 'V_11', gain=-3), part(SW + 'V_3', dur=0.5, delay=0.3))], 'revolver_in': [part(SW + 'V_2', n=i, dur=0.3) for i in (0, 1, 2)], 'revolver_bolt': [part(SW + 'V_12')],
    'revolver_open': [part(SW + 'V_11')], 'revolver_eject': [part(SW + 'V_3', dur=0.6), part(SW + 'V_3', dur=0.6, rate=1.05)],
    'shotgun_in': [take(NOVA + 'O_3', at=t, dur=0.55, squash=1.4) for t in (1.34, 6.86, 11.65)], 'pump': [take(NOVA + 'O_6', at=1.0, dur=0.55, squash=1.4)],
    'dry': [part(AR + 'D_16', dur=0.2), part(C45 + 'A_19', dur=0.2)], 'safety': [part(AR + 'D_20', dur=0.15), part(AK + 'C_4', n=1, dur=0.15)],
}

# ---------- Feet and clothes ----------
sole = lambda i, gain=-15: take(FANT + f'Fantozzi-Stone{"LR"[i % 2]}{i % 3 + 1}', at=0, dur=0.16, lo=1200, gain=gain)
hits = {
    'wood': [mix(take(f, dur=0.26, lo=45, hi=5000), sole(i)) for i, f in enumerate([HUNDRED2 + 'sfx100v2_footstep_wood_01', HUNDRED2 + 'sfx100v2_footstep_wood_03', HUNDRED2 + 'sfx100v2_footstep_wood_04', KDD + 'wood03', KDD + 'wood01', HUNDRED2 + 'sfx100v2_footstep_wood_03'])],
    'tile': [take(FANT + f'Fantozzi-Stone{s}{i}', at=0, dur=0.3, lo=60, hi=9000, low=4) for i in (1, 2, 3) for s in 'LR'],
    'soft': [mix(take(STEP + f'footstep_carpet_00{i}', at=0, dur=0.16, rate=r, lo=45), take(RPG + c, dur=0.2, gain=-20, lo=300)) for i, r, c in ((0, 1, 'cloth1'), (1, 0.94, 'cloth2'), (3, 1.05, 'cloth4'), (0, 0.9, 'cloth2'), (1, 1.08, 'cloth1'), (3, 0.95, 'cloth4'))],
    'grass': [take(FANT + f'Fantozzi-Sand{s}{i}', at=0, dur=0.34, hi=5200) for i in (1, 2, 3) for s in 'LR'],
    'cloth': [take(RPG + f, dur=0.45, lo=120, squash=1.5) for f in ('cloth1', 'cloth2', 'clothBelt', 'clothBelt2', 'handleSmallLeather')],
    'strap': [take(RPG + f, dur=0.35, lo=300, hi=9000) for f in ('beltHandle1', 'beltHandle2', 'metalClick', 'handleSmallLeather2')],
    'land': [mix(take(HITS + h, dur=0.4, hi=2500), take(FANT + s, at=0, dur=0.3, gain=-6), take(RPG + 'clothBelt', dur=0.5, gain=-14)) for h, s in (('hit02', 'Fantozzi-StoneL1'), ('hit07', 'Fantozzi-StoneR2'))],
    'body': [mix(take(TOWEL + t, at=0, dur=0.5, hi=1800, low=4), take(SHOP + 'workshop - thuds', n=i, dur=0.4, gain=-5, hi=2500), take(RPG + 'clothBelt2', dur=0.7, gain=-12), take(SHOP + 'workshop - tool clatter', dur=0.6, gain=-19, hi=7000, delay=0.05)) for i, t in enumerate(('wet_towel_on_floor-05', 'wet_towel_on_floor-10', 'wet_towel_on_floor-09'))],
    'swing': [take(SWISH + f'swosh-{i}', dur=0.36, hi=3000) for i in (11, 12, 16, 20)],
    # ---------- Bullets arriving ----------
    'plaster': [mix(take(f, dur=0.2, hi=6500, low=6), take(FALL + g, dur=0.5, gain=-9, delay=0.03, hi=7000)) for f, g in ((METAL + 'wood_hit_07', 'bfh1_rock_falling_08'), (METAL + 'wood_hit_08', 'bfh1_rock_falling_04'), (FALL + 'bfh1_hit_08', 'bfh1_rock_falling_07'), (METAL + 'wood_hit_05', 'bfh1_rock_falling_05'))],
    'hard': [mix(take(FALL + f, dur=0.28, low=5), take(FALL + g, dur=0.45, gain=-13, delay=0.05)) for f, g in (('bfh1_rock_hit_01', 'bfh1_rock_falling_07'), ('bfh1_hit_09', 'bfh1_rock_falling_08'), ('bfh1_hit_10', 'bfh1_rock_falling_04'), ('bfh1_hit_13', 'bfh1_rock_falling_06'))],
    'steel': [take(FALL + f, at=0, dur=0.5) for f in ('bfh1_metal_hit_02', 'bfh1_metal_hit_04', 'bfh1_metal_hit_06', 'bfh1_metal_hit_03')],
    'flesh': [take(HITS + f'hit{i}', dur=0.35, hi=4500) for i in (28, 29, 26, 36, 27)], 'hurt': [mix(take(HITS + f'hit{i}', dur=0.4, low=5, hi=3500), take(RPG + 'clothBelt', dur=0.4, gain=-14)) for i in (34, 35, 24)],
    'grunt': [take(VOICE + f'slightscream-{i}', at=0, dur=0.7, hi=5000, fade=0.2) for i in ('01', '03', '06', '08', '11', '14')],
    'casing': [take(SHOP + 'workshop - ' + f, n=n, dur=0.4, lo=2000, fade=0.7) for f, n in (('dull pings 3', 0), ('dull pings 3', 1), ('dull pings 3', 2), ('dull pings', 0), ('dull pings', 2))],
    # ---------- The house coming apart ----------
    'scuff': [mix(take(FANT + f'Fantozzi-Sand{s}2', at=0, dur=0.3, lo=300, hi=5000), take(RPG + c, dur=0.4, gain=-4, lo=120)) for s, c in (('L', 'cloth1'), ('R', 'clothBelt2'))],
    'boot': [mix(take(HITS + h, dur=0.4, low=7, hi=3000), take(METAL + w, dur=0.4, low=6, drive=6), take(HUNDRED + g, dur=0.5, gain=-3), sole(i, -10)) for i, (h, w, g) in enumerate((('hit34', 'wood_slam_04', 'slam_03'), ('hit24', 'wood_slam_03', 'slam_02'), ('hit35', 'wood_slam_01', 'door_close_04')))],
    'strain': [mix(take(WOOD + c, n=n, dur=0.5), take(RPG + 'metalLatch', dur=0.25, gain=-9, delay=0.02), take(RPG + k, dur=0.6, gain=-9, delay=0.08)) for c, n, k in (('crack07', 0, 'creak1'), ('crack08', 1, 'creak2'), ('crack10', 0, 'creak3'))],
    'splinter': [mix(take(WOOD + c, dur=1.0), take(METAL + w, dur=0.5, gain=-4), take(RPG + 'metalLatch', dur=0.25, gain=-10, delay=0.02)) for c, w in (('crack05', 'wood_breaking_01'), ('crack04', 'wood_breaking_02'), ('crack06', 'wood_cracking_02'))],
    'burst': [mix(take(WOOD + w, dur=1.3, low=4), take(WOOD + c, dur=0.9, gain=-2), take(METAL + 'metal_falling_02', dur=0.7, gain=-14, delay=0.1), take(METAL + 'metal_hit_03', dur=0.4, gain=-9)) for c, w in (('crack05', 'impactwood13'), ('crack01', 'impactwood12'))],
    'slam': [mix(take(HUNDRED + 'slam_02', dur=0.6, low=7), take(METAL + w, dur=0.45, low=5), take(SHOP + 'workshop - wood clatter', dur=0.7, gain=-7, delay=0.07), take(SHOP + 'workshop - wood clap 2', dur=0.5, gain=-6)) for w in ('wood_slam_03', 'wood_slam_04')],
    'hammer': [take(SHOP + 'workshop - wood hammering', n=i, dur=0.36, hi=7000) for i in (1, 4, 7, 10, 13)],
    'crash': [mix(take(WOOD + w, dur=1.0), take(FALL + r, dur=0.9, gain=-4), take(FALL + s, dur=0.8, gain=-9, delay=0.22, hi=7500)) for w, r, s in (('impactwood11', 'bfh1_rock_breaking_01', 'bfh1_rock_falling_01'), ('impactwood23', 'bfh1_rock_breaking_02', 'bfh1_rock_falling_03'), ('impactwood15', 'bfh1_rock_breaking_03', 'bfh1_rock_falling_09'))],
    'crack': [take(WOOD + f, dur=0.8) for f in ('crack01', 'crack04', 'crack05', 'crack06')],
    'glass': [mix(take(a, dur=1.2), take(FALL + b, at=0, dur=0.8, gain=-9, delay=0.35), take(HUNDRED + c, dur=0.7, gain=-12, delay=0.1)) for a, b, c in (('oga-11/glass-break/glass_breaking', 'bfh1_glass_falling_02', 'glass_04'), (FALL + 'bfh1_glass_breaking_06', 'bfh1_glass_falling_04', 'glass_05'), (FALL + 'bfh1_glass_breaking_03', 'bfh1_glass_falling_03', 'glass_04'))],
    'boom': [mix(take(MOSIN + 'M_21', n=i, dur=1.6, rate=0.62, squash=2.8, low=8, drive=9, fade=0.7), take(BANG + b, dur=1.3, gain=-3, low=6, squash=1.5), take('oga-9/cannon-fire/cannon_fire_0', at=0, dur=3.2, gain=-4), take(FALL + 'bfh1_rock_breaking_01', dur=1.1, gain=-13, delay=0.22), take(WOOD + 'impactwood21', dur=2.2, gain=-15, delay=0.35), take(FALL + 'bfh1_falling_01', dur=1.0, gain=-17, delay=0.9)) for i, b in ((0, 'cannon_02'), (1, 'bang_10'))],
    'flash': [mix(take(NOVA + 'O_21', n=i, dur=1.4, rate=1.12, squash=2.8, drive=9, fade=0.7), take(BANG + b, dur=1.0, gain=-5)) for i, b in ((0, 'cannon_05'), (1, 'bang_05'))],
    # ---------- Gear ----------
    'hiss': [mix(take(HUNDRED2 + 'sfx100v2_air_03', at=0, dur=0.28), take('oga-3/compressed-gas-leak-sfx/compressed_gas_leak_0', at=0, dur=2.0, gain=-5, hi=8000, fade=0.7))], 'spray': [take(HUNDRED2 + 'sfx100v2_air_01', at=0, dur=2.4, lo=200, fade=0.4)],
    'clink': [take(SHOP + 'workshop - ' + f, dur=0.5, hi=9000) for f in ('clink thud', 'clink1', 'clink')], 'thunk': [mix(take(METAL + 'metal_slam_01', dur=0.55), take(SHOP + 'workshop - clink thud', dur=0.5, gain=-10))],
    'breath': [take('oga-10/breathing-tired/breathing tired', at=t, dur=d, lo=250, hi=7000, fade=0.45) for t, d in ((0.08, 0.7), (1.24, 0.75), (2.42, 0.7))],
    'heart': [take('oga-11/heartbeat-sounds/heartbeat_slow_0', at=0, dur=0.62, drive=9, hi=600, fade=0.3)], # driven, so that small speakers have something to play
    'kill': [mix(take(HITS + 'hit05', dur=0.2, hi=1400, low=5, gain=-1), take(METAL + 'metal_hit_01', dur=0.16, lo=900, gain=-1), take(SHOP + 'workshop - dull ping', dur=0.4, lo=1500, rate=0.8, gain=-5, delay=0.045, fade=0.8))],
    'haul': [slide(mix(take(FANT + f'Fantozzi-Sand{f}', at=0, dur=0.42, rate=0.55, lo=90, hi=2200), take(RPG + c, dur=0.5, rate=0.62, lo=80, gain=-2), take(RPG + 'handleSmallLeather2', dur=0.3, gain=-15, lo=300, delay=0.3))) for f, c in (('L1', 'clothBelt'), ('R1', 'clothBelt2'), ('L3', 'cloth1'), ('R3', 'cloth2'))],
    'magazine': [mix(take(SHOP + f'workshop - metal drop{n}', dur=0.55, lo=250, hi=6500, rate=r), take(SHOP + 'workshop - thuds', n=i, dur=0.3, gain=-4, hi=1500)) for i, (n, r) in enumerate(((' 2', 0.85), (' 3', 0.85), ('', 0.9)))],
    'pin': [mix(take(RPG + 'metalClick', dur=0.12, lo=500), take(METAL + k, dur=0.4, lo=1500, gain=-6, delay=0.09)) for k in ('keys_02', 'keys_04')],
    'wrap': [mix(take(HUNDRED + 'paper_04', dur=0.6, lo=300), take(RPG + 'cloth3', dur=0.45, gain=-3, delay=0.1)), mix(take(HUNDRED + 'paper_02', dur=0.5, lo=300), take(RPG + 'cloth1', dur=0.45, gain=-3, delay=0.15))],
    'drill': [take(SHOP + 'workshop - drill5', at=0.05, dur=2.5, lo=90, squash=1.3, fade=0.1)], 'aid': [mix(take(RPG + 'cloth1', dur=0.6), take(HUNDRED + 'paper_01', dur=0.6, gain=-4, delay=0.5), take(HUNDRED + 'paper_03', dur=0.6, gain=-4, delay=1.1))],
    'nails': [take(SHOP + 'workshop - rummaging through nails', n=i, dur=0.7) for i in (1, 6, 12)], 'click': [take(HUNDRED2 + 'sfx100v2_switch_01', dur=0.2), take(HUNDRED2 + 'sfx100v2_switch_02', dur=0.2)], 'latch': [take(RPG + 'metalLatch', dur=0.25), take(RPG + 'metalClick', dur=0.4)],
    'shutter': [take('oga-10/camera/photo', at=0.08, dur=0.7)], 'radio': [take('oga-8/radio-noise-1/radio_noise_loop', at=t, dur=0.32, lo=350, hi=3400, fade=0.06) for t in (6.0, 21.0, 34.0)],
}
night = {
    'crickets': [loop('oga-9/crickets-ambient-noise-loopable/crickets_1', 0.3, 9.5)], 'wind': [loop('oga-8/park-ambiences/park_ambience_wind', 40, 18, 2, lo=70, hi=2500)], 'motor': [loop('oga-3/motor-sound-effect/motor_looping_0', 0.02, 0.8, 0.12)],
}


def pack(name, sounds, quality):
    row, index, now = [np.zeros(int(0.2 * SR))], {}, 0.2; row[0][int(0.1 * SR):int(0.1 * SR) + 24] = 0.9
    for key, takes in sounds.items():
        index[key] = []
        for a in takes:
            a = a / np.abs(a).max() * 0.89; index[key].append([round(now - 0.1, 4), round(len(a) / SR, 4)]); gap = np.zeros(int(np.ceil((len(a) / SR + 0.06) * 100) / 100 * SR) - len(a)); row += [a, gap]; now += (len(a) + len(gap)) / SR
    out = HERE / 'assets/sound' / f'{name}.mp3'; out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', str(quality), str(out)], input=np.concatenate(row).astype(np.float32).tobytes(), check=True)
    print(f'{name}: {sum(map(len, sounds.values()))} takes, {now:.0f} s, {os.path.getsize(out) / 1e6:.2f} MB'); return index


if __name__ == '__main__':
    index = {n: pack(n, s, q) for n, s, q in (('guns', guns, 2), ('house', hits, 2), ('night', night, 5))}
    (HERE / 'js/takes.js').write_text('// Written by tools/sounds.py: where every take is in assets/sound/*.mp3, as [seconds after the click, length].\nexport const TAKES = ' + json.dumps(index, separators=(',', ':')).replace('},"', '},\n"') + ';\n')
