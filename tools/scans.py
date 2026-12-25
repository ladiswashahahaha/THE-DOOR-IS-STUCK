"""Photo-scanned surfaces from Poly Haven (CC0) for assets/tex. Each keeps the overall colour the game already had, so rooms stay as planned.
Run with: python3 scans.py FOLDER_FOR_DOWNLOADS   (needs numpy and Pillow)
With 2k after it, it makes the sharper set in assets/tex/fine that only the Ultra picture setting loads."""
import io, os, sys, urllib.request
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/assets/tex/'; CACHE = sys.argv[1]; os.makedirs(CACHE, exist_ok=True); FINE = '2k' in sys.argv[2:]; SIZE = '2k' if FINE else '1k'; OUT = HERE + 'fine/' if FINE else HERE; os.makedirs(OUT, exist_ok=True)
# ours: scan, quarter turns, how much of our old colour to keep, contrast
SCANS = {'brick': ('red_brick', 0, .5, 1.9), 'floor': ('wood_floor', 1, .6, 1.7), 'paint': ('painted_plaster_wall', 0, 1, 1.9), 'ceil': ('plastered_wall', 0, 1, 1.4), 'tile': ('floor_tiles_06', 0, .35, 1.1),
         'grass': ('grass_ground', 0, .6, 1.3), 'concrete': ('concrete_floor_02', 0, .8, .8), 'shingle': ('roof_slates_02', 0, .85, 1), 'siding': ('weathered_plank_siding', 0, .9, 1.2), 'carpet': ('dirty_carpet', 0, 1, .8),
         'walnut': ('walnut_veneer_02', 0, .9, 1.5), 'pine': ('oak_veneer_01', 1, .7, 1.2)}
OVER = {'wallpaper': ('white_plaster_02', .8), 'pines': ('white_plaster_02', .8), 'rug': ('dirty_carpet', .6)}   # our own patterns, with a scan's unevenness on top
def scan(n, k):
    f = f'{CACHE}/{n}_{k}{"_2k" if FINE else ""}.jpg'
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{SIZE}/{n}/{n}_{k}_{SIZE}.jpg', headers={'User-Agent': 'game-build/1.0'}), timeout=60).read())
    return Image.open(f).convert('RGB')
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, None) ** (1 / 2.4) - .055)
arr = lambda i: np.asarray(i, np.float32) / 255; pic = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
def turned(n):   # a normal map turned a quarter: the picture turns, and so do the slopes in it
    return pic(np.stack([1 - n[..., 1], n[..., 0], n[..., 2]], -1))
def old(name): f = f'{CACHE}/old_{name}_c.webp'; os.path.exists(f) or open(f, 'wb').write(open(HERE + name + '_c.webp', 'rb').read()); return lin(arr(Image.open(f).convert('RGB')))
for name, (src, turn, keep, contrast) in SCANS.items():
    c = lin(arr(scan(src, 'diff'))); n = scan(src, 'nor_gl'); a = None if FINE else scan(src, 'arm'); mean = c.mean((0, 1)); aim = mean ** (1 - keep) * old(name).mean((0, 1)) ** keep
    c = (c / mean) ** contrast; c = c / c.mean((0, 1)) * aim; c = pic(srgb(np.clip(c, 0, 1)))
    if turn: c = c.transpose(Image.ROTATE_90); a = a and a.transpose(Image.ROTATE_90); n = turned(arr(n.transpose(Image.ROTATE_90)))
    c.save(OUT + name + '_c.webp', quality=74 if FINE else 80, method=6); n.save(OUT + name + '_n.webp', quality=76 if FINE else 82, method=6)
    if FINE: print(name, end=' ', flush=True); continue
    a.resize((512, 512), Image.LANCZOS).save(HERE + name + '_r.webp', quality=78, method=6); print(name, end=' ')
for name, (src, k) in () if FINE else OVER.items():
    c = old(name); g = lin(arr(scan(src, 'diff').resize(c.shape[1::-1], Image.LANCZOS))).mean(2, keepdims=True); g = (g / g.mean()) ** k
    pic(srgb(np.clip(c * g, 0, 1))).save(HERE + name + '_c.webp', quality=82, method=6); scan(src, 'nor_gl').save(HERE + name + '_n.webp', quality=80, method=6); print(name, end=' ')
