"""Render the single-quad layered automation banks from the mod."""
import math
import zipfile
from PIL import Image
from drone_icons import Reader


def render_control(archive, dest, decode):
    with zipfile.ZipFile(archive) as z:
        b = Reader(z.read('build.bin'))
        a = Reader(z.read('anim.bin'))
        magic, version, total, _ = b.fields('4s3I')
        anim, av, _, _, _, count = a.fields('4s5I')
        if (magic, version, anim, av) != (b'BILD', 6, b'ANIM', 4):
            raise ValueError(archive)
        b.text()
        pages = [decode(z.read(b.text())) for _ in range(b.count())]
    parts = {}
    for _ in range(total):
        key = b.count()
        for _ in range(b.count()):
            number, _, _, _, w, h, start, size = b.fields('II4fII')
            if size != 6:
                raise ValueError(f'Expected one quad per patch in {archive}')
            parts[key, number] = (w, h, start)
    vertices = [b.fields('6f') for _ in range(b.count())]
    for key, (w, h, start) in parts.items():
        _, _, _, u, v, page = zip(*vertices[start:start+6])
        atlas = pages[round(page[0])]
        crop = atlas.crop((round(min(u)*atlas.width), round((1-max(v))*atlas.height),
                           round(max(u)*atlas.width), round((1-min(v))*atlas.height)))
        parts[key] = crop.resize((round(w), round(h)), Image.Resampling.LANCZOS)
    clips = {}
    for _ in range(count):
        name = a.text()
        _, _, fps, length = a.fields('BIfI')
        frames = []
        for _ in range(length):
            a.fields('4f')
            a.read(a.count()*4)
            frames.append([a.fields('III7f') for _ in range(a.count())])
        clips.setdefault(name, (fps, frames))

    images, durations = [], []
    # One facing, with a pause at each end of the breaker's travel.
    for name in ('on', 'open', 'off', 'close'):
        if name not in clips:
            continue
        fps, frames = clips[name]
        for i, layers in enumerate(frames):
            canvas = Image.new('RGBA', (256, 272))
            for key, number, _, ca, sa, _, _, x, y, _ in reversed(layers):
                pic = parts[key, number]
                if sa or ca < 0:
                    pic = pic.rotate(-math.degrees(math.atan2(sa, ca)), Image.Resampling.BICUBIC, expand=True)
                canvas.alpha_composite(pic, (round(128+x-pic.width/2), round(216+y-pic.height/2)))
            images.append(canvas)
            durations.append(1200 if len(frames)==1 else round((i+1)*1000/fps)-round(i*1000/fps))
    dest.parent.mkdir(exist_ok=True, parents=True)
    images[0].save(dest, save_all=True, append_images=images[1:], duration=durations, loop=0, lossless=True)
