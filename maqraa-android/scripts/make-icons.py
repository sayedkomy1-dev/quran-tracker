#!/usr/bin/env python3
"""Regenerate every launcher icon and splash image for the Maqraa Android shell.

Source of truth: icon-512.png in the repository root (the portal's own PWA icon).
Run from the maqraa-android folder:  python3 scripts/make-icons.py
"""
import os
import sys

# The Capacitor template ships res/values/ic_launcher_background.xml, and our own
# res/values/colors.xml defines the same colour, so the resource merge fails with
# "Duplicate resources". Drop the generated file before anything else runs.
_BG = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   'android', 'app', 'src', 'main', 'res', 'values',
                   'ic_launcher_background.xml')
if os.path.exists(_BG):
    os.remove(_BG)
    print('make-icons: removed generated ic_launcher_background.xml (duplicate colour)')

try:
    from PIL import Image, ImageDraw
except ModuleNotFoundError:
    # Pillow is only needed to REGENERATE the icons. When it is missing (for example
    # on a CI runner) and the icons are already in the tree, keep them and exit clean.
    res = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                       'android', 'app', 'src', 'main', 'res')
    have = 0
    for _root, _dirs, _files in os.walk(res):
        have += sum(1 for f in _files if f.endswith('.png'))
    if have:
        print('make-icons: Pillow not installed; %d icons already present, nothing to do' % have)
        sys.exit(0)
    raise

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, '..', 'icon-512.png')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
CREAM = (247, 235, 214)
BG = (0x20, 0x23, 0x29, 255)
SS = 4

src = Image.open(SRC).convert('RGBA')
W, H = src.size
px = src.load()
xs, ys = [], []
for y in range(H):
    for x in range(W):
        r, g, b, a = px[x, y]
        if abs(r - CREAM[0]) + abs(g - CREAM[1]) + abs(b - CREAM[2]) > 60:
            xs.append(x); ys.append(y)
x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
radius = max(x1 - x0, y1 - y0) / 2 + 2


def circle_emblem(diameter):
    d = int(diameter)
    big = src.crop((int(cx - radius), int(cy - radius), int(cx + radius), int(cy + radius))).resize((d * SS, d * SS), Image.LANCZOS)
    mask = Image.new('L', (d * SS, d * SS), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, d * SS - 1, d * SS - 1), fill=255)
    out = Image.new('RGBA', (d * SS, d * SS), (0, 0, 0, 0))
    out.paste(big, (0, 0), mask)
    return out.resize((d, d), Image.LANCZOS)


def masked(img, kind):
    d = img.size[0]
    mask = Image.new('L', (d * SS, d * SS), 0)
    draw = ImageDraw.Draw(mask)
    if kind == 'circle':
        draw.ellipse((0, 0, d * SS - 1, d * SS - 1), fill=255)
    else:
        draw.rounded_rectangle((0, 0, d * SS - 1, d * SS - 1), radius=int(d * SS * 0.18), fill=255)
    out = Image.new('RGBA', (d * SS, d * SS), (0, 0, 0, 0))
    out.paste(img.resize((d * SS, d * SS), Image.LANCZOS), (0, 0), mask)
    return out.resize((d, d), Image.LANCZOS)


DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

for name, scale in DENSITIES.items():
    out_dir = os.path.join(RES, 'mipmap-' + name)
    os.makedirs(out_dir, exist_ok=True)
    masked(src, 'rounded').save(os.path.join(out_dir, 'ic_launcher.png'))
    masked(src, 'circle').save(os.path.join(out_dir, 'ic_launcher_round.png'))
    canvas = int(108 * scale)
    fg = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    emblem = circle_emblem(canvas * 0.64)
    fg.paste(emblem, ((canvas - emblem.size[0]) // 2, (canvas - emblem.size[1]) // 2), emblem)
    fg.save(os.path.join(out_dir, 'ic_launcher_foreground.png'))

SPLASH = {
    'port-mdpi': (320, 480), 'port-hdpi': (480, 800), 'port-xhdpi': (720, 1280),
    'port-xxhdpi': (960, 1600), 'port-xxxhdpi': (1280, 1920),
    'land-mdpi': (480, 320), 'land-hdpi': (800, 480), 'land-xhdpi': (1280, 720),
    'land-xxhdpi': (1600, 960), 'land-xxxhdpi': (1920, 1280),
}
for name, (w, h) in SPLASH.items():
    out_dir = os.path.join(RES, 'drawable-' + name)
    os.makedirs(out_dir, exist_ok=True)
    im = Image.new('RGBA', (w, h), BG)
    d = int(min(w, h) * 0.42)
    emblem = circle_emblem(d)
    im.paste(emblem, ((w - d) // 2, (h - d) // 2), emblem)
    im.save(os.path.join(out_dir, 'splash.png'))

os.makedirs(os.path.join(RES, 'drawable'), exist_ok=True)
im = Image.new('RGBA', (1080, 1920), BG)
d = int(1080 * 0.42)
emblem = circle_emblem(d)
im.paste(emblem, ((1080 - d) // 2, (1920 - d) // 2), emblem)
im.save(os.path.join(RES, 'drawable', 'splash.png'))

size = 1024
icon = Image.new('RGBA', (size, size), (0, 0, 0, 0))
emblem = circle_emblem(int(size * 0.6))
icon.paste(emblem, ((size - emblem.size[0]) // 2, (size - emblem.size[1]) // 2), emblem)
icon.save(os.path.join(RES, 'drawable', 'splash_icon.png'))
print('icons and splash regenerated in', RES)

# The share sheet needs a FileProvider paths resource. It is generated here so a
# fresh clone always has it and no build step depends on a hand-made xml file.
xml_dir = os.path.join(RES, 'xml')
os.makedirs(xml_dir, exist_ok=True)
with open(os.path.join(xml_dir, 'file_paths.xml'), 'w', encoding='utf-8') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<paths>\n    <cache-path name="share" path="share/" />\n</paths>\n')
print('file provider paths written to', xml_dir)

# The Capacitor template generates res/values/ic_launcher_background.xml, and the
# portal's colors.xml already defines that colour. Two definitions of the same
# resource fail mergeReleaseResources, so drop the generated one.
generated_color = os.path.join(RES, 'values', 'ic_launcher_background.xml')
if os.path.exists(generated_color):
    os.remove(generated_color)
    print('removed generated', generated_color)
