# Bring my old helper

## What it does
You had a helper in ChatGPT that did one job your way, such as writing your emails or planning your dinners. ChatGPT called it a "custom GPT", and most of them are gone now. This gives Claude a way of building you a new one that works the same way. Claude asks you one question at a time, shows where every rule comes from, lets you try it on an old question, and gives you a file to add to Claude.

## Who it's for
Anyone who misses such a helper. You don't need to write code. You can start from whatever you still have:

1. The file you downloaded after pressing "Migrate to plugin" in ChatGPT.
2. The text you typed to tell the helper what to do, with or without its files.
3. Old chats with it.
4. Only what you remember.

## An example
Shortened from a try with a made-up person, on a slightly earlier version of the text. "[...]" marks what was cut.

> **You:** hi, my gpt that made the messages for the parents of my football team stopped working. i didnt save anything and the chats are gone too. is there a way to have it again?
>
> **Claude:** Yes, I can build you a new one here in Claude that writes your parent messages the same way.
>
> [...]
>
> **Before it stopped working, did you ever press a button called "Migrate to plugin" for it?** That made a packaged copy of the helper (a "plugin") that may still be there.
>
> **You:** no, i have nothing
>
> **Claude:** No problem, we'll rebuild it from memory. I'll ask a few short questions, one at a time, and "I don't remember" is a fine answer.
>
> [...]
>
> **You:** some notes, like 'saturday away, meet 9.15 at the club, bring water'
>
> [...]
>
> **What went into it**
>
> 1. You type short notes and get one message to paste into the group chat, for your team's parents: **you wrote this** (told me today, from memory)
> 2. Team name and date on top: **you wrote this** (told me today, from memory)
>
> [...]
>
> Nobody knows: what else it always did.

## Install
See [the front page](../../README.md): the file is [bring-my-old-helper.zip](https://github.com/kingdomforge/plain-tools/raw/main/downloads/bring-my-old-helper.zip). If you land on the file's own page instead, press **Download raw file** there. In Claude Code (on Windows, first get [Git for Windows](https://git-scm.com/downloads/win) and open a new terminal: [why](https://code.claude.com/docs/en/plugins/troubleshooting)) the line is `claude plugin install bring-my-old-helper --marketplace kingdomforge/plain-tools`, then start a new session. Say, for example, "My helper in ChatGPT is gone. Can you do it here?"

## What it reads, saves, runs and sends
It is one text file of instructions, [SKILL.md](skills/bring-my-old-helper/SKILL.md). Claude [reads it when your request fits](https://support.claude.com/en/articles/12512180-use-skills-in-claude) (read December 31, 2026).
- **Reads:** what you write, and the files, saved texts or old chats you give it.
- **Saves:** the new helper, as a ZIP file in your chat for you to download.
- **Runs:** Claude uses its own code tool to open and pack ZIP files. It is told never to run a program it finds in your old files. Such a program goes into the new helper only if you say yes after hearing what it is.
- **Sends:** nothing. It is told not to search the web for anything it found, and to leave private details out of the new helper unless you say yes.

## What it can't do
- It can't get back what was never saved. From old chats or memory you get a rebuild, not the original.
- It doesn't copy a helper that someone else made. It builds from your own chats only.
- Three things don't come along: actions where the helper reached into another service, the chosen AI model, and public sharing.
- It doesn't move your ChatGPT memory or all your chats.
- It doesn't turn anything on. You do that.
- The new helper may answer differently, because a different AI is answering.

## What was tried
Tried once by a person in the real desktop app, on January 1, 2027, with a made-up helper and only the first three questions: it asked about "Migrate to plugin" first, then one question at a time. That talk stopped there, so no helper was built in it. Everything else was tried with made-up people and with Claude Sonnet only. The text as it is now was tried with two made-up people who had kept their instructions and files: the program among them was not taken along without a yes (Claude asked first, or once left it out and said so). In those tries Claude could only read, so no ZIP file was made. The version before this change was tried in five talks from memory; in one of them Claude never asked about one rule, so the new helper lacked it. With a plugin file or old chats, only earlier versions were tried. Not tried: a real file from ChatGPT (OpenAI says what goes into it, but not how the ZIP is laid out), and uploading the helper it builds.

## When the old helpers went
OpenAI retired custom GPTs on December 11, 2026 for most accounts; some company accounts have until February 28, 2027 ([OpenAI](https://help.openai.com/en/articles/20001519-custom-gpt-retirement-and-migration-faq), read December 31, 2026).
