"""The place: a sandy path across a flat in the morning, two olive hills, a low
sun on the left, a few pebbles and tufts of grass, an apricot sky (the sky is
the world colour, set in blend.py). Nothing here moves. Things that stand up are
behind the stage or below the captions, never in front of the story."""
import math

from .geo import Part, Shape, at, blob, cylinder

SKY = '#f6d9bd'
PEBBLE, PATH, GRASS = '#a08466', '#e3bf88', '#6f8a45'


def winding_path(rows=60):
    """A flat strip that winds from the front into the distance, just over the ground."""
    verts, faces = [], []
    for i in range(rows + 1):
        y = -8.0 + 14.0 * i / rows
        middle = 0.05 + 0.32 * math.sin(0.75 * y + 0.6)
        half = 0.36 + 0.05 * math.sin(1.9 * y)
        verts += [(middle - half, y, 0.004), (middle + half, y, 0.004)]
    for i in range(rows):
        a = 2 * i
        faces.append((a, a + 1, a + 3, a + 2))
    return Shape(verts, faces, (0.8, 8.0, 0.004), None)


def parts():
    """[(Part, where it stands)]"""
    def p(name, shape, colour, where, glow=0.0, rough=0.9):
        return (Part('place_' + name, shape, colour, 'place', kind='place', glow=glow, rough=rough), where)

    out = [
        p('ground', cylinder(7.5, 7.5, 0.2, nu=64, rings=1), '#d5ab74', at(0.0, -1.0, -0.1)),
        p('hill_left', blob(2.1, 1.0, 0.95), '#93a86b', at(-1.9, 9.0, -0.05)),
        p('hill_right', blob(2.6, 1.0, 0.62), '#7d965d', at(2.0, 9.5, -0.05)),
        p('sun', blob(0.3, 0.05, 0.3), '#ffe27a', at(-1.6, 8.0, 2.47), glow=1.0),
    ]
    out.append(p('path', winding_path(), PATH, at(0.0, 0.0, 0.0)))
    for i, (x, y, r) in enumerate(((-0.3, 1.7, 0.14), (-0.06, 1.95, 0.07), (-1.3, 2.6, 0.13), (-0.5, -6.0, 0.09))):
        out.append(p('pebble%d' % i, blob(r, 0.85 * r, 0.6 * r), PEBBLE, at(x, y, 0.45 * r)))
    for i, (x, y, high) in enumerate(((0.55, -6.05, 0.17), (0.98, 1.8, 0.34))):
        for k, lean in enumerate((-0.5, -0.22, 0.05, 0.3, 0.55)):
            out.append(p('grass%d_%d' % (i, k), cylinder(0.09 * high, 0.006 * high, high, nu=8, rings=1), GRASS,
                         at(x + (k - 2) * 0.16 * high, y, 0.45 * high, rot=(0.0, lean, 0.0))))
    return out
