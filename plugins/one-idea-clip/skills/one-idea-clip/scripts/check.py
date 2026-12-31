"""The number checks alone: every frame of a clip, nothing is rendered.
CLIP is a folder with scene.py and captions.json. Any Python 3 runs it; without
one, Blender runs it the same way it runs make.py, with CLIP after "--".

    python3 check.py CLIP

Ends with code 1 when there is a fault."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from clipkit import checks                                        # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
if len(args) != 1:
    print(__doc__)
    raise SystemExit(2)
raise SystemExit(1 if checks.folder(os.path.abspath(args[0]))[2] else 0)
