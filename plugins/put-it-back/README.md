# Put it back

Claude changes your files when you ask it to. This mod keeps a plain copy of them first, and gives you a button that puts them back. It is for people who let Claude work in ordinary folders (letters, photos, spreadsheets, notes) and don't use Git. Once installed, it needs no Git and no other program (on Windows, installing it from GitHub does need Git).

It needs **Claude Code 2.1.354 or newer**, the version it was tested with. On one so old that it cannot copy files for a mod, it says so when it starts and at `/put-it-back`, makes no copies and does nothing else.

Claude Code is not part of the free Claude plan: it takes a paid plan or a Console account ([Anthropic](https://code.claude.com/docs/en/setup#authenticate), read December 31, 2026).

Tried on the older 2.1.300: no copies. **Which version do you have?** The desktop app and the terminal each have their own copy of Claude Code:

- **Desktop app, Code tab:** type `/status` and read the **Claude Code** line. For a newer one: **Help > Check for Updates…** (Windows; press Alt if you see no menu) or **Claude > Check for Updates…** (Mac), or the Microsoft Store if the app came from there. Then start a new session. ([Anthropic](https://code.claude.com/docs/en/desktop#claude-code-version-in-the-code-tab), read December 31, 2026)
- **Terminal:** `claude --version` shows it, `claude update` gets the newest. If you installed it with Homebrew, WinGet or a Linux package, update it there. ([Anthropic](https://code.claude.com/docs/en/setup#update-claude-code), read December 31, 2026)

**Claude Code has its own `/rewind`.** It undoes what Claude changed with its file editing tools. A file that only commands changed isn't tracked by it and stays as it is ([Anthropic](https://code.claude.com/docs/en/checkpointing), read December 31, 2026).
`/rewind` is enough when Claude itself edited your files with those tools, and no command or helper changed others. Put it back also copies what commands change in the chat's folder, within the limits below.

## How to use it

Work with Claude as usual. You see nothing until Claude has changed something. Then:

- a small **Put it back** button shows above the message box, or
- type **/put-it-back** at any time.

The panel lists your messages, newest first: *Before your message "tidy up my recipes" (10:42): 5 files changed, 1 deleted*.

- **Put it back** puts every file back the way it was before that message, with everything Claude changed since. Deleted and moved files come back under their old names, capital letters too. Files Claude made new are moved into the folder of copies, not deleted.
- **Show files** lets you put back one file.
- **Claude isn't told that you pressed it.** When it next looks at the file, it may say that something changed it back. Tell it: "I put it back myself."
- **Pressed it by mistake?** The way the files were is kept first. Press **Put it back** on *Before you put things back*.
- If you, or another chat, changed one of these files afterwards, it names the file and asks before touching anything. It also asks when a file of yours now has the same name in other capitals (Windows and Mac take `report.txt` and `Report.txt` for one file); saying yes keeps yours first.
- A file that changes after you pressed, before its turn, is left as it is and named; press again.
- A version of a file made **between two of Claude's changes**, for instance your own edit, gets a copy too; the panel lists where it is, under *Also kept*.
- A row that would undo later messages too says so: *Goes back to before this message, also undoing 1 later message*.
- **A command that was stopped**, ran past its time limit, or was running when Claude Code closed: what it had changed is listed under your message, and the panel says that a step was cut off. It asks before putting those files back, because it cannot know whether you touched them since.
- The first time in a folder, copying can take a while. A short line under the message box says so and goes away by itself.
- **Putting back hundreds of files can take minutes**, and nothing on the screen says so meanwhile. Wait for its answer. If it was cut off, press **Put it back** again and it goes on with the rest. (We have not measured the time in the real app.)

Where no panel can be drawn, `/put-it-back` answers in text, and `/put-it-back back 1` puts back number 1 of that list.

## What it can't do

The panel names the files and folders it has no copy of under **Not covered**. The other limits below are only written here.

- **Files outside the chat's folder that a command changes.** (Files Claude writes or edits itself are copied wherever they are.) A command that spells out such a file is named, but there is no copy of it.
- **Big folders.** From commands, it copies files up to **200 MB** each, **5,000 files** and **1 GB** in all, newest first. It looks at no more than about 8,000 files and folders. Why these numbers, measured on one Windows PC: with 1,000 small files the first command waited 6 to 11 seconds and later ones about a quarter of a second more; with 5,000 (the limit) the first waited half to three quarters of a minute once and later ones one to two seconds more, a few seconds in the moments right after that first copy; big files cost little time (1 GB in five files added a fraction of a second on that fast disk), so the size limits are there mainly to keep the copies from filling your disk. Your computer may be slower, and a cloud-synced or network folder much slower.
- **A file Claude writes or edits** is copied up to 200 MB.
- **Left out on purpose:** `node_modules`, `.git`, `.venv`, `venv`, `__pycache__`, `.cache`, the recycle bin, and `AppData`/`Library` when Claude works in your home folder.
- **Shortcuts and links** are not followed. If a link now stands where a file or folder was, putting back leaves it, writes nothing through it and names it; remove the link and press again.
- **What you save while a command of Claude's runs** counts as Claude's change: putting that message back takes your save out without a special question (your version is kept first, and undoing brings it back). If the command itself writes over your save while it runs, that save has no copy.
- **Read-only files** can be put back; they come back without the read-only mark.
- **On Mac and Linux** (not tried there), a file that had been deleted or moved comes back readable by you only, and a script loses its right to run: that is how Claude Code copies.
- **A save in the very instant** a file is being written back is not protected.
- **Add-on tools** (MCP): the folder is checked around those whose names say they write, run, move or delete. One with another name is not watched.
- **A change that keeps both a file's size and its time** is not noticed.
- **Commands running in the background** (asked for, or moved there at their time limit): what they change later is picked up at your next step, and you are asked before it is put back. After a command was cut off, the same is true of anything still going on. While one is left running, each new message and each edit looks at the whole folder first (a moment longer in a big one). What it changes while another command runs is listed under that later message, and putting that one back undoes it.
- It is not a backup. The copies are on the same disk as your files.
- It copies what changes through Claude. It does not watch your own editing.

## What it reads, saves and runs

- **Reads:** the files and folder listings of the chat's folder; a file Claude is about to write or edit, wherever it is; size and time of files a command names; your home folder's location (`USERPROFILE` or `HOME`); the text of your message, for the names of the folders.
- **Saves:** its copies and notes only in the folder **`Put It Back Copies`** in your home folder (for example `C:\Users\YourName\Put It Back Copies`). There is one folder for each folder Claude worked in, and in it one for each message, named with date, time and first words, with the earlier files under `before` and versions met in between under `also kept`. A small file there, `note.json`, lists what changed and holds **up to 200 characters of your message**; its first words are also in the folder's name. `Latest copy` holds each file as it was last seen, and `latest stamp.txt` changes whenever it does, so a second chat notices. They are ordinary files: you can copy them back by hand. Very long paths are kept under `long names`. While a command runs, a small note of what the folder held is in `running`, and it goes when the command is over. If a file made place for a folder of the same name, the older copy is renamed with *(was a file)*, or the other way round.
- **Changes your files** only when you press Put it back (or type it).
- **Runs:** no programs.
- **Sends:** nothing. Copies stay on your computer. The mod makes no network requests.

The first command in a folder makes a full copy of it, so it takes as much disk space again (up to 1 GB), and each changed version is kept on top. No copy is ever removed by itself. The panel shows the space used and has a button to **Clear copies older than 30 days**, which says what will go and asks once more.

## Updating and removing

Claude Code does not update plugins from other people's lists (marketplaces) by itself unless you turn that on for the list. To update in the terminal: type `/plugin`, open the **Marketplaces** tab, pick the list you installed this from and choose **Update marketplace**, then run `/reload-plugins`. This is from Anthropic's page [Install and manage plugins](https://code.claude.com/docs/en/discover-plugins), read on December 31, 2026.

Removing the mod does **not** remove the folder `Put It Back Copies`: your copies stay until you delete that folder yourself.

## Privacy

Copies are ordinary files with no password, readable by whoever can read your home folder. If your folder holds private things, so do the copies. If your home folder is synced to a cloud service, the copies are synced too.

## Install
In a terminal, not in a chat with Claude (on Windows, first get [Git for Windows](https://git-scm.com/downloads/win) and open a new terminal: [why](https://code.claude.com/docs/en/plugins/troubleshooting)): `claude plugin install put-it-back --marketplace kingdomforge/plain-tools`, then start a new session. To open a terminal: on Windows press **Win + X**, then **Windows PowerShell** or **Terminal**; on a Mac press **Cmd + Space**, type `Terminal`, press Enter ([Anthropic](https://code.claude.com/docs/en/terminal-guide), read December 31, 2026). For the desktop app see [the front page](../../README.md).

**Did it work?** Type `/put-it-back` in Claude Code.

**Update later:** `claude plugin marketplace update plain-tools`, then `claude plugin update put-it-back@plain-tools`, then a new session. **Remove:** `claude plugin uninstall put-it-back@plain-tools`. The folder **Put It Back Copies** stays in your home folder until you delete it yourself.

It is made for Claude Code: the desktop app's Code tab, the terminal and VS Code, not for chat ([Anthropic](https://code.claude.com/docs/en/plugins/mods/overview), read December 31, 2026). We have not tried it in VS Code. If you steer a session from your phone, the button does not show there ([Anthropic](https://code.claude.com/docs/en/plugins/mods/overview), read December 31, 2026).

## What it looks like
These are from the terminal app: its real output redrawn as a picture, and cut to the part that matters. We have no picture from the desktop app.

The button above the message box:

![A line reading "3 files changed, 2 deleted, 1 new" with a Put it back button](pictures/button.png)

The panel:

![The panel: before your message "tidy up my recipes", 3 files changed, with the buttons Show files and Put it back](pictures/panel.png)

## What was tried
Its own tests, and runs of the real terminal app on one Windows PC with a stand-in in place of the AI: files were really changed and put back, by typing `/put-it-back back 1`. Also tried this way: names that differ only in capitals, a link to a folder, a read-only file, your own edit between two of Claude's, and Claude Code being closed in the middle of the work. All of these ran on this version. Tried once by a person in the real desktop app on Windows, on January 1, 2027, with one small text file: Claude changed a word, the button showed above the message box, and pressing it in the panel brought the old word back. It has not been tried in VS Code, on a Mac or Linux, or with cloud-synced or network folders.
