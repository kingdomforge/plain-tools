"""The one command for a clip. CLIP is a folder with scene.py and captions.json.

  blender -b --factory-startup --python-exit-code 1 --python make.py -- CLIP [options]

  --doctor    what is on this computer and what is missing (no CLIP needed)
  --stills    one finished picture from the middle of each caption, and the last frame
  --at 60,165   with --stills: these frames too (a hit, a push, a landing)
  --small     the whole movement at half size, to look at
  --first 45  only the first 45 frames: a short try, <folder name>-try.mp4
  (no --stills)  the video CLIP/<folder name>.mp4 and CLIP/sheet.png; with --small the
                 video is <folder name>-small.mp4, so the finished one stays

check.py beside this file does only the number checks; this command does them first too.
Nothing is ever downloaded or installed. Frames go to CLIP/work and are used
again, so a run that was stopped goes on where it was. In CLIP/work a run removes only
pictures under the kit's own names: older frames of its own size (after a change) and
those with the words on them. A folder goes only when that leaves it empty."""
import hashlib
import os
import re
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from clipkit import checks, geo, is_link                         # noqa: E402

BLENDER_PAGE = 'https://www.blender.org/download/'
OLD_FRAMES = re.compile(r'frames-[0-9a-f]{10}(-small)?')         # the names frames_folder gives
FRAME = r'f\d{4}\.png'                                             # our pictures of one frame


def stop(message, code=1):
    print(message, flush=True)
    raise SystemExit(code)


def need_blender():
    try:
        import bpy
    except ImportError:
        stop('MISSING: this step runs inside Blender (%s):\n  blender -b --factory-startup '
             '--python-exit-code 1 --python make.py -- CLIP' % BLENDER_PAGE, 3)
    if bpy.app.version < (5, 0):
        stop('MISSING: Blender 5.2. This one is %s, too old. Get it from %s'
             % (bpy.app.version_string, BLENDER_PAGE), 3)
    if bpy.app.version[:2] != (5, 2):
        print('note: written for Blender 5.2; this is %s' % bpy.app.version_string)
    return bpy


def need_font():
    from clipkit import captions
    font = captions.font_file()
    if not os.path.isfile(font):
        stop('MISSING: the font Inter, which comes with Blender, is not there (looked for %s). '
             'Get the normal Blender from %s' % (font, BLENDER_PAGE), 3)


def doctor():
    bpy = need_blender()
    print('Blender: %s' % bpy.app.version_string)
    need_font()
    print('font: Inter, found')
    if not bpy.app.build_options.codec_ffmpeg:
        stop('MISSING: this Blender cannot write video. Get the normal one from %s' % BLENDER_PAGE, 3)
    else:
        print('video: Blender writes it itself')
    print('all there')


def frames_folder(clip, small):
    """A new folder whenever a script changed, so no old frame is used again."""
    stamp = hashlib.sha256()
    kit = os.path.join(HERE, 'clipkit')
    skip = ('captions.py', 'video.py')                  # they don't draw the 3D
    scripts = [os.path.join(kit, n) for n in sorted(os.listdir(kit)) if n.endswith('.py') and n not in skip]
    for path in scripts + [os.path.join(clip, 'scene.py')]:
        with open(path, 'rb') as fh:
            stamp.update(fh.read().replace(b'\r\n', b'\n'))
    return os.path.join(clip, 'work', 'frames-' + stamp.hexdigest()[:10] + ('-small' if small else ''))


def remove_old_frames(work, now):
    """Removes the older frames of this size, so a clip does not fill the disk. Only
    from folders that lie directly in `work`, carry our name and are no link."""
    if not os.path.isdir(work):
        return
    for name in os.listdir(work):
        path = os.path.join(work, name)
        ours = OLD_FRAMES.fullmatch(name)
        if ours and name != os.path.basename(now) and bool(ours[1]) == now.endswith('-small'):
            remove_frames(path, FRAME + r'|writing\.png')   # writing.png: from a stopped run


def remove_pictures(folder, pattern):
    """Removes our own pictures from `folder`, no other file. Returns the names of
    those that could not be removed (another program holds them open)."""
    kept = []
    if not os.path.isdir(folder):
        return kept
    for name in sorted(os.listdir(folder)):
        if re.fullmatch(pattern, name):
            try:
                os.remove(os.path.join(folder, name))
            except OSError:
                kept.append(name)
    return kept


def remove_frames(folder, pattern):
    """Removes our own pictures from `folder`, then the folder if that leaves it empty.
    A link or a junction stays, and so does what it shows."""
    if is_link(folder):
        return
    remove_pictures(folder, pattern)
    try:
        os.rmdir(folder)                        # refuses a folder with anything in it
    except OSError:
        pass


def need_real(folders):
    """Stops before anything is written through a link or a junction."""
    for folder in folders:
        if is_link(folder):
            stop('%s is a link to another folder, so nothing was done: the kit would write over files '
                 'there. Use a clip folder without that link.' % folder)


def need_writable(paths):
    """Stops with plain words before a picture that cannot be written."""
    held = []
    for path in paths:
        if os.path.exists(path):
            try:
                open(path, 'ab').close()                    # changes nothing
            except OSError:
                held.append(path)
    if held:
        stop('cannot write %s: it is open in another program, or protected. Close it and run the '
             'same command again.' % ', '.join(held))


def megabytes(folder):
    total = 0
    for top, folders, files in os.walk(folder):
        folders[:] = [d for d in folders if not is_link(os.path.join(top, d))]
        total += sum(os.lstat(os.path.join(top, f)).st_size for f in files)
    return round(total / 1e6)


def options(args):
    """Takes the options with a value out of args."""
    out = {'--at': None, '--first': None}
    for name in out:
        if name in args:
            i = args.index(name)
            if i + 1 >= len(args):
                stop('%s needs a value after it' % name, 2)
            out[name] = args[i + 1]
            del args[i:i + 2]
    try:
        also = [int(v) for v in out['--at'].split(',')] if out['--at'] else []
        first = int(out['--first']) if out['--first'] else None
    except ValueError:
        stop('--at and --first need frame numbers, such as 60,165', 2)
    return also, first


def main(argv):
    args = argv[argv.index('--') + 1:] if '--' in argv else argv[1:]
    args = list(args)
    also, first = options(args)
    if '--doctor' in args:
        return doctor()
    modes = [a for a in args if a.startswith('--')]
    folders = [a for a in args if not a.startswith('--')]
    if len(folders) != 1 or set(modes) - {'--stills', '--small'} or len(modes) > 1:
        stop(__doc__, 2)
    clip = os.path.abspath(folders[0])
    mode = modes[0] if modes else ''
    scene, words, faults = checks.folder(clip)
    if faults:
        stop('%d fault(s): repair scene.py or captions.json, then run again. Nothing was rendered.' % faults)

    need_blender()
    need_font()
    from clipkit import blend, captions, video
    work = os.path.join(clip, 'work')
    small = mode == '--small'
    total = scene.FRAMES if first is None else max(1, min(first, scene.FRAMES))
    frames_dir = frames_folder(clip, small)
    words_dir = os.path.join(work, 'captions')
    out = os.path.join(clip, 'stills')
    done = os.path.join(work, 'with-words')
    part = ('-small' if small else '') + ('-try' if total < scene.FRAMES else '')
    target = os.path.join(clip, os.path.basename(clip) + part + '.mp4')   # only a whole clip gets the plain name
    need_real([work, words_dir, frames_dir] + ([out] if mode == '--stills' else [done, target + '-writing']))
    remove_old_frames(work, frames_dir)
    names = ['title'] + ['caption%d' % i for i in range(len(words['captions']))]
    need_writable([os.path.join(words_dir, n + '.png') for n in names])
    print('drawing the words', flush=True)
    captions.draw(words, words_dir)
    if mode == '--stills':
        middles = {int((c['from'] + c['to']) / 2 * geo.FPS) for c in words['captions']}
        frames = sorted(f for f in middles | set(also) | {scene.FRAMES - 1} if 0 <= f < scene.FRAMES)
    else:
        frames = range(total)
    objects = blend.build(scene.PARTS, small)
    each = blend.render(objects, scene.pose, frames, frames_dir)
    laid = video.Words(words_dir, words['captions'], small)

    if mode == '--stills':
        kept = remove_pictures(out, r'still-f\d+\.png')
        os.makedirs(out, exist_ok=True)
        stills = [os.path.join(out, 'still-f%03d.png' % f) for f in frames]
        need_writable(stills)
        video.compose(frames_dir, laid, frames, stills)
        print('stills are in %s' % out)
        for name in sorted(set(kept) - {os.path.basename(p) for p in stills}):
            print('note: %s is an older picture, not from this run; it is open in another program '
                  'and could not be removed' % name)
        if each:
            print('rendering the whole clip takes about %d minutes on this computer (%.1f s a picture), '
                  'and writing the video comes on top' % (max(1, round(each * scene.FRAMES / 60)), each))
        return None

    remove_pictures(done, FRAME)
    os.makedirs(done, exist_ok=True)
    with_words = [os.path.join(done, 'f%04d.png' % f) for f in frames]
    every_tenth = os.path.join(clip, 'sheet.png')
    need_writable(with_words + [every_tenth])
    paths = video.compose(frames_dir, laid, frames, with_words)
    video.sheet(paths, every_tenth)
    size = (540, 960) if small else (geo.WIDTH, geo.HEIGHT)
    try:
        video.movie(paths, size, target)
    except Exception as why:                        # say what to do next, then stop
        stop('the video could not be written: %s\nThe pictures are kept in %s' % (why, done))
    remove_frames(done, FRAME)                      # the video holds these pictures now
    if total < scene.FRAMES:
        print('this is only a try (the first %d of %d frames), not the finished clip: %s'
              % (total, scene.FRAMES, target))
    else:
        print('the clip is %s' % target)
    print('every tenth frame: %s' % every_tenth)
    print('%s now holds %d MB; you can delete that folder when you are happy with the video (after '
          'that, a change draws all pictures again). Look first whether anything of your own is in it.' % (work, megabytes(work)))
    return None


if __name__ == '__main__':
    main(sys.argv)
