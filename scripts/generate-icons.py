"""Reproducible, dependency-free exports of the local plate mark.
The icon is code-native vector geometry; no external graphics service is used.
"""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'icons'
ROOT.mkdir(parents=True, exist_ok=True)
BG = (230, 90, 63)
FG = (255, 255, 255)


def png(size, maskable=False):
    scale = 2
    side = size * scale
    pixels = bytearray(BG * (side * side))
    shrink = .83 if maskable else 1

    def position(x):
        return (.5 + (x - .5) * shrink) * side

    def line(x1, y1, x2, y2, width):
        ax, ay, bx, by = position(x1), position(y1), position(x2), position(y2)
        radius = width * shrink * side / 2
        vx, vy = bx - ax, by - ay
        length = vx * vx + vy * vy
        for y in range(max(0, int(min(ay, by) - radius - 1)), min(side, math.ceil(max(ay, by) + radius + 1))):
            for x in range(max(0, int(min(ax, bx) - radius - 1)), min(side, math.ceil(max(ax, bx) + radius + 1))):
                t = max(0, min(1, ((x + .5 - ax) * vx + (y + .5 - ay) * vy) / length)) if length else 0
                if (x + .5 - ax - t * vx) ** 2 + (y + .5 - ay - t * vy) ** 2 <= radius * radius:
                    offset = (y * side + x) * 3
                    pixels[offset:offset + 3] = bytes(FG)

    def circle(radius, width):
        r = radius * shrink * side
        half = width * shrink * side / 2
        for y in range(int(side / 2 - r - half - 1), math.ceil(side / 2 + r + half + 1)):
            for x in range(int(side / 2 - r - half - 1), math.ceil(side / 2 + r + half + 1)):
                distance = math.hypot(x + .5 - side / 2, y + .5 - side / 2)
                if r - half <= distance <= r + half:
                    offset = (y * side + x) * 3
                    pixels[offset:offset + 3] = bytes(FG)

    circle(.244, .022)
    circle(.184, .012)
    for x in (.145, .175, .205):
        line(x, .326, x, .425, .017)
    line(.145, .425, .205, .425, .017)
    line(.175, .42, .175, .69, .018)
    line(.815, .326, .815, .69, .018)
    line(.785, .326, .785, .48, .018)
    line(.785, .48, .815, .48, .018)

    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            for channel in range(3):
                rows.append(sum(pixels[(((y * scale + sy) * side) + x * scale + sx) * 3 + channel] for sy in range(scale) for sx in range(scale)) // (scale * scale))
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')


svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#E65A3F"/><g fill="none" stroke="#FFFFFF" stroke-linecap="round" stroke-linejoin="round"><circle cx="256" cy="256" r="124.928" stroke-width="11.264"/><circle cx="256" cy="256" r="94.208" stroke-width="6.144"/><path d="M74.24 166.912v50.688h30.72v-50.688m-15.36 0V353.28M417.28 166.912V353.28m-15.36-186.368v78.848h15.36" stroke-width="9.216"/></g></svg>'''
(ROOT / 'app-icon.svg').write_text(svg + '\n')
for name, size, mask in [('icon-192.png', 192, False), ('icon-512.png', 512, False), ('maskable-192.png', 192, True), ('maskable-512.png', 512, True), ('apple-touch-icon.png', 180, False)]:
    (ROOT / name).write_bytes(png(size, mask))
    print(f'{name}: {size} × {size}')
