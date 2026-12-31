# Writing `scene.py`

A scene file is plain Python with no Blender in it:

```python
from clipkit import stack
from clipkit.geo import Part, arc, at, blob, bump, cylinder, mix, soft, span, swing, track, turn

FRAMES = 210                      # 30 a second: 180 to 300
PARTS = stack.parts() + [Part('crate', blob(0.4, 0.4, 0.4, square=0.25), '#c98a3d', 'crate')]
TOUCH = [('stack', 'crate', 90, 120)]     # contact that is meant: group, group, first, last frame

def pose(f):                      # where everything is at frame f: {name: entry}
    out = stack.pose(0.3, 0.0, 'calm')
    out['crate'] = at(-0.8, 0.0, 0.4)
    return out
```

`pose` must work from `f` alone (no lists or counters that grow from frame to frame).
A part that `pose` leaves out is not shown, so keep it in while it can be seen.

## The space

x runs right, z up, y away from the viewer. The floor is z = 0. Around y = 0 the free
area between the title and the captions is **x from -1.25 to 1.25, z from 0 to 2.45**.
One unit is 355 pixels. Stack is about 1.55 high and 1.25 wide, 40 % of the picture's width. Keep the
story near y = 0; big is better than many.

## Fill the picture

`check.py` measures none of this: see it in the stills. For most of the clip, at y = 0:

- **Across:** Stack and his thing together reach from about x -1.1 to 1.1. So beside Stack
  stands something about as wide as he is, not a row of small things.
- **Up:** something reaches above z 1.5 (Stack at size 1 does). The upper half of the free area
  begins at z 1.2; give it something to hold: a tall thing, a stack, a thing that hangs.
- **Size:** Stack stays at size 1, unless stairs or a tower need the room.
- A thing that matters to the story is at least 0.3 across (about 100 pixels).

What grows or arrives late still needs something in its place before then: a pot, a post, an
outline of where it goes.

## Shapes

| Call | Gives |
|---|---|
| `blob(rx, ry, rz)` | ball or egg with these half sizes |
| `blob(rx, ry, rz, square=0.25)` | box with round edges (0.25 to 1) |
| `cylinder(r_bottom, r_top, height)` | pillar, disc or cone, middle at the centre |
| `Part(name, shape, colour, group, glow=0.0, rough=0.55)` | one thing; names are unique |

Parts of one `group` may stick into each other (a lamp and its foot); others may not,
except as `TOUCH` says. `at(x, y, z, rot=(0,0,0), scale=(1,1,1))` puts a part: `rot` in
radians, as Blender's rotation_euler. `turn(rot, point)` turns a point the same way, for
things that hang or swing.

A positive turn around y tips the top of a thing to the right; `lean` and `tilt` above 0
go right too. A part scaled below 0.02 counts as not shown. To tip a thing about an edge
instead of its middle: `at(*add(edge, turn(rot, sub(middle, edge))), rot=rot)`, with
`add` and `sub` from `clipkit.geo`.

## Stack

`stack.pose(x, z, feel, squash=1.0, blink=0.0, look=(0, 0), y=0.0, size=1.0)`: feet at (x, y, z);
`size` 0.7 makes room for stairs or a tower (not under 0.6: the face gets small);
`squash` 0.8 is a crouch or a landing, 1.1 a stretch in a hop; `blink` 0 to 1; `look`
moves the pupils (right, up), each -1 to 1.

Feelings: `calm happy joy sad surprised puzzled keen`. In between:
`stack.mix_feel('calm', 'sad', k)`. A feeling is a dict of numbers you may change:
`stretch lean tilt lift` (the body and head), `brow` (+ worried, - firm), `brow_up`,
`brow_odd` (one brow up), `smile` (-1 to 1), `mouth` (open, 0 to 1), `eye` (size).

## Movement

| Helper | Use |
|---|---|
| `track(f, [(frame, value), ...])` | a number that glides from key to key |
| `soft(f, a, b)` | 0 to 1 between two frames, gently; use with `mix(a, b, k)` |
| `span(f, a, b)` | 0 to 1 at even speed |
| `arc(f, a, b, height)` | the height of a hop from frame a to b |
| `bump(f, a, b)` | 0, 1, 0: a squash, a blink, a press |
| `swing(f, start, size)` | something hit that swings and dies away |

A hop reads well as: crouch (squash 0.8, 10 frames), flight (1.1, 20 to 28 frames),
landing (0.8, 6 frames), back to 1. Let the eyes look at a thing before Stack goes there.

Something that comes out of a thing (a drop, a puff, a ball) starts inside or behind that thing,
never in the open air: there it grows from scale 0 as it leaves (inside: one `group`, or `TOUCH`).

## Faults and what usually repairs them

Inside the frames named in `TOUCH` the check is blind: any depth passes. Look at those
frames yourself (`--stills --at`) to see that nothing sinks into anything.

| The line says | Do |
|---|---|
| goes through | move them apart; a squashed Stack is wider. If they are meant to touch, add to `TOUCH` |
| under the floor | raise it: z is the middle of a part, the feet for Stack |
| under the words or outside | keep faces within x -1.25 to 1.25 and z below 2.3 |
| leaves stack_head | a brow or the mouth was moved on its own: move the head, or change the feeling |
| is hidden behind | move the thing back (larger y) or aside |
| appears / vanishes | keep it in `pose`; let it come from off the picture or grow from scale 0 |
| jumps for one frame | two pieces of movement do not meet: check the frames where one ends |
| end picture | everything shown on the last frame must be inside the free area |
