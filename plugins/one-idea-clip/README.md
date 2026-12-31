# One idea clip

## What it does
You say one idea, and Claude makes a short upright 3D video about it: 6 to 10 seconds, with a title and captions, no sound, ready for a phone. A little character made of three stacked stones acts it out.

![Three still pictures from the example clip: a jump toward a bell, a sad face, and a happy one with the word Ding](pictures/stills.png)

Three pictures from the example that comes with it, cut from the frames Blender made.

## What you need
- **Claude Code on your own computer**, with Windows. The steps below use the one-line install, which [needs Claude Code 2.1.292 or newer](https://code.claude.com/docs/en/plugins/install) in a terminal (Anthropic, read December 31, 2026). The skill has been used only once inside Claude Code, so there may be limits we have not found. Claude Code is not part of the free Claude plan: it takes a paid plan or a Console account ([Anthropic](https://code.claude.com/docs/en/setup#authenticate), read December 31, 2026).
- **Blender 5.2**, the one program the video needs: [blender.org/download](https://www.blender.org/download/). Blender is [free and open source](https://github.com/blender/blender) (Blender's own page, read December 31, 2026). We made the clips with 5.2 and tried no other version.
- A Mac may work: the skill names where Blender lies there, but **nothing was tried on a Mac**.

Claude tells you if Blender is missing. The skill tells it never to install or download anything itself.

## Install
In a terminal, not in a chat with Claude (on Windows, first get [Git for Windows](https://git-scm.com/downloads/win) and open a new terminal: [why](https://code.claude.com/docs/en/plugins/troubleshooting)): `claude plugin install one-idea-clip --marketplace kingdomforge/plain-tools`, then start a new session. See [the front page](../../README.md) for how to open a terminal, and for the desktop app's Code tab. **There is no ZIP to upload** to claude.ai: this skill runs Blender on your own computer, and a skill uploaded there [runs in a container separate from your computer](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude) (Anthropic, read December 31, 2026).

**Did it work?** In the Code tab, type `/` and look for `one-idea-clip`.

**Update later:** `claude plugin marketplace update plain-tools`, then `claude plugin update one-idea-clip@plain-tools`, then a new session. **Remove:** `claude plugin uninstall one-idea-clip@plain-tools` ([Anthropic](https://code.claude.com/docs/en/plugins/install), read December 31, 2026). Your `clips` folders stay until you delete them yourself.

## Use it
Open Claude Code in an empty folder and say your idea, for example:

    Make me a short 3D clip: when one way fails, try another.

Claude tells you its plan, makes a few pictures for you to see, then the video. It asks your permission before it runs things, unless you have set it not to ask. The video lands in `clips/<name>/<name>.mp4`. Play it once on your phone before you post it.

## What it costs you
- **Time.** On one Windows PC, drawing and writing the 7-second example took under 3 minutes, and a 7.5-second clip about 3 and a quarter minutes. Writing and checking the scene comes on top, and a slower computer takes longer.
- **Disk space.** The example's `work` folder held about 830 MB afterwards, with the pictures of more than one run. You can delete that folder once you are happy with the video; look first whether you put anything of your own in it. A later change then draws all pictures again.
- **Your Claude usage**, like any other work you give Claude. We have not counted it.

## What it reads, saves, runs and sends
It is instructions for Claude, [SKILL.md](skills/one-idea-clip/SKILL.md), with scripts that Blender runs.
- **Reads:** your idea, and its own files.
- **Saves:** a folder `clips/<name>/` in the folder you work in: your captions, the scene, still pictures, the video, `sheet.png` (every tenth picture of the video on one sheet), `check.txt` (what the check by numbers found) and a `work` folder. A small preview is saved as `<name>-small.mp4`, a short try as `<name>-try.mp4`.
- **Runs:** Blender, with the skill's scripts. If Python is on your computer, Claude may use it for the quick check.
- **Sends:** its scripts send nothing and download nothing. What you say and what Claude reads goes to Claude, as in any chat.

## What it can't do
- No sound. One idea in each clip. Upright, 6 to 10 seconds.
- The actor is always the three stones, on sandy ground.
- The check by numbers does not tell whether the clip is good. Look at it yourself.

## What was tried
- The example clip and one clip that a fresh Claude wrote from the skill were made on one Windows PC with Blender 5.2. That fresh Claude could not start Blender; we ran its files unchanged.
- Whether your sentence starts the skill was tried with a stand-in for the app, not the app: 10 of 10 fitting sentences started it, 10 of 10 others did not.
- Claude Code 2.1.354 installed it from this collection and listed the skill, with a stand-in in place of the AI.
- Used once by a person in the real desktop app (Code tab, Windows), on January 1, 2027, with "Make me a short 3D clip: practice makes it easier.": a finished 9.5-second clip, zero faults in the check by numbers, readable captions. At the end the character half hides the flag beside it. The `work` folder held 628 MB.
- **Not tried:** the terminal with the real AI, a Mac, another Blender version.

## Whose work is inside
The character, the shapes and the scripts were made for this tool. No pictures, sounds or code from others are inside. The letters in the video are drawn with Inter, a font that comes with Blender and is not part of this package ([SIL Open Font License 1.1](https://github.com/blender/blender/blob/blender-v5.2-release/release/license/license.md), Blender's own license list, read December 31, 2026).

## License
[MIT](LICENSE).
