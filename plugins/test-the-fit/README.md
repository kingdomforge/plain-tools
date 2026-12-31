# Test the fit

## What it does
You ask Claude to design something you will print or cut. If a part has to fit something (a lid on a jar, two slotted pieces, a knob on a shaft), Claude first has you make a small piece with only that part, in three sizes. You try it, tell Claude which one fitted, and Claude works out the size for the real thing. If nothing has to fit, it stays out of the way.

If you haven't measured yet, Claude doesn't have to wait for you: it may go on with a guess, and says that it is one. Measure before you print or cut anything, and tell Claude your number.

## Who it's for
People who make things with a 3D printer, a laser cutter, a saw or a knife and cardboard. You don't need to know any design words.

## An example
Shortened from a real try with Claude Sonnet. The person was made up and nothing was printed. "[...]" marks what was cut.

> **You:** I have a ceramic flower pot that's a bit oval inside, roughly 14 cm one way and 13 cm the other. Can you design a plastic insert I can 3D print that sits down inside it, for the plant to go in?
>
> **Claude:** Yes. The part that has to fit is **the insert's outside wall, which goes down inside the pot**. Print a thin oval ring first to get that right before printing the whole insert.
>
> [...]
>
> "Roughly 14 by 13" isn't close enough to print from. Measure the inside with a ruler or, better, a vernier caliper:
>
> [...]
>
> Then tell me: **which one goes in and lifts out without catching, with the least gap?** If none does, were they all too tight or all too loose? If one catches in only one spot, tell me where, since pots are often not a true oval.
>
> **You:** I printed the three rings. All three are too tight.
>
> **Claude:** Even ring 3, the smallest, was too tight, so the next three go smaller still: **0.6 + 0.2 = 0.8 mm** under the pot, then 1.0 and 1.2.
>
> [...]

## Install
See [the front page](../../README.md): the file is [test-the-fit.zip](https://github.com/kingdomforge/plain-tools/raw/main/downloads/test-the-fit.zip). If you land on the file's own page instead, press **Download raw file** there. In Claude Code (on Windows, first get [Git for Windows](https://git-scm.com/downloads/win) and open a new terminal: [why](https://code.claude.com/docs/en/plugins/troubleshooting)) the line is `claude plugin install test-the-fit --marketplace kingdomforge/plain-tools`. Then start a new session.

## What it reads, saves, runs and sends
It is one text file of instructions, [SKILL.md](skills/test-the-fit/SKILL.md). Claude [reads it when your request fits](https://support.claude.com/en/articles/12512180-use-skills-in-claude) (read December 31, 2026).
- **Reads:** what you write in the chat.
- **Saves:** nothing of its own.
- **Runs:** no program.
- **Sends:** nothing.

## What it can't do
- It is told not to design parts that sit on a stove, oven or engine, belong to gas or mains power, go into a small child's mouth, or hold a person's weight. It says what to buy or whom to ask instead.
- A test piece shows the fit only, not whether the thing holds weight or lasts.
- The starting sizes are places to start, not promises. Two numbers come from makers' pages ([Prusa](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135), [Formlabs](https://formlabs.com/global/blog/solidworks-tutorial-3d-printing-modeling-inspection/)). Our own, with no source: all the cardboard and wood figures, the steps between the printing sizes, and how much shorter a long piece is cut.
- With Claude's 3D design tool it was tried only once (see below), so we can't say that it always works there.

## What was tried
Tried once in the real desktop app, with the model Claude Opus, on January 1, 2027: asked for a jar lid, Claude made three test rings beside the lid in its 3D design tool, asked for the measured size and said to print the rings first. Everything else was tried with the model Claude Sonnet and with made-up people. The latest change (parts it will not design) was tried once each with a stove knob and a baby rattle, which it declined, and a jar lid and a coat hook, which it designed test pieces for. The rest was tried mostly on earlier versions of the text. Nobody has printed or cut anything from it. Not tried: the model Haiku.
