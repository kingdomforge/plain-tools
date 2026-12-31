"""Checks by numbers on every frame, without Blender. Every FAULT line must be
gone before anything is rendered. They do not replace looking at the pictures."""
import importlib.util
import json
import math
import os
import traceback

from .geo import FPS, FREE, CAMERA, add, sub, to_ball, to_local, to_picture, to_world

FLOOR = -0.015       # a thing may be this far into the floor
JUMP = 0.15          # units a point may be away from both neighbour frames
POP = 500            # pixels something may cover on the frame it appears or vanishes
TINY = 0.02          # a part scaled below this does not count as shown


def shown(pose_of_frame):
    return {n: t for n, t in pose_of_frame.items() if min(abs(v) for v in t[2]) >= TINY}


def points_of(part, t):
    """A pose entry may bring its own points (a line that bends)."""
    return t[3] if len(t) > 3 else part.shape.points


def bounds(part, t):
    pts = [to_world(t, p) for p in points_of(part, t)]
    lo = tuple(min(p[i] for p in pts) for i in range(3))
    hi = tuple(max(p[i] for p in pts) for i in range(3))
    return pts, lo, hi


def picture_box(pts):
    xy = [to_picture(p) for p in pts]
    return (min(x for x, _ in xy), max(x for x, _ in xy), min(y for _, y in xy), max(y for _, y in xy))


def segment_hits(part, t, a, b, steps=24):
    """Does the straight way from a to b pass through the part?"""
    a, b = to_local(t, a), to_local(t, b)
    enter, leave = 0.0, 1.0
    for i in range(3):
        d, half = b[i] - a[i], part.shape.half[i]
        if abs(d) < 1e-9:
            if abs(a[i]) > half:
                return False
            continue
        k1, k2 = sorted(((-half - a[i]) / d, (half - a[i]) / d))
        enter, leave = max(enter, k1), min(leave, k2)
        if enter > leave:
            return False
    for s in range(steps + 1):
        k = enter + (leave - enter) * s / steps
        if part.shape.inside((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)):
            return True
    return False


def allowed(touch, g1, g2, f):
    return any({g1, g2} == {a, b} and first <= f <= last for a, b, first, last in touch)


def words(captions, frames):
    """The rules for captions.json and the length of the clip."""
    out, seconds = [], frames / FPS
    if not 6.0 <= seconds <= 10.0:
        out.append('the clip is %.1f s long, it must be 6 to 10 s (FRAMES 180 to 300)' % seconds)
    title = captions.get('title', '')
    if not title or '\n' in title or len(title) > 22:
        out.append('the title must be one line of 1 to 22 letters: %r' % title)
    items = captions.get('captions', [])
    if not 2 <= len(items) <= 6:
        out.append('use 2 to 6 captions, there are %d' % len(items))
    end = 0.0
    for c in items:
        text = c['text']
        if c['to'] - c['from'] < 1.6 - 1e-6:
            out.append('a caption must stay at least 1.6 s: %r' % text)
        if text.count('\n') > 1 or max(len(line) for line in text.split('\n')) > 18:
            out.append('at most two lines of 18 letters: %r' % text)
        if c['from'] < end - 1e-6:
            out.append('captions overlap or are out of order at %r' % text)
        end = c['to']
    if end > seconds + 1e-6:
        out.append('the last caption ends at %.1f s, the clip at %.1f s' % (end, seconds))
    return out


def one_frame(parts, pose, f, touch):
    """The faults of one frame, and what was measured for the checks across frames."""
    faults = []
    here = shown(pose(f))
    unknown = sorted(set(pose(f)) - set(parts))
    if unknown:
        faults.append('pose names parts that are not in PARTS: %s' % ', '.join(unknown))
    here = {n: t for n, t in here.items() if n in parts}
    boxes = {n: bounds(parts[n], t) for n, t in here.items() if parts[n].kind != 'place'}

    # 1 and 2: the faces
    faces = [n for n in here if parts[n].kind == 'face']
    solid = [n for n in here if parts[n].kind != 'face']
    for n in faces:
        short = n.rsplit('_', 1)[1]
        if not (short.startswith('white') or short.startswith('mouth')):
            continue
        local = points_of(parts[n], here[n])
        front = [to_world(here[n], local[i]) for i in parts[n].shape.front]
        for q in front:
            x, y = to_picture(q)
            if not (FREE[0] <= x <= FREE[1] and FREE[2] <= y <= FREE[3]):
                faults.append('the face of %s is under the words or outside the picture' % parts[n].group)
                break
        for q in front:
            start = add(q, tuple(v * 0.02 / math.dist(CAMERA, q) for v in sub(CAMERA, q)))
            blocker = next((m for m in solid if segment_hits(parts[m], here[m], start, CAMERA)), None)
            if blocker:
                faults.append('the face of %s is hidden behind %s' % (parts[n].group, blocker))
                break

    # a line drawn on a face stays on it
    for n in faces:
        on = parts[n].on
        if on and on in here:
            local = points_of(parts[n], here[n])        # measured before the head is squashed
            far = max(to_ball(to_local(here[on], to_world(here[n], local[i])), parts[on].shape.half)
                      for i in parts[n].shape.ends)
            if far > parts[n].reach:
                faults.append('%s leaves %s' % (n, on))

    # 3 and 4: going through, under the floor
    things = [n for n in boxes if parts[n].kind == 'thing']
    for i, a in enumerate(things):
        pts, lo, hi = boxes[a]
        if lo[2] < FLOOR:
            faults.append('%s is under the floor' % a)
        for b in things[i + 1:]:
            ga, gb = parts[a].group, parts[b].group
            if ga == gb or allowed(touch, ga, gb, f):
                continue
            pts_b, lo_b, hi_b = boxes[b]
            if any(lo[k] > hi_b[k] or lo_b[k] > hi[k] for k in range(3)):
                continue
            if any(parts[b].shape.inside(to_local(here[b], p)) for p in pts) \
                    or any(parts[a].shape.inside(to_local(here[a], p)) for p in pts_b):
                faults.append('%s goes through %s' % (a, b))

    marks = {n: (here[n][0], to_world(here[n], (0.2, 0.0, 0.3))) for n in boxes}
    areas = {}
    for n, (pts, _, _) in boxes.items():
        x0, x1, y0, y1 = picture_box(pts)
        areas[n] = max(0.0, min(x1, 1080) - max(x0, 0)) * max(0.0, min(y1, 1920) - max(y0, 0))
    return faults, marks, areas, boxes


def same(a, b):
    if a.keys() != b.keys():
        return False
    def numbers(t):
        return [x for u in t[:3] for x in u] + [x for p in (t[3] if len(t) > 3 else ()) for x in p]

    return all(abs(x - y) < 1e-6 for n in a for x, y in zip(numbers(a[n]), numbers(b[n])))


def run(part_list, frames, pose, captions, touch=(), only=None):
    """Returns (lines, number of faults). `only` looks at some frames instead of
    all (a quick look: jumps and pops need neighbouring frames)."""
    look = sorted(set(only)) if only is not None else list(range(frames))
    parts = {p.name: p for p in part_list}
    found = {}                       # message -> frames, in the order first seen

    def fault(message, f=None):
        found.setdefault(message, [])
        if f is not None:
            found[message].append(f)

    for message in words(captions, frames):
        fault(message)
    if len(parts) != len(part_list):
        fault('two parts have the same name')
    if not any(p.kind == 'face' for p in part_list):
        fault('there is no face in this clip, so nothing was checked about faces')

    # 7: pose(f) must give the same answer in any order (a stopped render goes on later)
    forward = {f: pose(f) for f in look}
    for f in reversed(look):
        if not same(forward[f], pose(f)):
            fault('pose(frame) depends on which frames came before: use only the frame number', f)

    before = before2 = None
    last_boxes, last = {}, None
    for f in look:
        if last != f - 1:
            before = before2 = None
        last = f
        faults, marks, areas, last_boxes = one_frame(parts, pose, f, touch)
        for message in faults:
            fault(message, f)
        if before:
            for n in sorted(set(before[1]) ^ set(areas)):               # 6: appears or vanishes
                if areas.get(n, before[1].get(n)) > POP and not parts[n].blinks:
                    fault('%s %s while it is seen' % (n, 'appears' if n in areas else 'vanishes'), f)
        if before and before2:                                          # 5: a one-frame jump
            for n, pts in before[0].items():
                if n in marks and n in before2[0]:
                    for p, a, b in zip(pts, before2[0][n], marks[n]):
                        if min(math.dist(p, a), math.dist(p, b)) - math.dist(a, b) > JUMP:
                            fault('%s jumps for one frame' % n, f - 1)
                            break
        before2, before = before, (marks, areas)

    # 8: the end picture
    if not last_boxes:
        fault('nothing is shown on the last frame')
    for n, (pts, _, _) in last_boxes.items():
        x0, x1, y0, y1 = picture_box(pts)
        if not (FREE[0] <= x0 and x1 <= FREE[1] and FREE[2] <= y0 and y1 <= FREE[3]):
            fault('end picture: %s is cut off or under the words (columns %d to %d, rows %d to %d)'
                  % (n, math.floor(x0), math.ceil(x1), math.floor(y0), math.ceil(y1)), frames - 1)

    lines = []
    for message, where in found.items():
        lines.append('FAULT %s%s' % (ranges(where), message))
    lines.append('frames checked: %d, parts: %d, faults: %d' % (len(look), len(parts), len(found)))
    return lines, len(found)


def unreadable(what):
    print('cannot read the clip, so nothing was rendered: %s' % what, flush=True)
    raise SystemExit(1)


def scene_error(error, path):
    """'scene.py, line 12: NameError: ...', the line being the last one in scene.py."""
    lines = [f.lineno for f in traceback.extract_tb(error.__traceback__)
             if os.path.normcase(f.filename) == os.path.normcase(path)]
    where = 'scene.py, line %d' % lines[-1] if lines else 'scene.py'
    return '%s: %s: %s' % (where, type(error).__name__, ' '.join(str(error).split())[:200])


def wrong_shape(c):
    """What captions.json lacks to be read at all; the rules come later, in words()."""
    if not isinstance(c, dict) or not isinstance(c.get('captions', []), list):
        return 'it needs {"title": "...", "captions": [...]}'
    if not isinstance(c.get('title', ''), str):
        return '"title" must be text in quotes'
    for i, item in enumerate(c.get('captions', []), 1):
        if not isinstance(item, dict):
            return 'caption %d needs {"from": ..., "to": ..., "text": "..."}' % i
        for key in ('from', 'to', 'text'):
            if key not in item:
                return 'caption %d has no "%s"' % (i, key)
        if not isinstance(item['text'], str):
            return 'caption %d: "text" must be text in quotes' % i
        if not all(type(item[key]) in (int, float) for key in ('from', 'to')):
            return 'caption %d: "from" and "to" must be numbers' % i
    return None


def folder(clip):
    """Loads CLIP/scene.py and CLIP/captions.json, checks them, prints the lines
    and writes CLIP/check.txt. Returns (scene, captions, number of faults)."""
    for name in ('scene.py', 'captions.json'):
        if not os.path.isfile(os.path.join(clip, name)):
            print('there is no %s in %s' % (name, clip))
            raise SystemExit(2)
    path = os.path.join(clip, 'scene.py')
    spec = importlib.util.spec_from_file_location('clip_scene', path)
    scene = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(scene)
    except SyntaxError as e:
        unreadable('%s, line %s: %s' % (os.path.basename(e.filename or path), e.lineno, e.msg))
    except Exception as e:
        unreadable(scene_error(e, path))
    for name in ('PARTS', 'FRAMES', 'pose'):
        if not hasattr(scene, name):
            unreadable('scene.py has no %s' % name)
    if type(scene.FRAMES) is not int:
        unreadable('scene.py: FRAMES must be a whole number')
    try:
        with open(os.path.join(clip, 'captions.json'), encoding='utf-8-sig') as fh:
            captions = json.load(fh)
    except json.JSONDecodeError as e:
        unreadable('captions.json, line %d, column %d: not valid JSON (%s)' % (e.lineno, e.colno, e.msg))
    except UnicodeDecodeError:
        unreadable('captions.json is not saved as UTF-8 text')
    if wrong_shape(captions):
        unreadable('captions.json: ' + wrong_shape(captions))
    try:
        lines, faults = run(scene.PARTS, scene.FRAMES, scene.pose, captions, getattr(scene, 'TOUCH', ()))
    except Exception as e:                          # something scene.py hands the checks is not as they expect
        unreadable(scene_error(e, path))
    with open(os.path.join(clip, 'check.txt'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines) + '\n')
    print('\n'.join(lines[:30] + (['... all of them in check.txt'] if len(lines) > 30 else [])), flush=True)
    return scene, captions, faults


def ranges(frames):
    """'frames 3-7, 12: ' for a list of frame numbers, '' for none."""
    if not frames:
        return ''
    runs = []
    for f in sorted(set(frames)):
        if runs and f == runs[-1][1] + 1:
            runs[-1][1] = f
        else:
            runs.append([f, f])
    text = ', '.join(str(a) if a == b else '%d-%d' % (a, b) for a, b in runs[:6])
    return 'frames %s%s: ' % (text, ' ...' if len(runs) > 6 else '')
