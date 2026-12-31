"""The kit of the one-idea-clip skill."""
import os
import stat
import sys

# Captions and folder names may hold any letter. Output that goes to another program
# would stop on some of them on Windows.
for _out in (sys.stdout, sys.stderr):
    if hasattr(_out, 'reconfigure'):
        _out.reconfigure(encoding='utf-8', errors='backslashreplace')


def is_link(path):
    """A link or a Windows junction: what it shows lies somewhere else."""
    if os.path.islink(path):
        return True
    try:
        tag = getattr(os.lstat(path), 'st_reparse_tag', 0)
    except OSError:
        return False
    return tag == getattr(stat, 'IO_REPARSE_TAG_MOUNT_POINT', -1)     # only Windows has these


def for_blender(path):
    """`path` as a render path: Blender 5 fills in {names} there, doubled braces stay braces."""
    return path.replace('{', '{{').replace('}', '}}')
