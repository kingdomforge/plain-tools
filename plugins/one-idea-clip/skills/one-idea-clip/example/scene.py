"""When a try fails (7 s). Stack hops for a bell and falls short, sees a springy
drum, takes off from it and rings the bell.

A scene file holds PARTS (what there is), FRAMES (how long, 30 a second),
TOUCH (who may touch whom, and when) and pose(f) (where everything is at
frame f, worked out from f alone)."""
import math

from clipkit import stack
from clipkit.geo import Part, arc, at, blob, bump, cylinder, mix, soft, span, swing, track, turn

FRAMES = 210
BELL_X, DRUM_X = 0.55, -0.68
DRUM_TOP = 0.30
PIVOT = (BELL_X, 0.0, 2.43)           # where the bell hangs from
POST = (1.2, 0.75)                    # behind Stack, to the right
HIT = 168                             # the frame the head reaches the bell

BRASS, WOOD, CORAL, CREAM = '#e0ac3f', '#8a5a3b', '#d9624c', '#f7e7c6'
ARM = math.hypot(POST[0] - BELL_X, POST[1])
PARTS = stack.parts() + [
    Part('drum_body', cylinder(0.42, 0.42, 0.24), CORAL, 'drum'),
    Part('drum_skin', cylinder(0.38, 0.38, 0.06), CREAM, 'drum'),
    Part('bell_post', cylinder(0.055, 0.055, 2.44), WOOD, 'bell'),
    Part('bell_arm', blob(ARM / 2 + 0.05, 0.038, 0.038, square=0.3), WOOD, 'bell'),
    Part('bell_cord', cylinder(0.018, 0.018, 0.14), WOOD, 'bell'),
    Part('bell_body', cylinder(0.25, 0.13, 0.26), BRASS, 'bell', rough=0.3),
    Part('bell_clapper', blob(0.05, 0.05, 0.05), BRASS, 'bell', rough=0.3),
]

# (group, group, first frame, last frame): contact that is meant. Before HIT the
# head may not touch the bell, so the check proves the bell is not hit early.
TOUCH = [('stack', 'drum', 140, 160), ('stack', 'bell', HIT, HIT + 8)]

# which feeling at which frame; in between it changes gently
FEELINGS = [(0, 'calm'), (18, 'keen'), (78, 'keen'), (92, 'sad'), (106, 'sad'), (118, 'puzzled'),
            (130, 'keen'), (168, 'keen'), (180, 'joy'), (196, 'joy'), (209, 'happy')]


def feeling(f):
    if f >= FEELINGS[-1][0]:
        return stack.mix_feel(FEELINGS[-1][1], FEELINGS[-1][1], 0)
    for (a, one), (b, two) in zip(FEELINGS, FEELINGS[1:]):
        if a <= f < b:
            return stack.mix_feel(one, two, soft(f, a, b))


def stack_at(f):
    """(x, height of the feet)"""
    if f < 120:                                   # first try: straight up, too low
        return BELL_X, arc(f, 45, 69, 0.17)
    if f < 156:                                   # over to the drum
        k = span(f, 120, 142)
        out = 1 - (1 - k) ** 2                    # sideways first, so the head misses the bell
        down = 0.07 * bump(f, 143, 157)           # the drum gives way
        return mix(BELL_X, DRUM_X, out), mix(0.0, DRUM_TOP + 0.005, k) + arc(f, 120, 142, 0.45) - down
    k = span(f, 156, 181)                         # the big hop back, under the bell
    return mix(DRUM_X, BELL_X, 1 - (1 - k) ** 1.6), mix(DRUM_TOP + 0.005, 0.0, k) + arc(f, 156, 181, 0.33)


# how flat (under 1) or long (over 1) Stack is: crouch, hop, land
SQUASH = [(30, 1.0), (43, 0.8), (50, 1.08), (64, 1.05), (71, 0.82), (80, 1.0), (112, 1.0), (119, 0.85),
          (126, 1.06), (140, 1.0), (149, 0.78), (157, 1.0), (162, 1.06), (178, 1.02), (184, 0.8),
          (190, 1.06), (196, 1.0)]


def pose(f):
    x, z = stack_at(f)
    look = (track(f, [(100, 0.0), (112, -1.0), (128, -1.0), (138, 0.0), (156, 0.0), (162, 1.0), (178, 0.0)]),
            track(f, [(8, 0.0), (20, 1.0), (72, 1.0), (86, -1.0), (104, -1.0), (112, -0.4), (150, 0.0),
                      (162, 1.0), (184, 0.0)]))
    blink = max(bump(f, a, a + 6) for a in (24, 100, 198))
    out = stack.pose(x, z, feeling(f), squash=track(f, SQUASH), blink=blink, look=look)

    down = 0.25 * bump(f, 142, 158)               # the drum gives way under the landing
    out['drum_body'] = at(DRUM_X, 0.0, 0.12 * (1 - down), scale=(1.0 + down / 3, 1.0 + down / 3, 1 - down))
    out['drum_skin'] = at(DRUM_X, 0.0, 0.24 * (1 - down) + 0.03)

    angle = -swing(f, HIT, 0.55, speed=11.0)      # minus swings it away from where Stack comes from

    def hung(below):
        dx, dy, dz = turn((0.0, angle, 0.0), (0.0, 0.0, -below))
        return at(PIVOT[0] + dx, PIVOT[1] + dy, PIVOT[2] + dz, rot=(0.0, angle, 0.0))

    out['bell_post'] = at(POST[0], POST[1], 1.22)
    out['bell_arm'] = at((BELL_X + POST[0]) / 2, POST[1] / 2, PIVOT[2] - 0.01,
                         rot=(0.0, 0.0, math.atan2(POST[1], POST[0] - BELL_X)))
    out['bell_cord'] = hung(0.07)
    out['bell_body'] = hung(0.26)
    out['bell_clapper'] = hung(0.41)
    return out
