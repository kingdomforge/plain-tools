"""The character: Stack, three smooth stones with a face on the top one.
No arms or legs: it looks, leans, squashes, hops and bumps into things.
A feeling is a handful of numbers; reference/scene.md says what each does."""
import math

from .geo import Part, Shape, at, blob, mix, turn

#        name    half width, depth, height   colour
STONES = (('base', 0.62, 0.52, 0.30, '#1d5c63'),
          ('mid', 0.48, 0.42, 0.24, '#2f8f83'),
          ('head', 0.44, 0.40, 0.36, '#bfe8d5'))
INK, WHITE, MOUTH = '#123338', '#ffffff', '#3b1c26'
BROW, LIP = 0.026, 0.021           # half the thickness of the drawn lines
LID, SHUT = 0.018, 0.45           # the closed eye's line; an eye open this little is shut
STEPS, RING = 32, 10

CALM = dict(stretch=1.0, lean=0.0, tilt=0.0, lift=0.0, brow=0.0, brow_up=0.0, brow_odd=0.0,
            smile=0.25, mouth=0.0, eye=1.0)


def _feel(**changes):
    return dict(CALM, **changes)


FEELS = {
    'calm': CALM,
    'happy': _feel(stretch=1.05, smile=1.0, brow_up=0.02, eye=0.9),
    'joy': _feel(stretch=1.08, smile=1.0, mouth=1.0, brow_up=0.04, eye=1.1),
    'sad': _feel(stretch=0.87, tilt=0.15, brow=0.42, smile=-0.9, eye=0.65),
    'surprised': _feel(stretch=1.1, lift=0.1, mouth=0.8, brow_up=0.07, eye=1.18, smile=0.0),
    'puzzled': _feel(tilt=-0.22, lean=-0.05, brow_odd=0.07, smile=-0.25),
    'keen': _feel(stretch=0.97, brow=-0.22, smile=0.35, eye=0.95),
}


def mix_feel(a, b, k):
    """Part way (k from 0 to 1) from one feeling to another."""
    a, b = FEELS.get(a, a) if isinstance(a, str) else a, FEELS.get(b, b) if isinstance(b, str) else b
    return {key: mix(a[key], b[key], k) for key in CALM}


def on_head(fx, fz, proud):
    """The point `proud` above the head's skin, in front, at (fx, fz) from its
    middle. A place off the head is pulled back onto it."""
    _, rx, ry, rz, _ = STONES[2]
    out = (fx / rx) ** 2 + (fz / rz) ** 2
    if out > 0.86:
        k = math.sqrt(0.86 / out)
        fx, fz, out = fx * k, fz * k, 0.86
    fy = -ry * math.sqrt(1 - out)
    n = (fx / rx ** 2, fy / ry ** 2, fz / rz ** 2)
    size = math.sqrt(sum(v * v for v in n))
    return tuple(v + proud * d / size for v, d in zip((fx, fy, fz), n))


CAPS = (67.5, 45.0, 22.5)                 # degrees: the rings that round off each end
CAP = len(CAPS)


def line_points(path, thick):
    """A smooth line lying on the head. `path`: (x, top, bottom) from left to
    right; where top and bottom part, the line opens into a filled shape.
    Both ends are round."""
    rings, tips = [(x, (top + bottom) / 2, (top - bottom) / 2, thick) for x, top, bottom in path], []
    for end, beside in ((0, 1), (-1, -2)):
        x, top, bottom = path[end]
        dx, dz = x - path[beside][0], (top + bottom - path[beside][1] - path[beside][2]) / 2
        if max(t - b for _, t, b in path) > thick:            # an open shape: its corners point sideways
            dz = 0.0
        ux, uz = dx / math.hypot(dx, dz), dz / math.hypot(dx, dz)
        mid = (top + bottom) / 2
        cap = [(x + ux * thick * math.sin(math.radians(a)), mid + uz * thick * math.sin(math.radians(a)),
                (top - bottom) / 2, thick * math.cos(math.radians(a))) for a in CAPS]      # outermost first
        rings = cap + rings if end == 0 else rings + cap[::-1]
        tips.append(on_head(x + ux * thick, mid + uz * thick, thick * 0.5))
    pts = []
    for x, mid, half, r in rings:
        for k in range(RING):
            a = 2 * math.pi * k / RING
            pts.append(on_head(x, mid + (half + r) * math.cos(a), thick * 0.5 + r * math.sin(a)))
    return pts + tips


def line_shape(thick):
    pts = line_points([(0.1 * (2 * i / STEPS - 1), 0.0, 0.0) for i in range(STEPS + 1)], thick)
    rings = STEPS + 1 + 2 * CAP
    faces = []
    for i in range(rings - 1):
        for k in range(RING):
            a, b = i * RING + k, i * RING + (k + 1) % RING
            faces.append((a, b, b + RING, a + RING))
    left, right, last = rings * RING, rings * RING + 1, (rings - 1) * RING
    for k in range(RING):
        faces.append((left, (k + 1) % RING, k))
        faces.append((right, last + k, last + (k + 1) % RING))
    front = [i * RING + k for i in range(CAP, rings - CAP, 2) for k in (2, 3)]     # every second ring is enough
    ends = [i * RING + k for i in (CAP, rings - CAP - 1) for k in range(0, RING, 2)] + [left, right]
    return Shape(pts, faces, (0.2, 0.4, 0.36), None, front=front, ends=ends)


def parts(name='stack'):
    out = [Part('%s_%s' % (name, stone), blob(rx, ry, rz), colour, name)
           for stone, rx, ry, rz, colour in STONES]

    def face(short, shape, colour, glow=0.0, **kw):
        out.append(Part('%s_%s' % (name, short), shape, colour, name, kind='face', glow=glow, rough=0.35, **kw))

    for side in 'LR':
        face('white' + side, blob(0.1, 0.055, 0.12, nu=16, nv=10), WHITE, glow=0.25, blinks=True)
        face('pupil' + side, blob(0.056, 0.035, 0.068, nu=16, nv=10), INK, blinks=True)
        face('lid' + side, line_shape(LID), INK, on=name + '_head', reach=2 * LID, blinks=True)
        face('brow' + side, line_shape(BROW), INK, on=name + '_head', reach=2 * BROW)
    face('mouth', line_shape(LIP), MOUTH, on=name + '_head', reach=2 * LIP)
    return out


def height(feel, squash=1.0):
    """How high the top of the head is above the feet."""
    return 1.561 * feel['stretch'] * squash + feel['lift']


def pose(x, z, feel='calm', squash=1.0, blink=0.0, look=(0.0, 0.0), y=0.0, name='stack', size=1.0):
    """Stack with its feet at (x, y, z). `squash` under 1 flattens it, over 1
    stretches it. `look` moves the pupils: (-1..1 to the right, -1..1 up). `size` makes all of
    Stack smaller or bigger, the feet stay where they are."""
    feel = FEELS[feel] if isinstance(feel, str) else feel
    z_feet = z
    tall = feel['stretch'] * squash
    wide = 1.0 / math.sqrt(tall)
    out, below, centre = {}, None, None
    for n, (stone, rx, ry, rz, _) in enumerate(STONES):
        half = rz * tall
        if below is None:
            mid_z = z + half
        else:
            mid_z = centre[2] + (below + half) * (0.78 if n == 1 else 0.80)
        if stone == 'head':
            mid_z += feel['lift']
        centre = (x + feel['lean'] * n / 2.0, y, mid_z)
        below = half
        tilt = feel['tilt'] * (0.0, 0.4, 1.0)[n]
        out['%s_%s' % (name, stone)] = at(*centre, rot=(0.0, tilt, 0.0), scale=(wide, wide, tall))

    _, rx, ry, rz, _ = STONES[2]
    tilt = (0.0, feel['tilt'], 0.0)

    def put(short, fx, fz, proud, rot=0.0, scale=(1.0, 1.0, 1.0)):
        """A face part at (fx, fz) on the front of the head, `proud` in front of its skin."""
        deep = -ry * math.sqrt(max(0.05, 1 - (fx / rx) ** 2 - (fz / rz) ** 2))
        dx, dy, dz = turn(tilt, (fx * wide, deep * wide - proud, fz * tall))
        out['%s_%s' % (name, short)] = at(centre[0] + dx, centre[1] + dy, centre[2] + dz,
                                          rot=(0.0, feel['tilt'] + rot, 0.0), scale=scale)

    eye = feel['eye'] * (1.0 - blink)
    head = out['%s_head' % name]

    def draw(short, path, thick, shown=True):
        out['%s_%s' % (name, short)] = head + (line_points(path, thick),) if shown else (head[0], head[1], (0.0, 0.0, 0.0))

    for side, sign in (('L', -1), ('R', 1)):
        shut = eye <= SHUT
        put('white' + side, sign * 0.165, 0.035, 0.015, scale=(0.0, 0.0, 0.0) if shut else (1.0, 1.0, eye))
        put('pupil' + side, sign * 0.160 + 0.035 * look[0], 0.035 + 0.045 * look[1] * min(1.0, eye), 0.062,
            scale=(0.0, 0.0, 0.0) if shut else (1.0, 1.0, min(1.0, eye)))
        lid = []
        for i in range(STEPS + 1):
            k = 2.0 * i / STEPS - 1
            z = 0.03 - 0.022 * (1 - k * k)
            lid.append((sign * 0.165 + 0.078 * k, z, z))
        draw('lid' + side, lid, LID, shown=shut)
        up = 0.215 + 0.8 * (feel['brow_up'] + (feel['brow_odd'] if side == 'R' else 0.0))
        path = []
        for i in range(STEPS + 1):
            k = 2.0 * i / STEPS - 1                      # -1 left end, 1 right end
            z = up - sign * 0.085 * k * feel['brow'] + 0.014 * (1 - k * k)
            path.append((sign * 0.168 + 0.085 * k, z, z))
        draw('brow' + side, path, BROW)
    wide_mouth = 0.12 - 0.05 * feel['mouth'] * (1 - max(0.0, feel['smile']))
    path = []
    for i in range(STEPS + 1):
        k = -math.cos(math.pi * i / STEPS)           # closer together towards the corners
        z = -0.155 + 0.065 * feel['smile'] * (k * k - 0.45) * (1 - 0.7 * feel['mouth'])
        round_ = math.sqrt(max(0.0, 1 - k * k))      # half an ellipse: an open mouth ends round
        lift = 0.03 + 0.045 * (1 - max(0.0, feel['smile']))       # no smile: a round O
        path.append((wide_mouth * k, z + lift * feel['mouth'] * round_, z - 0.085 * feel['mouth'] * round_))
    draw('mouth', path, LIP)
    feet = (x, y, z_feet)
    return {n: (tuple(a + size * (b - a) for a, b in zip(feet, t[0])), t[1], tuple(size * v for v in t[2])) + t[3:]
            for n, t in out.items()}
