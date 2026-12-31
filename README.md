# Plain tools

Small add-ons for people who use Claude and don't write code. Each does one job. Take only the one that is for you.

These tools were not made, checked or backed by Anthropic or OpenAI. Claude and ChatGPT are their names.

- You print, cut or saw things that have to fit something: **Test the fit**.
- You miss a helper you had in ChatGPT: **Bring my old helper**.
- You let Claude change files on your computer and want a way back: **Put it back**.
- You use Claude Code in the desktop app and want to see what Claude is doing, with a little character: **Cube Buddy**.
- You want a short video for your phone that shows one idea, and you use Claude Code: **One idea clip**.

Put it back and Cube Buddy, like the video tool, need Claude Code, which the free Claude plan does not include ([Anthropic](https://code.claude.com/docs/en/setup#authenticate)).

Words used here: a **skill** is a set of instructions that Claude [reads when it needs them](https://support.claude.com/en/articles/12512180-use-skills-in-claude). A **mod** is a small program that [changes how Claude Code works](https://code.claude.com/docs/en/plugins/mods/overview). **Claude Code** is Claude for working on your files, for example in the [Code tab of the desktop app](https://code.claude.com/docs/en/desktop) or in the terminal. A link in brackets, such as (Anthropic), shows where we read that sentence.

## The tools

| Tool | What it does for you | Where it should work |
|---|---|---|
| [Test the fit](plugins/test-the-fit/README.md) | Has you test the part that must fit before you make the whole thing | Browser, desktop app, phone, terminal |
| [Bring my old helper](plugins/bring-my-old-helper/README.md) | Builds your old ChatGPT "custom GPT" again, for Claude | Browser, desktop app, phone, terminal |
| [Put it back](plugins/put-it-back/README.md) | Copies your files before Claude changes them, and puts them back with a button | Claude Code: the desktop app's Code tab, the terminal and VS Code (not a chat, no phone button) |
| [Cube Buddy](plugins/cube-buddy/README.md) | A small cube acts out what Claude is doing and says afterwards what was checked | Claude Code. Cube: the desktop app's Code tab. Terminal: words only. VS Code: after a setting |
| [One idea clip](plugins/one-idea-clip/README.md) | Makes a short 3D video about one idea, with captions and no sound | Claude Code on a computer with Blender (Mac not tried) |

This table says what Anthropic's pages say should work: [which app loads what](https://claude.com/docs/plugins/platform-support), [where mods run](https://code.claude.com/docs/en/plugins/mods/overview). **In the desktop app, all five were tried, once each: two skills in a chat, Put it back, Cube Buddy and One idea clip in the Code tab. We have not tried any of these versions in a browser, in VS Code or on a phone.** (An earlier version of Cube Buddy is used in the desktop app; see "What was tried".) All linked pages were read on December 31, 2026. If your screen looks different, the linked page is right.

## Put it back and Cube Buddy: check your version first

Both are mods. They need **Claude Code 2.1.354 or newer, the version their tests ran on**. On 2.1.300 Put it back cannot make copies. The desktop app and the terminal each have their own copy of Claude Code.

- **Desktop app, Code tab:** type `/status` and read the **Claude Code** line. For a newer one: **Help > Check for Updates…** (Windows; press Alt if you see no menu) or **Claude > Check for Updates…** (Mac), or the Microsoft Store if the app came from there. Then start a new session. ([Anthropic](https://code.claude.com/docs/en/desktop#claude-code-version-in-the-code-tab))
- **Terminal:** `claude --version` shows it, `claude update` gets the newest. If you installed it with Homebrew, WinGet or a Linux package, update it there. ([Anthropic](https://code.claude.com/docs/en/setup#update-claude-code))

## Install a skill in the browser or the desktop app

1. In **Settings > Capabilities**, turn on **Create and edit files** (it may be called **Code execution and file creation**). Skills need it. They are there on the Free plan and the paid ones. On a work plan your organization may have to allow it. ([Anthropic](https://support.claude.com/en/articles/12512180-use-skills-in-claude))
2. Download [test-the-fit.zip](https://github.com/kingdomforge/plain-tools/raw/main/downloads/test-the-fit.zip) or [bring-my-old-helper.zip](https://github.com/kingdomforge/plain-tools/raw/main/downloads/bring-my-old-helper.zip). A ZIP is one file that holds a folder. Don't unpack it. If you land on the file's own page instead, press **Download raw file** there ([GitHub](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-files-from-github)).
3. Open your skills. In a browser: [claude.ai/customize/skills/yours](https://claude.ai/customize/skills/yours). In the desktop app: **Plugins** in the sidebar, or, if the sidebar shows **Customize** instead, that and then **Skills**. ([Anthropic](https://claude.com/docs/skills/how-to))
4. **Add**, then **Upload skill**. If the menu has no **Upload skill**, take **Upload plugin**. Choose the file; if the page then shows an **Upload** button, press it. ([Anthropic](https://claude.com/docs/skills/how-to))
5. Check that the skill is switched on, and start a new chat.

**One idea clip** has no ZIP: it runs Blender on your own computer, and a skill uploaded to claude.ai [runs in a container separate from your computer](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude).

If Claude refuses the file and says that `plugin.json` is missing, add this whole collection instead: open [claude.ai/customize/plugins](https://claude.ai/customize/plugins), then **Add**, then **Add marketplace**, and type `kingdomforge/plain-tools`. A marketplace is a list of add-ons. Then add the skill you want from it (not Put it back and Cube Buddy: a mod is not for chat; and not a tool named above as having no ZIP). A skill added to your account is also there in Claude on your phone. ([Anthropic](https://claude.com/docs/plugins/overview))

## Install in Claude Code (terminal)

**Open a terminal.** Windows: press **Win + X**, then **Windows PowerShell** or **Terminal**. Mac: press **Cmd + Space**, type `Terminal`, press Enter. The lines below go there, **not into a chat with Claude**. If it does not know `claude`, install Claude Code there first. ([Anthropic](https://code.claude.com/docs/en/terminal-guide))

**On Windows, first get [Git for Windows](https://git-scm.com/downloads/win)** and open a new terminal: adding the list needs it ([Anthropic](https://code.claude.com/docs/en/plugins/troubleshooting)). We found no page that says if the app does too.

One line per tool: it adds the list and installs the tool. Leave out the tools you don't want. If it does not know `--marketplace`, update first. Afterwards start a new session. ([Anthropic](https://code.claude.com/docs/en/plugins/install), [Anthropic](https://code.claude.com/docs/en/plugins/cli-reference))

```
claude plugin install test-the-fit --marketplace kingdomforge/plain-tools
claude plugin install bring-my-old-helper --marketplace kingdomforge/plain-tools
claude plugin install put-it-back --marketplace kingdomforge/plain-tools
claude plugin install cube-buddy --marketplace kingdomforge/plain-tools
claude plugin install one-idea-clip --marketplace kingdomforge/plain-tools
```

## Install in the desktop app's Code tab

1. Add the list: **Plugins** in the sidebar (or **Customize**, then **Plugins**), then **Add**, **Add marketplace**, and type `kingdomforge/plain-tools` ([Anthropic](https://claude.com/docs/plugins/overview#find-and-add-a-plugin)). Only add the list here; pick the tool in step 2.
2. In the Code tab: **+** by the message box, then **Add plugins**, or **Plugins** > **Browse plugins** (or **Manage plugins**). Pick the tool ([Anthropic](https://code.claude.com/docs/en/desktop#install-plugins)). If it asks where to install it, choose your user account ([Anthropic](https://code.claude.com/docs/en/plugins/install)).

**Menu differs, or no tool there?** Use the terminal line above; it installs [in the app on the same computer too](https://code.claude.com/docs/en/plugins/install). We have not tried either way.

**Put it back and Cube Buddy** are mods. A mod runs on your computer with your permissions, so install mods only from people you trust. ([Anthropic](https://code.claude.com/docs/en/plugins/mods/overview))

## Did it work?

Start a new session or chat. In the Code tab, typing `/` lists what is installed ([Anthropic](https://code.claude.com/docs/en/desktop#use-skills)).

- **Test the fit:** in the Code tab, type `/` and look for `test-the-fit`. In a chat, ask: "Design a lid I can 3D print for a jar about 70 mm across." It should ask you to measure and give you small test pieces first.
- **Bring my old helper:** in the Code tab, type `/` and look for `bring-my-old-helper`. In a chat, say: "My helper in ChatGPT is gone. Can you do it here?" It should ask you one question at a time.
- **Put it back:** in the Code tab, or in Claude Code in a terminal, type `/put-it-back`. An answer about your files means it is there. No such command, or a note that it needs a newer Claude Code: check your version.
- **Cube Buddy:** start a new session. A small note says "Your cube is here", and `/cube` opens its settings.
- **One idea clip:** in the Code tab, type `/` and look for `one-idea-clip`. Then say: "Make me a short 3D clip: when one way fails, try another." It should tell you its plan before it makes the video.

## Update later, or remove

- **A ZIP you uploaded:** download the new one, delete the old skill from your skills, then add the new one. ([Anthropic](https://support.claude.com/en/articles/12512180-use-skills-in-claude))
- **Added from the list:** in a browser, use [your plugins](https://claude.ai/customize/plugins/yours); in the Code tab, **Plugins** or **Customize** in the sidebar. ([Anthropic](https://claude.com/docs/plugins/overview), [Anthropic](https://code.claude.com/docs/en/desktop#install-plugins))
- **Terminal:** a list like this one does not update by itself unless you switch that on. For a new version: `claude plugin marketplace update plain-tools`, then `claude plugin update put-it-back@plain-tools` (the same for each tool), then a new session. To remove a tool: `claude plugin uninstall put-it-back@plain-tools`. To remove the list: `claude plugin marketplace remove plain-tools`; **that also uninstalls every tool you added from it** ([Anthropic](https://code.claude.com/docs/en/plugins/cli-reference#plugin-marketplace-remove)). ([Anthropic](https://code.claude.com/docs/en/plugins/install))
- **Removing Put it back does not remove its copies.** The folder **Put It Back Copies** stays in your home folder until you delete it yourself.
- **Removing Cube Buddy leaves its small files** in your home folder: your choices and token counts for a while in `.claude` > `plugins` > `store`, and the folder **Cube Buddy** if you made one.
- **Removing One idea clip does not remove your clips.** They stay in the `clips` folders where you made them.

## What each one reads, saves, runs and sends

This is what each tool itself adds.

- **Test the fit.** Reads what you write in the chat. Saves nothing of its own, runs no program, sends nothing.
- **Bring my old helper.** Reads what you write, and the old files or chats you give it. Saves the new helper as a ZIP file in your chat. Claude runs its own code to open and pack ZIP files; it is told never to run a program it finds in your old files. Sends nothing.
- **Put it back.** Reads the files of the chat's folder, and files Claude writes to. Saves copies in the folder "Put It Back Copies" in your home folder. Runs no other program, sends nothing.
- **Cube Buddy.** Reads what happens in the chat (steps, file names, commands, the start of your message, token counts) and asks Git which files changed. Saves your choices and token counts in Claude Code's own folder. Its code sends nothing over the network.
- **One idea clip.** Reads your idea and its own files. Saves a folder `clips` with the video in the folder you work in. Runs Blender on your computer. Its scripts send nothing.

## What was tried, and what wasn't

- **Test the fit.** Tried once in the real desktop app, with the model Claude Opus, on January 1, 2027: asked for a jar lid, Claude made three test rings beside the lid in its 3D design tool, asked for the measured size and said to print the rings first. Everything else was tried with the model Claude Sonnet and with made-up people. The latest change (parts it will not design) was tried once each with a stove knob and a baby rattle, which it declined, and a jar lid and a coat hook, which it designed test pieces for. The rest was tried mostly on earlier versions of the text. Nobody has printed or cut anything from it. Not tried: the model Haiku.
- **Bring my old helper.** Tried once by a person in the real desktop app, on January 1, 2027, with a made-up helper and only the first three questions: it asked about "Migrate to plugin" first, then one question at a time. That talk stopped there, so no helper was built in it. Everything else was tried with made-up people and with Claude Sonnet only. The text as it is now was tried with two made-up people who had kept their instructions and files: the program among them was not taken along without a yes (Claude asked first, or once left it out and said so). In those tries Claude could only read, so no ZIP file was made. The version before this change was tried in five talks from memory; in one of them Claude never asked about one rule, so the new helper lacked it. With a plugin file or old chats, only earlier versions were tried. Not tried: a real file from ChatGPT (OpenAI says what goes into it, but not how the ZIP is laid out), and uploading the helper it builds.
- **Put it back.** Its own tests, and runs of the real terminal app on one Windows PC with a stand-in in place of the AI, all on this version. Tried once by a person in the real desktop app on Windows, on January 1, 2027, with one small text file: Claude changed a word, the button showed above the message box, and pressing it in the panel brought the old word back. Not tried: VS Code, Mac, Linux, cloud-synced or network folders.
- **Cube Buddy.** An earlier version is used every day in the desktop app on one Windows PC. This version passes its own tests on Claude Code 2.1.354, and that Claude Code installed and started it in a try without the real AI. It was tried once by a person in the real desktop app on Windows, on January 1, 2027, with one small job: one cube showed, it reached its house when the step was done, and `/cube` opened the settings. Its helpers' desks have never been seen there. Not tried: a Mac, a phone, VS Code.
- **One idea clip.** On one Windows PC with Blender 5.2, its scripts made the example clip and one clip that a fresh Claude wrote. Claude Code 2.1.354 installed it and listed the skill, in a try without the real AI. It was used once by a person in the real desktop app (Code tab, Windows), on January 1, 2027: one sentence gave a finished 9.5-second clip with readable captions. Not tried on a Mac.

License: [MIT](LICENSE). Changes: [CHANGELOG](CHANGELOG.md).
