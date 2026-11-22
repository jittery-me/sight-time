"""Generate the bundled geometric clock icons, using only the Python standard library."""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / 'extension' / 'icons'

def chunk(kind, payload):
    return struct.pack('>I', len(payload)) + kind + payload + struct.pack('>I', zlib.crc32(kind + payload) & 0xffffffff)

def distance_segment(x, y, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((x-ax)*dx + (y-ay)*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-ax-t*dx, y-ay-t*dy)

for size in (16, 48, 128):
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            samples = []
            for oy in (0.25, 0.75):
                for ox in (0.25, 0.75):
                    px, py = (x+ox)/size, (y+oy)/size
                    rounded = math.hypot(max(abs(px-.5)-.28, 0), max(abs(py-.5)-.28, 0)) <= .20
                    ring = abs(math.hypot(px-.5, py-.5)-.30) < .026
                    hand = min(distance_segment(px,py,.5,.5,.5,.31), distance_segment(px,py,.5,.5,.66,.58)) < .025
                    samples.append((246,246,230,255) if ring or hand else (36,92,68,255) if rounded else (0,0,0,0))
            row.extend(round(sum(c[i] for c in samples)/len(samples)) for i in range(4))
        rows.append(bytes(row))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,6,0,0,0)) + chunk(b'IDAT',zlib.compress(b''.join(rows))) + chunk(b'IEND',b'')
    (ROOT / f'{size}.png').write_bytes(png)
