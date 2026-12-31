"""Lays the words on the finished frames and writes the stills, the sheet of
every tenth frame and the video. All of it with Blender alone."""
import os
import re
import time

import bpy
import numpy as np

from . import for_blender
from .geo import FPS

HALF_WRITTEN = r'kit-[0-9a-f]{8}.*\.mp4'          # the names movie() writes under


def read(path):
    """A picture as rows x columns x RGBA, the bottom row first."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)


def write(path, px):
    h, w = px.shape[:2]
    img = bpy.data.images.new('out', w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(px, dtype=np.float32).ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()
    bpy.data.images.remove(img)


def half(px):
    """Half the size; see-through places don't darken the colours beside them."""
    h, w = px.shape[0] // 2, px.shape[1] // 2
    px = px[:2 * h, :2 * w].copy()
    px[..., :3] *= px[..., 3:]
    px = px.reshape(h, 2, w, 2, 4).mean(axis=(1, 3))
    px[..., :3] /= np.maximum(px[..., 3:], 1e-6)
    return px


class Words:
    """The title and caption pictures, cut to where they have anything."""

    def __init__(self, folder, times, small):
        names = [('title', 0, 10 ** 9)]
        names += [('caption%d' % i, round(c['from'] * FPS), round(c['to'] * FPS)) for i, c in enumerate(times)]
        self.layers = []
        for name, first, end in names:
            px = read(os.path.join(folder, name + '.png'))
            if small:
                px = half(px)
            rows, cols = np.flatnonzero(px[..., 3].any(axis=1)), np.flatnonzero(px[..., 3].any(axis=0))
            where = (slice(rows[0], rows[-1] + 1), slice(cols[0], cols[-1] + 1))
            self.layers.append((first, end, where, px[where].copy()))

    def lay(self, px, f):
        for first, end, where, words in self.layers:
            if first <= f < end:
                a = words[..., 3:]
                px[where + (slice(0, 3),)] = px[where + (slice(0, 3),)] * (1 - a) + words[..., :3] * a
        px[..., 3] = 1
        return px


def compose(frames_dir, words, frames, paths):
    """Writes each frame with its words to its path in `paths`. Returns them."""
    started = time.time()
    for f, path in zip(frames, paths):
        write(path, words.lay(read(os.path.join(frames_dir, 'f%04d.png' % f)), f))
    print('words laid on %d pictures in %.0f s' % (len(paths), time.time() - started), flush=True)
    return paths


def sheet(paths, target):
    """Every tenth picture in one, small, seven in a row, top left first."""
    picks = paths[::10]
    step = max(1, read(picks[0]).shape[1] // 216)
    small = [read(p)[::step, ::step].copy() for p in picks]         # keep the small ones only
    h, w = small[0].shape[:2]
    rows = (len(small) + 6) // 7
    out = np.ones((rows * (h + 4) - 4, 7 * (w + 4) - 4, 4), dtype=np.float32)
    for n, px in enumerate(small):
        top = out.shape[0] - (n // 7) * (h + 4)            # the array starts at the bottom
        left = (n % 7) * (w + 4)
        out[top - h:top, left:left + w] = px
    write(target, out)


def boxes(fh, start, end):
    """The MP4 boxes from `start` to `end`: (name, first byte of the inside, end)."""
    while start < end:
        fh.seek(start)
        head = fh.read(8)
        size, skip = int.from_bytes(head[:4], 'big'), 8
        if size == 1:
            size, skip = int.from_bytes(fh.read(8), 'big'), 16
        if len(head) < 8 or size < skip or start + size > end:
            raise ValueError('cut off')
        yield head[4:], start + skip, start + size
        start += size


def not_whole(path, pictures):
    """Why the MP4 at `path` would not play to its end, or None. A player needs its
    closing part (moov), which also says how many pictures there are."""
    end = os.path.getsize(path)
    if not end:
        return 'it is empty'
    with open(path, 'rb') as fh:
        try:
            top = {name: (a, b) for name, a, b in boxes(fh, 0, end)}
            if b'moov' not in top:
                return 'its closing part is missing'
            a, b = top[b'moov']
            for want in (b'trak', b'mdia', b'minf', b'stbl', b'stsz'):
                a, b = next((x, y) for name, x, y in boxes(fh, a, b) if name == want)
        except (ValueError, StopIteration):
            return 'it is cut off or damaged'
        fh.seek(a + 8)
        count = int.from_bytes(fh.read(4), 'big')
    if count != pictures:
        return 'it holds %d pictures, not %d' % (count, pictures)
    return None


def remove_half_written(folder):
    """Our own video files in `folder`, then the folder if that leaves it empty."""
    for name in os.listdir(folder):
        if re.fullmatch(HALF_WRITTEN, name):
            try:
                os.remove(os.path.join(folder, name))
            except OSError:
                pass                                # still held open: it stays
    try:
        os.rmdir(folder)                            # refuses a folder with anything in it
    except OSError:
        pass


def movie(paths, size, target):
    """Blender's own video writer: MP4, H.264, 30 a second, no sound."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.sequence_editor_create()
    strip = scene.sequence_editor.strips.new_image(name='frames', filepath=paths[0], channel=1, frame_start=1)
    for path in paths[1:]:
        strip.elements.append(os.path.basename(path))
    r = scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = size[0], size[1], 100
    r.fps = FPS
    r.use_sequencer = True
    scene.frame_start, scene.frame_end = 1, len(paths)
    scene.view_settings.view_transform = 'Standard'
    out = r.image_settings
    if hasattr(out, 'media_type'):              # Blender 5: say "video" before the format
        out.media_type = 'VIDEO'
    out.file_format = 'FFMPEG'
    r.ffmpeg.format = 'MPEG4'
    r.ffmpeg.codec = 'H264'
    r.ffmpeg.constant_rate_factor = 'HIGH'
    r.ffmpeg.ffmpeg_preset = 'GOOD'
    r.ffmpeg.audio_codec = 'NONE'
    folder = target + '-writing'
    os.makedirs(folder, exist_ok=True)
    mine = 'kit-' + os.urandom(4).hex()             # a new name: nothing there is written over
    try:
        r.filepath = for_blender(os.path.join(folder, mine + '.mp4'))
        bpy.ops.render.render(animation=True)
        made = [n for n in os.listdir(folder) if n.startswith(mine)]
        if len(made) != 1:
            raise RuntimeError('Blender left %d video files' % len(made))
        made = os.path.join(folder, made[0])
        why = not_whole(made, len(paths))
        if why:
            raise RuntimeError('what Blender wrote is not a whole video: %s' % why)
        os.replace(made, target)                    # only now does an older video go
    finally:
        remove_half_written(folder)
