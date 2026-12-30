"""Read the actual icon symbols referenced by the drone skill wheel."""
import io
import struct
import zipfile
from PIL import Image


class Reader(io.BytesIO):
    def fields(self, fmt):
        fmt = '<' + fmt
        return struct.unpack(fmt, self.read(struct.calcsize(fmt)))

    def count(self):
        return self.fields('I')[0]

    def text(self):
        return self.read(self.count()).decode('utf8')


def drone_icons(path, decode_texture):
    if not path.is_file():
        return {}
    with zipfile.ZipFile(path) as pack:
        b = Reader(pack.read('build.bin'))
        a = Reader(pack.read('anim.bin'))
        magic, version, count, _ = b.fields('4s3I')
        anim, av, _, _, _, num_clips = a.fields('4s5I')
        if (magic, version, anim, av) != (b'BILD', 6, b'ANIM', 4):
            return {}
        b.text()
        atlases = [decode_texture(pack.read(b.text())) for _ in range(b.count())]
        frames = {}
        for _ in range(count):
            key = b.count()
            for _ in range(b.count()):
                number, duration, cx, cy, w, h, offset, size = b.fields('II4fII')
                frames[(key, number)] = (cx, cy, round(w), round(h), offset, size)
        vertices = [b.fields('6f') for _ in range(b.count())]

    result = {}
    for _ in range(num_clips):
        name = a.text()
        _, _, _, length = a.fields('BIfI')
        first = []
        for frame in range(length):
            a.fields('4f')
            a.read(a.count()*4)
            elements = [a.fields('III7f') for _ in range(a.count())]
            if frame == 0:
                first = elements
        if not name.startswith('icon_') or name.endswith(('_disable', '_foucs', '_focus', '_pressed')):
            continue
        key = next((v[:2] for v in first if v[:2] in frames), None)
        if not key:
            continue
        cx, cy, w, h, offset, size = frames[key]
        canvas = Image.new('RGBA', (w, h))
        # Transparent margins are often split off by the game compiler. Each pair
        # of triangles contributes one atlas rectangle at its original position.
        for i in range(offset, offset+size, 6):
            x, y, _, u, v, page = zip(*vertices[i:i+6])
            atlas = atlases[round(page[0])]
            rect = (round(min(u)*atlas.width), round((1-max(v))*atlas.height),
                    round(max(u)*atlas.width), round((1-min(v))*atlas.height))
            dest = (round(min(x)-cx+w/2), round(min(y)-cy+h/2))
            canvas.paste(atlas.crop(rect), dest)
        if canvas.getbbox():
            result['drone_'+name] = canvas
    return result
