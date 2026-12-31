# Cube Buddy

A small cube that keeps you company while Claude works. It sits at a desk that
shows the real step: code on a screen, a red pen on a changed text, a list being
ticked while tests run. Each helper that works for Claude gets a desk of its own.
When work keeps running in the background, each task gets its own small cube,
and the big cube builds a house while you wait.

**What you see depends on where you use Claude Code:**

- **Desktop app, Code tab:** the cube. This page describes this app where it does not say otherwise.
- **Terminal: no cube.** While Claude works, a playful word stands in the working line. `/cube` opens the settings (without the picture) and `/cube report` the work report. For the word and the step as text above the message box, open `/cube`, tab **Place**, and set **Cube** to **Always above the message box**. This changes it in the desktop app too.
- **VS Code:** no cube until you choose that same setting ([Anthropic](https://code.claude.com/docs/en/plugins/mods/reference#render-sites), read December 31, 2026). Not tried.
- Right-clicking the chat for the cube's menu works only in the desktop app.

This is read from its code; we have not watched any of it on screen.

**It needs Claude Code 2.1.354 or newer, the version its tests ran on.** Anthropic says mods work from 2.1.287 in the terminal and 2.1.286 in the desktop app ([Anthropic](https://code.claude.com/docs/en/plugins/mods/overview)), and the spot beside the chat from 2.1.331 ([Anthropic](https://code.claude.com/docs/en/plugins/mods/reference#render-sites)); we tried nothing older than 2.1.354. (Both pages read December 31, 2026.) In the Code tab, `/status` shows your version. Claude Code is not part of the free Claude plan: it takes a paid plan or a Console account ([Anthropic](https://code.claude.com/docs/en/setup#authenticate), read December 31, 2026).

Cube Buddy has nothing to do with Claude Code's own [`/buddy`](https://code.claude.com/docs/en/buddy), a virtual pet that also sits beside the message box (Anthropic, read December 31, 2026).

What each part does, in full, stands lower down under [Every part in detail](#every-part-in-detail).

![The cube at its desk, typing code, with a word for what it is doing](pictures/at-work.png)
![Two helpers, each at a desk of its own, above the big cube](pictures/helpers.png)

These two pictures were drawn by the mod's own code and painted on a dark ground. They are not screenshots of the app.

## Use it

It starts by itself. Type `/cube`, or right-click the chat and choose "Cube
settings", to change its look, color, size, place, movement, words and visuals,
or to use your own pictures.

You can also just ask Claude, on the computer or the phone: "make my cube blue"
or "make cube words for a baker".

## The first minute
With nothing set up, a note says "Your cube is here. Type /cube to change how it looks." In the desktop app a glowing orange cube of middle size rests beside the message box, or above it where the window is narrow. It looks around and waves now and then. When Claude starts to work, it shows the step. (This is read from its code; we have not watched it in the app.) A terminal and VS Code start without the cube (see the top of this page).

## Install
See [the front page](../../README.md). In a terminal (on Windows, first get [Git for Windows](https://git-scm.com/downloads/win) and open a new terminal: [why](https://code.claude.com/docs/en/plugins/troubleshooting)): `claude plugin install cube-buddy --marketplace kingdomforge/plain-tools`, then start a new session.

**Already have a Cube Buddy from somewhere else?** Turn that one off first: of two mods with the same name, [only one runs](https://code.claude.com/docs/en/plugins/loading) (Anthropic, read December 31, 2026).

**Did it work?** `/cube` opens its settings. In the desktop app you also see the cube.

**Update later:** `claude plugin marketplace update plain-tools`, then `claude plugin update cube-buddy@plain-tools`, then a new session. **Turn off for a while:** `claude plugin disable cube-buddy@plain-tools`. **Remove:** `claude plugin uninstall cube-buddy@plain-tools` ([Anthropic](https://code.claude.com/docs/en/plugins/install), read December 31, 2026).

## What it reads, saves, runs and sends
A mod runs on your computer with your permissions ([Anthropic](https://code.claude.com/docs/en/plugins/mods/overview), read December 31, 2026).
- **Reads:** what Claude does in the chat (tool names, file names, commands, step lists, helpers, the end of an answer), the first 90 characters of your message for the report's "You asked" line, token counts and your plan's limits.
- **Saves:** your choices and, for 30 days, the numbers of each job, in a file of its own in [Claude Code's settings folder](https://github.com/anthropics/claude-code/blob/main/mods/types/claude-code.d.ts) (Anthropic's list of what mods can do, read December 31, 2026). The report stays only in the running app.
- **Your own pictures:** only if you press the button for them, it makes a folder **Cube Buddy** > **My visuals** in your home folder and reads pictures from there.
- **Runs:** `git`, only to see which files changed. It changes nothing with it.
- **Sends:** its code sends nothing over the network and calls no AI of its own. It gives Claude one tool, `cube`, so you can ask for changes in the chat: what that tool says goes to Claude like the rest of the chat, and uses a little of your Claude usage.

**After you remove it,** two things can stay in your home folder (on Windows `C:\Users\YourName`): the settings file, in `.claude` > `plugins` > `store`, and the folder **Cube Buddy**, if you made one. Anthropic says such a settings file is deleted once nothing has used it for [a set time](https://code.claude.com/docs/en/plugins/mods/interface#keep-state), [30 days unless changed](https://code.claude.com/docs/en/settings-reference#cleanupperioddays) (read December 31, 2026). The folder stays. Delete either yourself if you want it gone now.

## What was tried
An earlier version of the cube is used every day in the desktop app on one Windows PC. This version's own tests pass on Claude Code 2.1.354. The same Claude Code, with empty settings and a stand-in in place of the AI, installed it, started it and listed `/cube`. It was tried once by a person in the real desktop app on Windows, on January 1, 2027, with one small job: one cube showed, it reached its house when the step was done, and `/cube` opened the settings. **The desks for helpers have never been seen in the app.** Not tried: a Mac, a phone, VS Code.

## Every part in detail

### The desks

The word above the step is made for the desk, such as Code-tapping or Box-ticking.

| Claude is | The desk |
| --- | --- |
| thinking | thought bubbles |
| reading a file; searching | an open book; a magnifying glass over files |
| writing code | code on a screen |
| writing a new text, or its answer to you | a sheet and a pencil |
| changing a text that isn't code | a red pen that crosses out a word |
| on the web | a browser page |
| running a command | a terminal |
| running tests or checks | a list that gets ticked |
| making a video or a picture | a film strip and scissors |
| saving the work with Git | a sheet going into a box |
| using helpers; a skill; another tool; asking you | a team; a spell book; a toolbox; a question |

The picture changes as soon as Claude begins to write a step, so a long file shows
while it is still being written. While an earlier step still runs, the cube stays on
that one. Only a command that is certain gets a special desk
(tests, film, saving). A video made by a script, or a test script whose name doesn't say
test or check, shows as an ordinary command.

**Helpers (agents)** that work, are quiet or wait each get a desk with their task
name and their step: under the big cube above the message box, or above it beside
the chat (at most four there). The rest is counted: "and 2 more at work". A helper
that ends stays for about ten seconds with Finished, Failed or Stopped. The desktop
app on the computer shows them; the terminal and the phone don't.

Ways back, all in "Cube settings": tab "Behavior", "Helpers (agents)" set to "One
small cube each" brings the little faces back. "The cube acts out" set to "Loosely"
brings back the fun pictures for each kind of work, such as cooking or a hammer.
Tab "Visuals" turns single desks off or holds them still; a desk that is off makes
way for one of the fun pictures. That switch and your own files are for the big
cube's desk (name a file like the desk in tab "Visuals", such as "Code desk.svg"); the helpers' desks follow the style, movement and speed.

**Your own pictures and words, with desks.** The cube starts at "The real work", where it
sits at a desk. A file named after a desk, a desk's word or a moment shows there. A file
named after a fun picture or its word, such as "Brewing.png" or "thinking.svg", and words
you added by hand don't show at a desk. To have them as before: "Cube settings", tab
"Behavior", "The cube acts out" set to "Loosely" (or switch a desk off in tab "Visuals",
for now and then). The tab "My own" says for every file whether it can show.

### The office

When Claude gives part of a job to a helper (a subagent), the helper gets a room in the
office: tab "Office" in "Cube settings", and below a line on the other tabs except
"Behavior" and "Tokens". The tab "Office" has a switch that hides it below the others.

A room has the task name Claude gave the helper, its real step, such as "Changing
cards.tsx", and a small cube that acts it out. Press a room for the helper's kind, how
long it has worked, its number of steps and its last five steps. The sign says:

| Sign | When |
| --- | --- |
| Working | The app says it runs. |
| Quiet for 5 minutes | It runs, but showed no new step for 5 minutes. A long command looks like this. |
| Waiting | It has not started, the app says it waits, or something of its own still runs: its helper or a background command. |
| Asleep | The app says it is idle, and nothing of its own goes on. |
| Finished, Stopped, Failed | How it ended. It keeps its room until your next message, also after Claude woke it again. |

Up to eight rooms show. With more, the ones at work come first and a line counts the rest.
A helper started by another helper gets a room too. Agents inside a workflow get none,
because the app does not list them. In the terminal and VS Code the office is
a list with the same facts. On the phone it doesn't show.

**What it reads:** the app's list of this chat's helpers (task name, kind, state, when it
started), and each helper's own steps: the tool's name, the name of a file without its
folders, the name of a web site, search words, and the short description of a command.
It stays in the memory of this chat on your computer. The office sends nothing anywhere,
asks no AI and uses none of your Claude limit.

### The path

For a bigger job Claude keeps a list of steps, and the app shows it in the chat. The cube
then leaves its corner and walks along that list, above the message box. Each step has a
lantern, and it lights up when the step is done. The bubble shows the kind of work Claude
is doing right now, and the path ends at the cube's house.

The path shows in the desktop app on the computer. The app's own list stays where it is. A
quick answer has no list, so it has no path. "Cube settings", tab "Behavior", turns it off.

### The work report

When Claude finishes, press **Is it really done?** beside "All done!". When nothing was
changed and nothing is open, the button says "See work report". The report says in plain
words what Claude did, which files changed and what to look at yourself. Type
`/cube report`, right-click the chat, or ask Claude "show my work report" to open it later.

### Is it really done?

This card helps you check work when you can't read code. It has four lists:

| List | What is in it |
| --- | --- |
| Checked | Tests and other checks that ran without an error, changed files Claude ran or opened again, pictures it looked at, and a second helper asked to check |
| Not checked | What changed and was not tested or looked at again, and Claude's own words about a gap |
| Not done | A stop, an error, a failed test, work still running, a step you said no to, steps left on Claude's list |
| Look at this yourself | Pages and texts to open, connected tools that were used, steps to ask Claude about |

Beside "All done!" one sentence gives the worst news. It is in the warning color only when
something is not done or the work was stopped. Then the cube doesn't cheer: it stands
calmly, with no tick and no confetti, and a report with something not done is headed "Not
finished yet" instead of "Finished". An empty list is faint and says "None that the cube can
see." (under Checked: "No check that the cube can see.", with a dash in place of the tick).
A list shows four lines and then "and 2 more"; **Copy** gives you all of it. **Ask Claude to check the rest** puts a request in
your message box. It sends nothing: you read it and press Enter yourself. In the terminal
and VS Code the same lists show as text. "Cube settings", tab "Report", turns the card off.
If you follow the chat from your phone with Remote Control, the card is not there: what a
mod draws [shows on your computer](https://code.claude.com/docs/en/plugins/mods/overview#where-mods-run).

#### What it goes by

It counts what happened: which files Claude changed and opened, which commands ran, in
what order, and how each ended. It also reads Claude's own step list, and picks out
sentences in Claude's last answer that admit a gap, such as "not tested". It asks no AI.

Before a command runs, the cube also looks whether the folders the command moves into
are there, at most 5 of them. It only looks: it opens nothing.

To see which files a command changed, the cube asks Git (the program that saves versions
of a project) what changed, before and after the command. It only reads: it runs
`git rev-parse`, `git status` and `git diff`. A command can take a little longer for this,
usually a fraction of a second, and Git never adds more than 2 seconds. In a folder
without Git, or when Git fails or is too slow, the card only says that commands may have
changed files.

#### What it can't know

- **If the work is good**, or if it is what you wanted. Open it and look.
- **What a test really tests.** "No error" means only that the test reported none.
- **A test that was made smaller can look like the whole one.** A project's own settings
  can tell a test to leave some tests out, and the cube can't see that. **Then the card can
  wrongly say "Nothing is left open that the cube can see".**
- **A check done another way**, such as by eye, is not counted.
- **Some full test runs don't count.** A run counts as the whole test only when the
  cube understands the whole command. With a loop, a shell inside a shell, or a setting
  or option the cube doesn't know, it says it "can't tell if a full test ran" and writes
  "(maybe only part)" behind the name. It says "No full test ran" and "(part only)" when
  the command itself names a part, such as one file or one filter.
- **A test after `cd folder;` or after `cd folder` on a line of its own** counts only when
  the folder was there before the command ran, and nothing earlier in the command could
  have removed or moved it. At most 5 folders are looked at per command. The folder could
  still go away between the look and the run, for instance while a permission question
  waits. **Then the card can wrongly count the test.**
- **Which folder names it looks at.** Only these: plain names, with or without `..` in front
  (`sub`, `../other`), and a whole path without `..`, written as that shell writes it
  (`C:\Users\YourName\other` or `C:/Users/YourName/other`, in Git Bash also `/c/Users/YourName/other` and a `\` only inside quotes; on
  Linux and Mac `/other`). In PowerShell only `cd` with the name written out. Anything else,
  such as `C:` alone, `/tmp`, `~`, a name ending in a dot, `/c/Users/YourName/other` in PowerShell, or a
  folder on the network (its address starts with two backslashes), reads "can't tell".
- **A `CDPATH` setting made outside the command** can send `cd sub` to another folder, unseen.
  Then the card can wrongly count the test.
- **A folder that is there but can't be entered** counts as there. Then the card can wrongly
  count the test.
- **A failure can stay under "Not done"** after it was fixed, when the later pass ran in a
  command the cube couldn't read. **It can also read "Not checked"** instead, when the same
  test passed later in another folder.
- **Which files a command changed**, without Git. Git also skips the files a project tells
  it to ignore, and files outside the project. So a command that may have changed something
  stays under "Not checked", also when Git shows no change.
- **Who changed a file.** If you or another program change files while a command runs, they
  are counted too.
- **Who said no**, when another program answers permission questions for you: it can read
  as "You said no".
- **Gaps Claude words another way**, or in another language than English.
- **What happened before the cube was there**, or while the app was closed. It then says
  it didn't see the whole job.

#### What it keeps

For the newest job, and for up to three older jobs with work still running: up to 1,500
steps each, with the names of files and their folders, the first 300 characters of each command, the names
Claude gave commands and helpers, Claude's open steps and the last 8,000 characters of its
answer. Of the files that commands changed, it keeps at most 1,000 names with their folders
for one job; a command past that only reads "may have changed files". And the last ten reports of the chat. All of this stays in the running app on your
computer: the cube writes none of it to a file and sends none of it anywhere. It is gone
when you close the app, and can be gone after `/clear` or `/resume`.

If you ask Claude to show the report, or send the request from the button, those words
become part of your chat, like anything you type.

The report shows no full command lines and no full folder paths. It names a check (such as
"npm test") and uses Claude's own short name for a command. Small housekeeping, such as
Claude's own to-do list, is not counted as a step. "Cube settings", tab "Report", turns
the report or its parts off.

### The tokens

Tokens are the small pieces of text that Claude reads and writes. The work report
shows how many a job used, how full the chat is, how much of your plan's limits is
used, and until when Claude can reuse the chat at the lower rate. "Show numbers"
opens the full table.

"Cube settings", tab "Tokens", starts with the four kinds of tokens, for your last job
and for this chat:

- **Input:** new text that is not saved for reuse.
- **Output:** what Claude writes, and its thinking.
- **Cache write:** new text, saved for reuse.
- **Cache read:** saved text, used again.

Under "Ways to save" the report gives tips that fit you, based on Anthropic's own
advice (https://code.claude.com/docs/en/costs). A chat shows at most one tip by
itself. A tip's button only puts a command, such as `/compact`, in your message box.
You press Enter yourself, and it never wipes what you were typing.

To learn from all your chats, the cube keeps for each job its numbers, the time, and
which model and effort were used. That stays on your computer for 30 days. It never
keeps what you type, and it sends nothing anywhere. "Cube settings", tab "Tokens",
turns off the learning, the tips, or one tip, and deletes the numbers.

The numbers are counts, not a bill. The cube sees how big a job was, not how hard it
was, so its tips can miss.

### Safe to clear

A new chat saves tokens, because Claude no longer goes over the whole old chat at every
step. But a new chat only knows what is in your files and notes. So the cube helps you
save first. Press "Save first" when it shows, or ask Claude: "save our notes, commit,
and tell me if it is safe to clear".

The cube then says "Safe to clear this chat" only when all of this is true:

- Claude is done, and nothing runs in the background.
- The files the cube saw Claude change are committed, if the folder uses Git.
- Claude has said where it wrote down your decisions and open steps.

The cube can't read your notes to check that last one, so it always shows it as
Claude's own word. This check doesn't look at which files a command changed; it only tells
you how many other files are not committed. A new message from you makes the answer old.

The cube commits nothing, saves nothing and clears nothing by itself. It asks the app
which files are not committed, and only reads the answer. Clearing never deletes your
files, and `/resume` opens the old chat again.

Do you want this after every task? Add this line to your CLAUDE.md: "When a task is done
and something was changed or decided: save the notes, commit, then check with the cube
tool and tell me if it is safe to clear." "Cube settings", tab "Tokens", turns the line
above the message box off.

### Change it

| To change | Open |
| --- | --- |
| How the cube looks, and its colors | `hooks/cube.ts` |
| One visual, or its words | its own file in `hooks/visuals/` |
| Add or remove a visual | `hooks/visuals/index.ts` |
| Which desk fits which step | `hooks/office/view.ts`, and for commands `hooks/command.ts` |
| Which fun picture fits which work | `hooks/work.ts` |
| Our words for each step | `hooks/work.ts` |
| Words for a kind of work | `hooks/jobs.ts` |
| What Claude may change when asked | `hooks/assistant.ts` |
| The choices people get | `hooks/settings.ts` |
| Where things show | `hooks/places/` |
| People's own pictures | `hooks/mine.ts` |
| The picture cards and switches in the settings | `hooks/places/cards.tsx` |
| The small pictures on those cards | `hooks/places/samples.ts` |
| How the path looks | `hooks/path/picture.ts` |
| How the cube follows Claude's step list | `hooks/path/steps.ts` |
| A part of the work report | `hooks/report/parts.ts` |
| What the report counts | `hooks/report/facts.ts` |
| What "Is it really done?" says, and which test counts | `hooks/report/rules.ts` |
| How the cube sees what commands changed | `hooks/report/changes.ts` |
| How the report looks | `hooks/report/panel.tsx` |
| A tip, or when it shows | `hooks/tokens/tips.ts` |
| The names of the four kinds of tokens | `hooks/tokens/words.ts` |
| How tokens are counted | `hooks/tokens/count.ts` |
| What stays between chats | `hooks/tokens/saved.ts` |
| When a tip shows by itself | `hooks/tokens/nudge.ts` |
| What "safe to clear" checks | `hooks/safe/check.ts` |
| What the office knows about helpers | `hooks/office/facts.ts` |
| The office's signs, lines and order | `hooks/office/view.ts` |
| The pictures of the desks, for the rooms and the big cube | `hooks/office/scenes.ts` |
| The big cube's desks: names and words | `hooks/visuals/desks.ts` |
| Where the helpers' desks stand | `hooks/places/desks.tsx` |
| The walls and signs of the rooms | `hooks/office/picture.ts` |
| How the office is laid out | `hooks/office/panel.tsx` |
| How the mod notices work | `hooks/signals.ts` |

## Whose work is inside
The cube, the desks and the other drawings are made by the mod's own code. No pictures, fonts or sounds from others are inside; text uses your computer's own letters.

## License
[MIT](LICENSE).
