---
name: one-idea-clip
description: Makes a short upright 3D clip (6 to 10 seconds, 1080 x 1920, captions, no sound, MP4) with Blender from one idea, acted by a small character built of three stacked stones. Use when the user asks for a short 3D animation, a vertical video, a Short or a Reel that shows one idea, or says "make a clip about ...". Needs Blender on a Windows or Mac computer.
---

# One idea, one short 3D clip

The character is Stack: three smooth stones with a face, outdoors on a sandy flat.
Tried with Blender 5.2 on Windows; not tried on a Mac.
The skill's folder is `${CLAUDE_SKILL_DIR}`. Never change files in it: each clip is its
own folder, `clips/<short-name>/`, in the folder the user is working in.

## 1. See what is on the computer, before anything else

The one program needed is Blender ([reference/programs.md](reference/programs.md) says
where it usually is). Then run:

```
"<blender>" -b --factory-startup --python-exit-code 1 --python "${CLAUDE_SKILL_DIR}/scripts/make.py" -- --doctor
```

In PowerShell put `&` in front.

If something is missing, say at once, in plain words, what it is and the page to get it
from, and stop there. **Never download or install anything**, also not if the user's
idea is waiting; installing is theirs to do.

## 2. Captions first

One idea only. If the request holds several, pick one and say which. If the clip's folder
is there already, take another name; don't write over the user's files. Write `clips/<short-name>/captions.json` as in `${CLAUDE_SKILL_DIR}/example/captions.json`:

- a title of at most 22 characters, and 2 to 6 captions (four is usual)
- each caption at least 1.6 s, at most two lines of 18 characters, spaces and marks counted
  (`\n` breaks a line). Keep to about 14: the real width is measured only when the words are drawn, and a wide line is refused
- times in seconds, 6 to 10 seconds in all
- everyday words; read in order, they tell the idea with no sound

## 3. The end picture first, then the way there

Decide what the last frame shows: what came out, as big and clear as it can be. Nothing
new happens in the last second; only small things may still settle or blink. Then go back: one step for each caption.
Every thing moves for a reason a viewer can see (Stack pushes, bumps, lands on it).
**Fill the picture.** Stack and the thing he works with take up most of the width, and no
half of the picture stays empty for most of the clip
([reference/scene.md](reference/scene.md), "Fill the picture", has the measures).

Tell the user in a few lines: the title, the captions, what is seen at each, and what
is in the end picture. Go on unless they object or asked to approve it first.

## 4. Write the scene

Copy `${CLAUDE_SKILL_DIR}/example/scene.py` beside the captions and change it. Read
[reference/scene.md](reference/scene.md) first: the shapes, the space there is, the
feelings and the movement helpers. Use only simple shapes made with them. No logos, no
brands, no characters that belong to somebody else, also if the idea names one.

## 5. Check by numbers, until there are no faults

```
"<blender>" -b --factory-startup --python-exit-code 1 --python "${CLAUDE_SKILL_DIR}/scripts/check.py" -- "clips/<short-name>"
```

(`python3 "${CLAUDE_SKILL_DIR}/scripts/check.py" "clips/<short-name>"` does the same where
Python is there.) It renders nothing and takes seconds. Each `FAULT` line says which frames and what; repair the
scene, not the check, and run again. Zero faults means only that nothing measurable is
wrong. It does not mean the clip is good.

## 6. Stills, and look at them

```
"<blender>" -b --factory-startup --python-exit-code 1 --python "${CLAUDE_SKILL_DIR}/scripts/make.py" -- "clips/<short-name>" --stills
```

Add `--at 60,165` (frame numbers) for the moments between captions: a hit, a push, a
landing. The first picture can take a minute while Blender sets up. Open every picture in
`clips/<short-name>/stills/` and ask of each: Does it show what its caption says? Is the
face readable? Is anything dim, tiny, floating or cut off? Would a stranger get the idea
from the last one? Repair and run again. Show the user the stills and say what you would
still change.

## 7. The movement, then the clip

**Before the first long run, tell the user in one plain sentence** what comes and how
long, with the number the stills run printed, for example: "Now I make the video: about
6 minutes of work for your computer, a few more for the words and the file, and Claude
Code may ask you to allow it." If no number was printed, say you don't know yet and that
it can take from a few minutes to much longer.

Run the step 6 command with `--small` instead of `--stills` (it writes `<short-name>-small.mp4`), open
`clips/<short-name>/sheet.png` (every tenth frame) and look for jumps, slides, freezes and
things moving by themselves. Then run it with no mode for the finished clip.

Run both in the background. If a run is stopped, run the same command again: finished
frames are kept. A changed scene starts fresh, and the older frames of that size are removed.

## 8. Hand it over

Say where the MP4 is, how long it is, and what you looked at: stills and a sheet of
every tenth frame. You have not watched it play, so ask the user to play it once on a
phone before they post it. The font is Inter, from Blender (SIL Open Font License 1.1).
The video run ends by saying how big the clip's `work` folder is, often several hundred MB.
Tell the user, and that they can delete it once they are happy with the video; after that a
change draws all pictures again. If they ask you to delete it, list what is in it first: a file
that the kit did not make is theirs, so ask about it before anything goes.

## When a run fails

- `MISSING:` lines: step 1.
- A caption "too wide": shorten it or break it elsewhere.
- "the video could not be written": read the line after it, tell the user, and say the
  finished pictures are kept in the clip's `work/with-words` folder.
- Any other error from Blender: read the last lines. The kit was written for Blender 5.2;
  on another version say so to the user before changing anything, and change a copy of
  `scripts/` inside the clip's folder, never the skill.
