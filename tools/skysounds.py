"""Cuts the sounds of the weather out of real recordings. Needs numpy, scipy and ffmpeg. Not needed to play.

    python3 tools/skysounds.py SRC

SRC holds clones of github.com/zuujis-cc0/opengameart-sound-effect-N as oga-N (all CC0, see assets/sound/LICENSE.txt).
Writes assets/sound/sky.mp3, which the game only fetches when there is weather to hear, and js/skytakes.js.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, sosfiltfilt

SRC, HERE, SR = Path(sys.argv[1]), Path(__file__).resolve().parent.parent, 48000


def load(name, at=0, dur=None, lo=None, hi=None):
    cut = ['-ss', str(at)] + (['-t', str(dur)] if dur else [])
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', str(SRC / name), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    if lo: a = sosfiltfilt(butter(2, lo, 'high', fs=SR, output='sos'), a)
    if hi: a = sosfiltfilt(butter(2, hi, 'low', fs=SR, output='sos'), a)
    return a - a.mean()


def loop(name, at, dur, over=1.5, **more):
    """A piece whose end runs into its own beginning."""
    a = load(name, at, dur + over, **more); m = int(dur * SR); n = min(int(over * SR), len(a) - m); t = np.linspace(0, np.pi / 2, n); b = a[:m].copy()
    b[:n] = b[:n] * np.sin(t) + a[m:m + n] * np.cos(t); return b


def even(a, wide=2.0):
    """Takes out slow swells, so that nobody hears the loop come round."""
    n = int(wide * SR); p = np.maximum(fftconvolve(np.concatenate([a[-n:], a, a[:n]]) ** 2, np.hanning(n) / np.hanning(n).sum(), 'same')[n:-n], 0); return a * np.sqrt(np.median(p) / (p + 1e-12)) ** 0.8


def take(name, at=0, dur=None, rise=0.004, fade=0.3, **more):
    a = load(name, at, dur, **more); r, f = int(rise * SR), int(fade * len(a)); a[:r] *= np.linspace(0, 1, r); a[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; return a


STORM, SNOW = 'oga-9/rain-long-thunder/rain-thunder.ogg', 'oga-12/4-dry-snow-steps/qubodup-snow_steps_dry_0/qubodup-snow_steps_dry/snow_step_dry-0%d.flac'
sounds = {
    'rain': [even(loop('oga-11/rain-loopable/Rain OGG/1.ogg', 1, 16, lo=90))], 'downpour': [even(loop('oga-11/rain-loopable/Rain OGG/2.ogg', 8, 14, lo=70))],
    'pane': [even(loop('oga-8/rain-on-window-loop/rain_on_window_loop.wav', 0, 9.4, 1.3, lo=80))], 'birds': [loop('oga-10/ambient-bird-sounds/birds-isaiah658_0.ogg', 0.4, 28, 1.5, lo=500)],
    'thunder': [take(STORM, 20.9, 13, fade=0.75, hi=6000), take(STORM, 24.6, 11, rise=0.5, fade=0.7, hi=3500), take(STORM, 32.4, 11.5, rise=0.9, fade=0.6, hi=1800), take('oga-9/100-cc0-sfx-2/sfx_100_v2/sfx100v2_thunder_01.ogg', 0.4, 4.6, rise=0.1)],
    'snow': [take(SNOW % i, 0, 0.42, fade=0.35, lo=80) for i in (1, 2, 3, 4)],
}
row, index, now = [np.zeros(int(0.2 * SR))], {}, 0.2; row[0][int(0.1 * SR):int(0.1 * SR) + 24] = 0.9 # the click that marks where time starts
for key, takes in sounds.items():
    index[key] = []
    for a in takes:
        a = a / np.abs(a).max() * 0.89 if key in ('thunder', 'snow') else np.tanh(a / np.sqrt((a ** 2).mean()) * 0.11 / 0.8) * 0.8
        index[key].append([round(now - 0.1, 4), round(len(a) / SR, 4)]); gap = np.zeros(int(np.ceil((len(a) / SR + 0.06) * 100) / 100 * SR) - len(a)); row += [a, gap]; now += (len(a) + len(gap)) / SR
out = HERE / 'assets/sound/sky.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '5', str(out)], input=np.concatenate(row).astype(np.float32).tobytes(), check=True)
(HERE / 'js/skytakes.js').write_text('// Written by tools/skysounds.py: where every take is in assets/sound/sky.mp3, as [seconds after the click, length].\nexport const SKY_TAKES = ' + json.dumps(index, separators=(',', ':')) + ';\n')
print(f'{now:.0f} s, {out.stat().st_size / 1e6:.2f} MB')
