"""The words of a clip, drawn by Blender: one see-through picture for the title
and one for each caption, on dark plates, in Inter (it comes with Blender; SIL
Open Font License 1.1). video.py lays them over the 3D frames, so changing a word
never renders the 3D again."""
import os

import bpy
import numpy as np

from . import for_blender
from .geo import HEIGHT, SAFE, WIDTH

CAPTION_SIZE, TITLE_SIZE = 126, 74   # 126 gives capital letters about 90 px high
SMALLEST, NARROWEST = 121, 0.895     # how far a long line is made smaller and narrower
CAPTION_BOTTOM, TITLE_TOP = 1500, 184
PLATE = (0.055, 0.145, 0.160)        # dark teal
PLATE_ALPHA, PAD_X, PAD_Y, ROUND = 0.95, 34, 30, 40


def font_file():
    return os.path.join(bpy.utils.system_resource('DATAFILES'), 'fonts', 'Inter.woff2')


def render(path):
    bpy.context.scene.render.filepath = for_blender(path)
    bpy.ops.render.render(write_still=True)


def ink_box(path):
    """Left, right, top, bottom of everything that is not see-through."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    alpha = img.pixels[:][3::4]
    bpy.data.images.remove(img)
    rows = [y for y in range(h) if max(alpha[y * w:(y + 1) * w]) > 0.5]
    cols = [x for x in range(w) if max(alpha[x::w]) > 0.5]
    if not rows:
        raise SystemExit('the text came out empty: ' + path)
    return cols[0], cols[-1] + 1, h - 1 - rows[-1], h - rows[0]


def add_plate(path, box):
    """Draws a rounded plate behind the letters."""
    img = bpy.data.images.load(path, check_existing=False)
    px = np.empty(WIDTH * HEIGHT * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    px = px.reshape(HEIGHT, WIDTH, 4)[::-1]          # row 0 on top
    left, right, top, bottom = box[0] - PAD_X, box[1] + PAD_X, box[2] - PAD_Y, box[3] + PAD_Y
    y, x = np.mgrid[0:HEIGHT, 0:WIDTH] + 0.5
    dx = np.abs(x - (left + right) / 2) - ((right - left) / 2 - ROUND)
    dy = np.abs(y - (top + bottom) / 2) - ((bottom - top) / 2 - ROUND)
    dist = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - ROUND
    plate = np.clip(0.5 - dist, 0, 1) * PLATE_ALPHA
    a = px[..., 3]
    out = a + plate * (1 - a)
    for c in range(3):
        px[..., c] = np.where(out > 0, (px[..., c] * a + PLATE[c] * plate * (1 - a)) / np.maximum(out, 1e-6), 0)
    px[..., 3] = out
    img = bpy.data.images.new('plated', WIDTH, HEIGHT, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(px[::-1]).ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()
    bpy.data.images.remove(img)


def one(font, out, name, text, size, colour, at, anchor):
    scene = bpy.context.scene
    strips = scene.sequence_editor.strips
    for old in list(strips):
        strips.remove(old)
    s = strips.new_effect(name=name, type='TEXT', channel=1, frame_start=1, length=2)
    s.text, s.font, s.font_size, s.use_bold = text, font, size, True
    s.color = colour
    s.alignment_x = 'CENTER'
    s.anchor_x = 'CENTER'
    s.anchor_y = 'CENTER'
    s.wrap_width = 0
    s.space_line = 0.92
    s.location = (0.5, 0.5)
    path = os.path.join(out, name + '.png')
    render(path)                                    # the letters alone, to measure them
    left, right, top, bottom = ink_box(path)
    room = SAFE[1] - SAFE[0] - 8
    narrow = min(1.0, room / (right - left))
    if narrow < NARROWEST:
        size = int(size * narrow / NARROWEST)
        if anchor == 'bottom' and size < SMALLEST:
            raise SystemExit('this caption is too wide, shorten it or break it elsewhere: %r' % text)
        s.font_size = size
        render(path)
        left, right, top, bottom = ink_box(path)
        narrow = min(1.0, room / (right - left))
    s.transform.scale_x = narrow
    move = at - (bottom if anchor == 'bottom' else top)
    s.location = (0.5, 0.5 - move / HEIGHT)
    render(path)
    add_plate(path, ink_box(path))


def draw(words, out):
    """Writes title.png and caption0.png ... into `out`."""
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.sequence_editor_create()
    r = scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, HEIGHT, 100
    r.film_transparent = True
    r.use_sequencer = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.frame_set(1)
    font = bpy.data.fonts.load(font_file(), check_existing=True)
    one(font, out, 'title', words['title'], TITLE_SIZE, (1.0, 0.95, 0.82, 1), TITLE_TOP, 'top')
    for i, c in enumerate(words['captions']):
        one(font, out, 'caption%d' % i, c['text'], CAPTION_SIZE, (1, 1, 1, 1), CAPTION_BOTTOM, 'bottom')
