// THE OFFICE, part 2: what each room shows. Only reckons: it reads nothing and
// draws nothing. The kinds of work are the cube's own, from work.ts.
import type { Desk, Helper, Office, Room, Scene, Sign } from '../../types'
import { commandScene } from '../command'
import { kindOf } from '../work'

export const ROOMS = 8
export const QUIET_AFTER = 5 * 60_000
// A finished step stays on the sign this long before the room says "Thinking".
export const HOLD = 8_000
// A helper that has ended keeps its workstation this long.
export const LINGER = 10_000
// The signs, working ones first. This is the order when not all rooms fit.
const SIGNS: readonly (readonly [Sign, string])[] = [
  ['Working', 'working'], ['Quiet for 5 minutes', 'quiet'], ['Waiting', 'waiting'], ['Asleep', 'asleep'],
  ['Failed', 'failed'], ['Stopped', 'stopped'], ['Finished', 'finished'],
]
const rank = (sign: Sign): number => SIGNS.findIndex(([one]) => one === sign)

export const ENDED: Record<string, Sign> = { completed: 'Finished', failed: 'Failed', killed: 'Stopped' }
export const isEnded = (status: string): boolean => ENDED[status] !== undefined

const CODE = /\.(c|cc|cpp|cs|css|go|h|hpp|html?|ipynb|java|jsx?|json|kt|lua|mjs|cjs|php|ps1|bat|py|rb|rs|scss|sh|sql|svelte|swift|toml|tsx?|vue|xml|ya?ml)$/i
// A connected app with "search" in its name is not the web.
const WEB = /web|browser|chrome|scrape|crawl/i

export function sceneOf(tool: string, file: string): Scene {
  if (tool === '') {
    return 'thinking'
  }
  const { id } = kindOf(tool)

  if (id === 'reading') {
    return tool === 'Read' ? 'read' : 'search'
  }
  if (id === 'writing') {
    // Code is code, new or old. Other texts: a new one, or one being changed.
    return tool === 'NotebookEdit' || CODE.test(file) ? 'code' : tool === 'Write' ? 'paper' : 'edit'
  }
  if (id === 'web') {
    return WEB.test(tool) ? 'web' : 'neutral'
  }

  return id === 'tool' ? 'neutral' : id
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

// The workstation for a step, from the tool and what it was given. A command is
// looked at here and then let go: only the name of the picture is kept.
export function sceneFor(tool: string, args: Record<string, unknown>): Scene {
  if (tool === 'Bash' || tool === 'PowerShell') {
    // Whatever goes wrong in reading it, Claude's step goes on: a plain command.
    try {
      return commandScene(textOf(args['command']), tool === 'PowerShell')
    } catch {
      return 'command'
    }
  }

  return sceneOf(tool, (textOf(args['file_path']) || textOf(args['notebook_path'])).split(/[\\/]/).pop() ?? '')
}

// Is anything of this helper's still going on: a step, a command in the
// background, or a helper it started that is not done?
function isBusy(one: Helper, all: readonly Helper[], seen: Set<string> = new Set()): boolean {
  seen.add(one.id)

  return one.open.length > 0 || one.behind.length > 0 || all.some(child => child.parent === one.id && !seen.has(child.id) &&
    (child.status === 'running' || child.status === 'pending' || child.status === 'waiting' || (!isEnded(child.status) && isBusy(child, all, seen))))
}

// THE SIGN. The state is the app's. A waiting one always holds something, such
// as background work or a plan to approve. Asleep only when the app says idle and
// nothing of the helper's goes on.
export function signOf(one: Helper, all: readonly Helper[], at: number): Sign {
  const ended = ENDED[one.status]

  if (ended !== undefined) {
    return ended
  }
  if (one.status === 'pending' || one.status === 'waiting') {
    return 'Waiting'
  }
  if (one.status === 'idle') {
    return isBusy(one, all) ? 'Waiting' : 'Asleep'
  }

  return at - one.newsAt >= QUIET_AFTER ? 'Quiet for 5 minutes' : 'Working'
}

// The step the helper is on: a running one, one being written, the last one, or
// thinking.
function stepNow(one: Helper, at: number): { step: string; scene: Scene } {
  const running = one.open.at(-1) ?? one.coming ?? undefined

  if (running !== undefined) {
    return running
  }
  const isThinking = one.now === null || (one.askedAt > one.doneAt && at - one.doneAt >= HOLD)

  return isThinking ? { step: 'Thinking', scene: 'thinking' } : one.now!
}

function waitingLine(one: Helper, all: readonly Helper[]): string {
  if (one.status === 'pending') {
    return 'Not started yet'
  }
  if (all.some(child => child.parent === one.id && !isEnded(child.status))) {
    return 'Waiting for its own helper'
  }

  return one.open.at(-1)?.step ?? (one.behind.length > 0 ? 'Waiting for a command to finish' : 'Waiting for something in the background')
}

const LINES: Partial<Record<Sign, string>> = {
  Asleep: 'Nothing going on', Finished: 'Done with its task', Stopped: 'Stopped before the end', Failed: 'Ended with an error',
}

export function timeText(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  const some = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`

  return minutes < 1 ? 'less than a minute' : hours < 1 ? some(minutes, 'minute') : `${some(hours, 'hour')} ${some(minutes % 60, 'minute')}`
}

function roomOf(one: Helper, all: readonly Helper[], at: number): Room {
  const sign = signOf(one, all, at)
  const step = stepNow(one, at)
  const isAtWork = sign === 'Working' || sign === 'Quiet for 5 minutes'
  const scene: Scene = isAtWork ? step.scene : sign === 'Waiting' ? 'waiting' : sign === 'Asleep' ? 'asleep'
    : sign === 'Finished' ? 'finished' : sign === 'Stopped' ? 'stopped' : 'failed'

  return {
    id: one.id, task: one.task || 'A helper', kind: one.kind, sign, scene, tint: one.tint,
    line: isAtWork ? step.step : sign === 'Waiting' ? waitingLine(one, all) : LINES[sign] ?? '',
    worked: timeText(one.workedMs + (one.since > 0 ? Math.max(0, at - one.since) : 0)),
    quiet: sign === 'Quiet for 5 minutes' ? `No new step for ${timeText(at - one.newsAt)}` : '',
    steps: one.steps, last: one.last,
  }
}

// "3 working, 1 asleep": the signs of the rooms, counted.
const countsOf = (rooms: readonly Room[]): string =>
  SIGNS.flatMap(([sign, word]) => {
    const count = rooms.filter(one => one.sign === sign).length

    return count === 0 ? [] : [`${count} ${word}`]
  }).join(', ')

export function officeOf(helpers: readonly Helper[], at: number): Office {
  const listed = helpers.filter(one => one.isListed)
  const rooms = listed.filter(one => one.isRoomless !== true).sort((a, b) => a.tint - b.tint).map(one => roomOf(one, listed, at))
  // With too many, the ones at work come first; each group keeps its order.
  const inOrder = rooms.length > ROOMS ? [...rooms].sort((a, b) => rank(a.sign) - rank(b.sign)) : rooms
  const hidden = inOrder.slice(ROOMS)

  return {
    rooms: inOrder.slice(0, ROOMS), counts: countsOf(rooms),
    hidden: hidden.length === 0 ? '' : `${hidden.length} more ${hidden.length === 1 ? 'helper isn’t' : 'helpers aren’t'} shown: ${countsOf(hidden)}.`,
  }
}

// THE WORKSTATIONS. Who works, is quiet or waits has one; who has ended keeps it
// for a moment; who sleeps has none. Those that stand keep their order, and one
// that comes (also comes back) stands at the end.
export function desksOf(was: readonly Desk[], helpers: readonly Helper[], at: number): Desk[] {
  const listed = helpers.filter(one => one.isListed)
  const here = new Map(listed.flatMap(one => {
    const sign = signOf(one, listed, at)
    const stays = ENDED[one.status] !== undefined ? at - one.endedAt < LINGER : sign !== 'Asleep'
    const room = stays ? roomOf(one, listed, at) : undefined

    return room === undefined ? [] : [[one.id, { id: one.id, name: room.task, line: room.line, scene: room.scene, sign, tint: one.tint }] as const]
  }))
  const kept = was.flatMap(one => here.get(one.id) ?? [])
  const came = [...here.values()].filter(one => !was.some(old => old.id === one.id)).sort((a, b) => a.tint - b.tint)

  return [...kept, ...came]
}

// Everyone with no need for a tiny face: all but the sleeping ones.
export const facelessOf = (helpers: readonly Helper[], at: number): { id: string; name: string }[] => {
  const listed = helpers.filter(one => one.isListed)

  return listed.filter(one => signOf(one, listed, at) !== 'Asleep').map(one => ({ id: one.id, name: one.task }))
}
