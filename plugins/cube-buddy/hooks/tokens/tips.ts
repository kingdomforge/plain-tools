// THE TIPS. Each tip is one entry in the list below, the most useful first.
// Add, change, move or remove an entry, and the report, the nudge and the
// settings all follow by themselves. The advice comes from Anthropic's own pages:
//   https://code.claude.com/docs/en/costs
//   https://code.claude.com/docs/en/prompt-caching
import type { Chat, Habits, Report, SavedJob } from '../../types'
import { about, exact, whenOf } from './words'

// WHEN A TIP SHOWS. Anthropic gives the advice, not these numbers: they are ours.
const LONG = 150_000 // tokens in one chat
const COLD = 50_000 // tokens Claude has to read again after a break
const LIMIT = 80 // percent of a plan limit
const SMALL_JOBS = 8 // small jobs with a strong setting, out of the last 20
const SEARCHES = 15 // files opened or searched in one job
const INSTRUCTIONS = 5000 // tokens of instructions in every step
const TOOLS = 10_000 // tokens of connected tools in every step

// `isSaved`: this chat is safe to clear right now (hooks/safe/check.ts).
export type Facts = { isSaved: boolean; chat: Chat; habits: Habits; now: number; isOn: (tip: string) => boolean }
// A button. It only puts `command` in the message box; the person presses Enter.
// `only`: where the command works, if not everywhere. `isAsk`: words for Claude.
export type Do = { key: string; label: string; command: string; only?: 'terminal'; isAsk?: true }
// `does`: other buttons than the tip's usual ones.
type Found = { text: string; note: string; does?: readonly Do[] }
export type Tip = {
  id: string
  // Its name in the settings.
  name: string
  // The tip in words, or nothing when it doesn't fit right now.
  find: (facts: Facts, report?: Report) => Found | undefined
  does: readonly Do[]
  // When it may also show by itself in the chat; the others stay in the report.
  nudge?: 'finish' | 'back'
  // The same words here: this nudge was shown before, in any chat.
  once?: (facts: Facts) => string
}

export const SAVE: Do = {
  key: 'save', label: 'Save first', isAsk: true,
  command: 'Before I clear this chat: write what we decided and what is still open in the project’s notes. If this folder uses Git, commit the files you changed. Then check with the cube tool and tell me if it is safe to clear.',
}
export const FRESH: Do = { key: 'clear', label: 'Start fresh', command: '/clear' }
const SHRINK: Do = { key: 'compact', label: 'Shrink this chat', command: '/compact' }
const isCold = ({ chat, now }: Facts): boolean => chat.freshUntil > 0 && chat.freshUntil <= now

const LIMITS: Record<string, string> = { five_hour: '5-hour limit', seven_day: 'weekly limit', spend_limit: 'spending limit' }
export const limitName = (kind: string): string => LIMITS[kind] ?? 'limit'
// The one place that makes a limit a whole number: the nearest one, as the usage pop-up
// of the Claude app does (its Usage page rounds down). Never 100 while something is left.
export const limitPercent = (percent: number): number => percent < 100 ? Math.min(99, Math.round(percent)) : Math.round(percent)
const fullest = ({ chat, now }: Facts): Chat['limits'][number] | undefined =>
  [...chat.limits].filter(one => one.resetsAt === 0 || one.resetsAt > now).sort((a, b) => b.percent - a.percent)[0]

// Judged by size only. The cube can't tell how hard a job was.
export const isSmall = (job: SavedJob): boolean => job.steps <= 2 && job.changed === 0 && job.tokens.written <= 1000
export const isStrong = (job: SavedJob): boolean => /opus|fable|mythos/i.test(job.model) || /^(high|xhigh|max)$/.test(job.effort)

export const TIPS: readonly Tip[] = [
  {
    id: 'break', name: 'Back after a long break', nudge: 'back', does: [FRESH],
    find: facts => isCold(facts) && facts.chat.redo >= COLD
      ? {
        text: `After this break, your next message makes Claude read about ${about(facts.chat.redo)} tokens again`,
        note: `New topic? Start fresh, that costs nothing. ${facts.isSaved ? 'Your notes are saved.' : 'Claude then forgets what was only said here.'} Same topic? Just go on. Shrinking the chat costs the most right now.`,
      }
      : undefined,
  },
  {
    id: 'long', name: 'This chat is long', nudge: 'finish', does: [SAVE, FRESH, SHRINK],
    find: facts => !isCold(facts) && facts.chat.used >= LONG
      ? {
        text: `This chat is long: Claude goes over about ${about(facts.chat.used)} tokens at every step`,
        note: `New topic? ${facts.isSaved ? 'Your notes are saved, so start fresh' : 'Save first, then start fresh'}. Same topic? Shrink it: Claude keeps a summary, so small details can get lost.`,
        ...(facts.isSaved ? { does: [FRESH, SHRINK] } : {}),
      }
      : undefined,
  },
  {
    id: 'limit', name: 'Close to my plan’s limit', nudge: 'finish', does: [{ key: 'usage', label: 'See my limits', command: '/usage' }],
    find: facts => {
      const most = fullest(facts)

      return most !== undefined && most.percent >= LIMIT
        ? {
          text: `You have used ${limitPercent(most.percent)}% of your ${limitName(most.kind)}`,
          note: most.resetsAt === 0 ? 'Keep big jobs that can wait for later.' : `It starts over ${whenOf(most.resetsAt, facts.now)}. Big jobs that can wait are best kept until then.`,
        }
        : undefined
    },
    // Once for each limit, until it starts over.
    once: facts => `${fullest(facts)?.kind}:${Math.round((fullest(facts)?.resetsAt ?? 0) / 3_600_000)}`,
  },
  {
    id: 'small', name: 'A strong model on small jobs', does: [
      { key: 'model', label: 'Choose a model', command: '/model', only: 'terminal' }, { key: 'effort', label: 'Choose the effort', command: '/effort', only: 'terminal' }],
    find: ({ habits }) => habits.small >= SMALL_JOBS
      ? {
        text: `${habits.small} of your last ${habits.last} jobs were small, but used a strong model or high effort`,
        note: 'For small questions, pick a lighter model such as Sonnet, or a lower effort, when you start a new chat. Keep the strong ones for hard work. The cube only sees how big a job was, not how hard.',
      }
      : undefined,
  },
  {
    id: 'search', name: 'Claude had to search a lot', does: [],
    find: (_, report) => report !== undefined && report.state !== 'working' && (report.steps['reading'] ?? 0) >= SEARCHES && report.files.length <= 1
      ? {
        text: `Claude opened or searched files ${report.steps['reading']} times and changed ${report.files.length === 0 ? 'none' : 'one'}`,
        note: 'If you know the file or the place, name it in your message. Then Claude has less to read.',
      }
      : undefined,
  },
  {
    id: 'setup', name: 'Long instructions or many tools', does: [{ key: 'mcp', label: 'See connected tools', command: '/mcp', only: 'terminal' }],
    find: ({ chat: { setup } }) => {
      if (setup === undefined || (setup.instructions < INSTRUCTIONS && setup.tools < TOOLS)) {
        return undefined
      }
      const isText = setup.instructions >= INSTRUCTIONS
      const isTools = setup.tools >= TOOLS

      return {
        text: `Claude carries about ${about((isText ? setup.instructions : 0) + (isTools ? setup.tools : 0))} tokens of ${[isText ? 'instructions' : '', isTools ? 'connected tools' : ''].filter(Boolean).join(' and ')} in every step`,
        note: [
          isText ? `The longest file is ${setup.longest} (about ${exact(setup.longestTokens)} tokens). Anthropic suggests keeping CLAUDE.md under 200 lines.` : '',
          isTools ? 'Turn off connected apps you don’t use.' : '',
        ].filter(Boolean).join(' '),
      }
    },
  },
]

// The tips that fit right now, in the order of the list.
export const tipsFor = (facts: Facts, report?: Report): { tip: Tip; found: Found }[] =>
  TIPS.filter(tip => facts.isOn(tip.id)).flatMap(tip => {
    const found = tip.find(facts, report)

    return found === undefined ? [] : [{ tip, found }]
  })
export const tipKey = (id: string): string => `tip:${id}`
