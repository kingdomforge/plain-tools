"""Numbers, shapes and the camera. No Blender needed.

A clip is a list of Parts and a function pose(frame) that says where each one
is: {name: (place, turn, scale)}. A name that pose leaves out is not shown."""
import math

WIDTH, HEIGHT, FPS = 1080, 1920, 30

# The camera looks towards +y and a little down. x is right, z is up, the floor is z = 0.
PITCH = math.radians(4)             # low and nearly level
LENS, SENSOR = 85.0, 36.0           # SENSOR is the height: the picture is upright
TARGET = (0.0, 0.0, 0.62)           # the point in the middle of the picture
SCALE = 355                         # pixels to one unit there: 3 units wide, 5.4 high

SAFE = (87, 993, 154, 1536)         # left, right, top, bottom: room for phone buttons
FREE = (87, 993, 300, 1200)         # between the title and the captions: faces and the story stay here


# ---------------------------------------------------------------- movement

def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def span(t, a, b):
    """0 before a, 1 after b, straight in between."""
    return clamp((t - a) / (b - a))


def soft(t, a, b):
    """0 before a, 1 after b, starting and stopping gently."""
    k = span(t, a, b)
    return k * k * (3 - 2 * k)


def mix(a, b, k):
    return a + (b - a) * k


def bump(t, a, b):
    """0 -> 1 -> 0 between a and b."""
    return math.sin(math.pi * span(t, a, b))


def arc(t, a, b, height):
    """The height of a hop that leaves at a and lands at b."""
    k = span(t, a, b)
    return 4 * height * k * (1 - k)


def track(f, keys):
    """The value at frame f of a list of (frame, number): soft from key to key,
    still before the first and after the last."""
    if f <= keys[0][0]:
        return keys[0][1]
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if f <= b:
            return mix(va, vb, soft(f, a, b))
    return keys[-1][1]


def swing(f, start, size, speed=9.0, fade=1.8):
    """A push at frame `start` that swings and dies away. Starts from 0."""
    t = (f - start) / FPS
    return size * math.exp(-fade * t) * math.sin(speed * t) if t > 0 else 0.0


# ---------------------------------------------------------------- places and turns

def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def turn(rot, p):
    """p turned as Blender turns an object with rotation_euler = rot (XYZ order)."""
    x, y, z = p
    rx, ry, rz = rot
    if rx:
        c, s = math.cos(rx), math.sin(rx)
        y, z = c * y - s * z, s * y + c * z
    if ry:
        c, s = math.cos(ry), math.sin(ry)
        x, z = c * x + s * z, -s * x + c * z
    if rz:
        c, s = math.cos(rz), math.sin(rz)
        x, y = c * x - s * y, s * x + c * y
    return (x, y, z)


def unturn(rot, p):
    rx, ry, rz = rot
    return turn((-rx, 0, 0), turn((0, -ry, 0), turn((0, 0, -rz), p)))


def at(x, y, z, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
    """One entry of a pose."""
    return ((x, y, z), rot, scale)


def to_world(t, p):
    loc, rot, s = t[:3]
    return add(loc, turn(rot, (p[0] * s[0], p[1] * s[1], p[2] * s[2])))


def to_local(t, q):
    loc, rot, s = t[:3]
    x, y, z = unturn(rot, sub(q, loc))
    return (x / s[0], y / s[1], z / s[2])


# ---------------------------------------------------------------- the two shapes

class Shape:
    def __init__(self, verts, faces, half, inside, extra=(), front=None, ends=()):
        self.verts, self.faces, self.half, self.inside = verts, faces, half, inside
        self.points = verts + list(extra)        # what the checks look at
        # front: points that face the viewer; ends: the two ends of a line on a face
        self.front = front if front is not None else [
            i for i, p in enumerate(self.points) if half and p[1] < -0.6 * half[1]]
        self.ends = list(ends)
        self.finer = None                        # makes the smooth mesh that is drawn


def _rings_to_faces(n_rings, nu):
    faces = []
    for i in range(n_rings - 1):
        for j in range(nu):
            a, b = i * nu + j, i * nu + (j + 1) % nu
            faces.append((a, b, b + nu, a + nu))
    return faces


FINE = 4            # times as many edges for the mesh that is drawn: no corner is seen


def blob(rx, ry, rz, square=1.0, nu=24, nv=16):
    """A solid from ball to box with half sizes rx, ry, rz: square=1 is an
    ellipsoid (a ball), 0.25 a box with round edges."""
    def p(v):
        return math.copysign(abs(v) ** square, v)
    verts = []
    for i in range(1, nv):
        v = -math.pi / 2 + math.pi * i / nv
        for j in range(nu):
            u = 2 * math.pi * j / nu - math.pi
            cu, su = math.cos(u), math.sin(u)
            cu, su = (0.0 if abs(cu) < 1e-12 else cu), (0.0 if abs(su) < 1e-12 else su)
            verts.append((rx * p(math.cos(v)) * p(cu), ry * p(math.cos(v)) * p(su), rz * p(math.sin(v))))
    n_rings = nv - 1
    low, high = len(verts), len(verts) + 1
    faces = _rings_to_faces(n_rings, nu)
    for j in range(nu):
        faces.append((low, (j + 1) % nu, j))
        last = (n_rings - 1) * nu
        faces.append((last + j, last + (j + 1) % nu, high))
    verts += [(0.0, 0.0, -rz), (0.0, 0.0, rz)]
    power = 2.0 / square

    def inside(q):
        return abs(q[0] / rx) ** power + abs(q[1] / ry) ** power + abs(q[2] / rz) ** power < 1.0

    shape = Shape(verts, faces, (rx, ry, rz), inside)
    shape.finer = lambda: blob(rx, ry, rz, square, FINE * nu, FINE * nv)
    return shape


def cylinder(r_bottom, r_top, height, nu=24, rings=8):
    """A round pillar (r_top < r_bottom: a cone with its tip cut off), middle at 0."""
    verts = []
    for i in range(rings + 1):
        k = i / rings
        r, z = mix(r_bottom, r_top, k), height * (k - 0.5)
        verts += [(r * math.cos(2 * math.pi * j / nu), r * math.sin(2 * math.pi * j / nu), z) for j in range(nu)]
    faces = _rings_to_faces(rings + 1, nu)
    faces.append(tuple(range(nu))[::-1])
    faces.append(tuple(range(rings * nu, (rings + 1) * nu)))
    r_max = max(r_bottom, r_top)

    def inside(q):
        if abs(q[2]) >= height / 2:
            return False
        r = mix(r_bottom, r_top, q[2] / height + 0.5)
        return q[0] * q[0] + q[1] * q[1] < r * r

    shape = Shape(verts, faces, (r_max, r_max, height / 2), inside,
                  extra=((0.0, 0.0, -height / 2), (0.0, 0.0, height / 2)))
    shape.finer = lambda: cylinder(r_bottom, r_top, height, FINE * nu, rings)
    return shape


class Part:
    """One solid thing. `group`: parts of one group may stick into each other
    (a bell and its post). `kind`: 'thing', 'face' (must stay visible) or
    'place' (the backdrop, not checked). `on`: the ball this part is drawn on,
    and `reach`: how far from that ball's skin its ends may be."""

    def __init__(self, name, shape, colour, group, kind='thing', glow=0.0, rough=0.55, on=None, reach=0.0,
                 blinks=False):
        self.name, self.shape, self.colour, self.group = name, shape, colour, group
        self.kind, self.glow, self.rough, self.on, self.reach = kind, glow, rough, on, reach
        self.blinks = blinks                     # an eye or its lid: it swaps in one frame, as meant


# (name, colour, strength, turn in degrees, softness in degrees, casts shadows)
# The fill light stands low: its shadows would land on the far hills, so it casts none.
LIGHTS = (('sun', '#ffe9c8', 2.2, (48, -30, 0), 20, True),
          ('fill', '#cfe0ff', 0.6, (70, 40, 0), 60, False))


def to_ball(p, half):
    """How far the point p is from the skin of the ellipsoid with these half
    sizes (both seen from its middle, unturned)."""
    a2 = [h * h for h in half]
    low, high = -min(a2) + 1e-12, max(half) * (math.sqrt(dot(p, p)) + max(half))
    for _ in range(50):
        t = (low + high) / 2
        if sum((half[i] * p[i] / (a2[i] + t)) ** 2 for i in range(3)) > 1:
            low = t
        else:
            high = t
    return math.dist(p, [a2[i] * p[i] / (a2[i] + t) for i in range(3)])


# ---------------------------------------------------------------- the camera

FORWARD = (0.0, math.cos(PITCH), -math.sin(PITCH))
UP = (0.0, math.sin(PITCH), math.cos(PITCH))
FOCAL = LENS / SENSOR * HEIGHT                     # in pixels
_far = FOCAL / SCALE
CAMERA = sub(TARGET, (FORWARD[0] * _far, FORWARD[1] * _far, FORWARD[2] * _far))


def to_picture(q):
    """Pixel column and row (row 0 on top) where the camera shows a point."""
    d = sub(q, CAMERA)
    deep = dot(d, FORWARD)
    return (WIDTH / 2 + FOCAL * d[0] / deep, HEIGHT / 2 - FOCAL * dot(d, UP) / deep)
