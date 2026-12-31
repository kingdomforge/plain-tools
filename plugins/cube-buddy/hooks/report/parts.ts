// THE REPORT'S PARTS. Each part is one entry in the list below. Add, change,
// move or remove an entry, and the panel, the copied text and the "Show" choice
// in the settings all follow by themselves.
import type { Card, Report } from '../../types'
import type { Safety } from '../safe/check'
import { FRESH, limitName, limitPercent, SAVE, tipsFor, type Do, type Facts } from '../tokens/tips'
import { TOKEN_KINDS, about, exact, readIn, timeOf, total, whenOf } from '../tokens/words'
import { KINDS } from '../work'
import { isWarning, LISTS, MOST_LINES, SENTENCE, quietLine } from './rules'

// One line: words, a smaller note under it, words at the right, a bar, and buttons
// that put a command in the message box. `as`: a sentence or a small heading of
// the card, with the list it stands over.
export type Line = { text: string; note?: string; side?: string; share?: number; does?: readonly Do[]; as?: 'say' | 'head'; list?: (typeof LISTS)[number]['id']; isFaint?: boolean }
// `running`: background tasks that still work. `explains`: say what steps mean.
// `now`: how the chat stands, only with the newest report. `isTableOpen`: show `table` too.
// `card`: "Is it really done?" for this report. `isAll`: every line of it, for
// Copy and for Claude. `byCommand`: files that Git saw commands change.
export type More = { running: readonly string[]; explains: boolean; now?: Facts; safety?: Safety | undefined; isTableOpen?: boolean; card?: Card; isAll?: boolean; byCommand?: number }
// `table`: extra lines behind the "Show numbers" button.
export type Part = { id: string; title: string; lines: (report: Report, more: More) => Line[]; table?: (report: Report, more: More) => Line[] }

const many = (count: number, one: string, more = `${one}s`): string => `${count} ${count === 1 ? one : more}`
const some = (names: readonly string[], most = 5): string =>
  [...new Set(names)].slice(0, most).join(', ') + (new Set(names).size > most ? ` and ${new Set(names).size - most} more` : '')

const pieces = (path: string): string[] => path.split(/[\\/]/).filter(Boolean)
// Only the file's name. Its folder is added when two files share a name.
export function nameOf(path: string, all: readonly { path: string }[]): string {
  const name = pieces(path).at(-1) ?? path
  const isTwin = all.filter(one => pieces(one.path).at(-1) === name).length > 1

  return isTwin ? `${name} in ${pieces(path).at(-2) ?? 'the main folder'}` : name
}
const isTemporary = (path: string): boolean => /[\\/](temp|tmp)[\\/]/i.test(path)

// Under a list with nothing in it. Its heading is faint too: a green tick never
// stands above "nothing".
export const NOTHING = 'None that the cube can see.'
export const NO_CHECK = 'No check that the cube can see.'
export const HELPS = 'This helps you check. It counts what Claude did; it can’t tell if the work is good.'

// The card's lines: the worst news, four lists, and what the card can't do.
function cardLines({ state }: Report, { card, isAll }: More): Line[] {
  if (card === undefined) {
    return []
  }
  const some = (id: (typeof LISTS)[number]['id']): Line[] => {
    const list = card.lists[id]
    const shown: Line[] = (isAll === true ? list : list.slice(0, MOST_LINES)).map(one => ({ ...one, list: id }))

    return list.length > shown.length ? [...shown, { text: `and ${list.length - shown.length} more`, list: id, isFaint: true }] : shown
  }

  if (card.isQuiet && state !== 'working') {
    return [{ text: quietLine(card), as: 'say' }, ...card.lists.look.length > 0 ? [{ text: 'Look at this yourself', as: 'head' as const, list: 'look' as const }, ...some('look')] : []]
  }

  return [
    { text: state === 'working' ? 'Still working. So far:' : SENTENCE[card.level], as: 'say' },
    ...LISTS.flatMap(({ id, title }) => card.lists[id].length > 0
      ? [{ text: title, as: 'head' as const, list: id }, ...some(id)]
      : [{ text: title, as: 'head' as const, list: id, isFaint: true }, { text: id === 'checked' ? NO_CHECK : NOTHING, list: id, isFaint: true }]),
    { text: HELPS, as: 'say' },
  ]
}

export const PARTS: readonly Part[] = [
  // The key stays "checks": it held "Please check", which the card replaced.
  { id: 'checks', title: 'Is it really done?', lines: cardLines },
  {
    id: 'did', title: 'What Claude did',
    lines: (report, { explains }) => {
      const most = Math.max(1, ...Object.values(report.steps))

      return KINDS.map(kind => ({ kind, count: report.steps[kind.id] ?? 0 }))
        .filter(one => one.count > 0)
        .sort((a, b) => b.count - a.count)
        .map(({ kind, count }) => ({ text: kind.many, side: String(count), share: count / most, ...(explains ? { note: kind.means } : {}) }))
    },
  },
  {
    id: 'files', title: 'What changed',
    lines: ({ files, commands }, { byCommand = 0 }) => files.length === 0
      ? [{ text: byCommand > 0 ? 'No files edited directly. Commands changed some.' : commands.length > 0 ? 'No files that the cube could see.' : 'No files.' }]
      : files.map(one => ({
        text: `${nameOf(one.path, files)} (${one.isNew ? 'new' : 'changed'}${isTemporary(one.path) ? ', temporary' : ''})`,
        side: one.isNew ? many(one.plus, 'line') : one.plus + one.minus === 0 ? '' : `${many(one.plus, 'line')} added, ${one.minus} removed`,
      })),
  },
  {
    id: 'safe', title: 'Safe to clear this chat?',
    // Only with the job it was judged by: an older report can't say it.
    lines: ({ id, state }, { safety }) => safety === undefined || safety.job !== id || state === 'working' ? [] : [
      safety.level === 'safe' ? { text: 'Yes. A new chat can go on from your notes.', does: [FRESH] }
        : safety.level === 'wait' ? { text: 'Not yet. Wait until everything has finished.' }
          : { text: 'Not yet.', does: [SAVE] },
      ...safety.checks.map(one => ({ text: `${one.isOk === undefined ? '' : one.isOk ? '✓ ' : '✗ '}${one.text}`, ...(one.note === undefined ? {} : { note: one.note }) })),
    ],
  },
  {
    id: 'tokens', title: 'Tokens used',
    lines: ({ tokens }, { now }) => {
      if (tokens === undefined) {
        return []
      }
      const read = readIn(tokens)
      const again = read === 0 ? 0 : Math.floor((tokens.reread / read) * 100)
      const lines: Line[] = [{
        text: `Claude read ${about(read)} tokens and wrote ${about(tokens.written)}`,
        note: again >= 50 ? `${again}% of the reading was reused from earlier steps, at a much lower rate.` : 'Most of the reading was new. Reused reading costs much less.',
      }]

      if (now === undefined) {
        return lines
      }
      const { used, window, limits, freshUntil, redo, setup } = now.chat
      const room = setup?.window === window ? setup.room : window

      if (used > 0 && room > 0) {
        lines.push({ text: 'How full this chat is', side: `${about(used)} of ${about(room)}`, share: Math.min(1, used / room) })
      }
      for (const one of limits.filter(limit => limit.resetsAt === 0 || limit.resetsAt > now.now)) {
        const name = limitName(one.kind)
        lines.push({
          text: `${name.charAt(0).toUpperCase()}${name.slice(1)} of your plan`, side: `${limitPercent(one.percent)}% used`, share: Math.min(1, limitPercent(one.percent) / 100),
          // While there is plenty left, the time only adds clutter.
          ...(one.resetsAt > 0 && one.percent >= 50 ? { note: `Starts over ${whenOf(one.resetsAt, now.now)}.` } : {}),
        })
      }
      if (freshUntil > now.now) {
        lines.push({ text: 'This chat is still fresh', side: `until ${timeOf(freshUntil, now.now)}`, note: 'Until then, Claude can reuse it at the lower rate. Every message gives it more time.' })
      } else if (freshUntil > 0) {
        lines.push({ text: 'This chat is no longer fresh', note: `Your next message makes Claude read about ${about(redo)} tokens again and save them again. That costs more than normal input.` })
      }

      return lines
    },
    table: ({ tokens, helperTokens }, { now }) => tokens === undefined ? [] : [
      ...TOKEN_KINDS.map(one => ({ text: one.name, side: exact(tokens[one.key]), note: `${one.note}.` })),
      { text: 'All together', side: exact(total(tokens)) },
      ...(helperTokens !== undefined ? [{ text: 'Of these, by helpers', side: exact(helperTokens) }] : []),
      { text: 'Times Claude was asked', side: exact(tokens.requests), note: 'Every step asks Claude again, and the whole chat goes along.' },
      ...(now !== undefined && now.habits.week.jobs > 0
        ? [{ text: 'All your chats, last 7 days', side: exact(now.habits.week.tokens), note: `${many(now.habits.week.jobs, 'job')} in ${many(now.habits.week.chats, 'chat')} since the cube started counting.` }]
        : []),
      { text: 'What is a token?', note: 'A small piece of text, often shorter than a word. It is how Claude’s reading and writing is counted.' },
    ],
  },
  {
    id: 'tips', title: 'Ways to save',
    // Three at most, so the report stays short.
    lines: (report, { now }) => now === undefined ? [] : tipsFor(now, report).slice(0, 3)
      .map(({ tip, found }) => ({ does: tip.does, ...found })),
  },
]

// The lines of one part, with its table when that is open.
export const linesOf = (part: Part, report: Report, more: More): Line[] => {
  const lines = part.lines(report, more)

  return lines.length > 0 && more.isTableOpen === true ? [...lines, ...(part.table?.(report, more) ?? [])] : lines
}
export const partKey = (id: string): string => `report:${id}`

export const time = (ms: number): string => {
  const seconds = Math.max(1, Math.round(ms / 1000))
  const minutes = Math.round(seconds / 60)

  return seconds < 60 ? `${seconds} sec` : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
export const stepsIn = (report: Report): number => Object.values(report.steps).reduce((sum, one) => sum + one, 0)

// "23 steps in 4 min", also under "All done!" beside the cube.
export const inShort = (report: Report): string =>
  many(stepsIn(report), 'step') + (report.state === 'working' ? ' so far' : ` in ${time(report.ms)}`)
// The head of the report. With `card`, the one shown under it: a job with
// something not done is not "Finished".
export const headline = (report: Report, card?: Card): string =>
  report.state === 'done' && card !== undefined && isWarning(card)
    ? 'Not finished yet'
    : ({ working: 'Still working', done: 'Finished', stopped: 'Stopped early', broken: 'Ended with an error' })[report.state]
export const helperLine = (report: Report): string =>
  report.byHelpers === 0 ? '' : `${many(report.byHelpers, 'step')} by helpers`

// The same report as plain text, for the Copy button and for Claude.
export function asText(report: Report, more: More, isOn: (id: string) => boolean = () => true): string {
  const top = ['Work report', ...(report.ask === '' ? [] : [`You asked: ${report.ask}`]), [`${headline(report, isOn('checks') ? more.card : undefined)}: ${inShort(report)}`, helperLine(report)].filter(Boolean).join(', ')]
  const body = PARTS.filter(part => isOn(part.id)).map(part => ({ part, lines: linesOf(part, report, more) })).filter(one => one.lines.length > 0)
    .map(({ part, lines }) => [part.title, ...lines.map(line => {
      if (line.as !== undefined) {
        return line.as === 'head' ? `${line.text}:` : line.text
      }
      const words = line.side ? `${line.text}: ${line.side}` : line.text

      const note = line.note === undefined ? '' : `${words.endsWith('.') ? '' : '.'} ${line.note}`

      return `- ${words}${note}${(line.does ?? []).map(one => ` ${one.label}: ${one.isAsk === true ? 'ask Claude to save the notes and commit' : one.command}.`).join('')}`
    })].join('\n'))

  return [top.join('\n'), ...body].join('\n\n')
}
