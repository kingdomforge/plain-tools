# The program

Blender is the only one needed. It is free. The user installs it; Claude never does.

## Blender (version 5.2)

The kit was written for Blender 5.2 and for no other version. Older than 5.0 is refused;
another 5.x runs with a note and may fail. Get it from https://www.blender.org/download/

Where it usually is:

| Computer | Path |
|---|---|
| Windows | `C:/Program Files/Blender Foundation/Blender 5.2/blender.exe` |
| Mac | `/Applications/Blender.app/Contents/MacOS/Blender` |

Also try `where.exe blender` (Windows) or `which blender` (Mac). A copy from a store or a
zip can be elsewhere: ask the user. Blender brings its own Python, so no Python has to
be installed.

It runs without a window: `-b` (background), `--factory-startup` (the user's own settings
are left alone), `--python-exit-code 1` (an error ends with code 1), `--python FILE`, and
everything after `--` goes to the script. It draws with the graphics card (EEVEE).

Blender also writes the video (MP4, H.264, 30 pictures a second, no sound) and lays the
words on it.

## Licenses

| What | License | What it means here |
|---|---|---|
| Blender | GNU GPL | the license covers the program, not the pictures you make with it |
| Inter, the font | SIL Open Font License 1.1 | comes with Blender; its letters may be used in videos |
