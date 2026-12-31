// THE OFFICE, part 1: what the cube knows about each helper of this chat. It
// takes the app's own list of agents and each helper's own steps, keeps both in
// the memory of the chat, and sends nothing anywhere. signals.ts calls it.
import type { AgentInfo, EngineInterface } from 'claude-code'

import type { Helper, OfficeCall, Staff } from '../../types'
import { getOffice, getStaff, setOffice, setStaff } from '../memory'
import { TINTS } from './picture'
import { HOUSEKEEPING, plainTool } from '../report/facts'
import { kindOf, stepOf } from '../work'
import { desksOf, facelessOf, isEnded, LINGER, officeOf, sceneFor } from './view'

// The rooms are redrawn at most this often: five times a second.
export const GAP = 200
// How many names without a room are remembered.
const STRAYS = 20

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

const fresh = (id: string, tint: number, at: number): Helper => ({
  id, task: '', kind: '', status: '', parent: '', isListed: false, tint, workedMs: 0, since: at, heard: '',
  newsAt: at, askedAt: 0, doneAt: 0, open: [], now: null, steps: 0, last: [], behind: [], coming: null, endedAt: 0,
})

// A turn is over: its time is added up, and no step runs any more.
const rested = (one: Helper, at: number): Helper =>
  ({ ...one, workedMs: one.workedMs + (one.since > 0 ? Math.max(0, at - one.since) : 0), since: 0, open: [], coming: null })

// One entry of the app's list, laid over what the cube knows. `isBack`: it made
// room once and was woken again, so its start says nothing about its work.
function told(was: Helper, app: AgentInfo, at: number, isBack: boolean): Helper {
  const isGoing = app.status === 'running'
  const woke = isGoing && was.status !== 'running' && was.status !== '' && was.status !== 'pending'
  const one: Helper = {
    ...was, isListed: true, task: app.description.slice(0, 500), kind: app.type, status: app.status, parent: app.parentId ?? '',
    newsAt: woke ? at : was.newsAt,
    endedAt: isEnded(app.status) ? was.endedAt || at : 0,
    isRoomless: woke ? false : was.isRoomless === true,
    // A helper the cube hears of late has worked since it started.
    since: !was.isListed && isGoing && !isBack && app.startTime > 0 ? Math.min(app.startTime, at) : was.since,
  }

  if (isGoing) {
    return one.since > 0 ? one : { ...one, since: at }
  }

  // A helper that waits may still be in the middle of a step.
  return app.status === 'idle' || isEnded(app.status) ? rested(one, at) : one
}

// How a turn that the cube heard ending reads as a state of the app.
const STATE_OF: Record<string, string> = { answer: 'completed', aborted: 'killed', refusal: 'failed', error: 'failed' }

// The next color for one who comes: one that nobody at work wears, while there
// is one. The number only grows, so it also says who came first.
function nextTint(made: number, helpers: readonly Helper[]): number {
  const worn = new Set(helpers.filter(one => !isEnded(one.status)).map(one => one.tint % TINTS.length))
  const free = TINTS.map((_, step) => made + step).find(tint => !worn.has(tint % TINTS.length))

  return free ?? made
}

export function merge(was: Staff, list: readonly AgentInfo[], at: number): Staff {
  let made = was.made
  const known = new Map(was.helpers.map(one => [one.id, one]))
  const helpers: Helper[] = []

  for (const app of list) {
    const old = known.get(app.id)
    known.delete(app.id)
    // One that ended before the person last wrote gets no room. One that was
    // woken since has its record again, and keeps it.
    if (isEnded(app.status) && old === undefined && (was.gone.includes(app.id) || app.startTime < was.mark)) {
      continue
    }
    let base = old
    if (base === undefined) {
      base = { ...fresh(app.id, nextTint(made, [...helpers, ...known.values()]), at), since: 0 }
      made = base.tint + 1
    }
    helpers.push(told(base, app, at, was.gone.includes(app.id)))
  }
  // Left the app's list: an ended one keeps its room. Without any word of how it
  // ended, it goes, because a guess could be wrong.
  for (const one of known.values()) {
    if (!one.isListed) {
      helpers.push(one)
    } else if (isEnded(one.status)) {
      helpers.push(one)
    } else if (STATE_OF[one.heard] !== undefined) {
      helpers.push({ ...rested(one, at), status: STATE_OF[one.heard]!, endedAt: at })
    }
  }
  const strays = helpers.filter(one => !one.isListed).slice(0, -STRAYS)

  return { ...was, made, helpers: helpers.filter(one => !strays.includes(one)) }
}

let shownAt = Number.NEGATIVE_INFINITY
let isQueued = false

// Writes the rooms and workstations anew when they have changed, never faster than the gap.
async function publish($: EngineInterface): Promise<void> {
  const at = await $.clock.now()

  if (at - shownAt < GAP && at >= shownAt) {
    if (!isQueued) {
      isQueued = true
      void $.clock.after(GAP - (at - shownAt), async () => {
        isQueued = false
        await publish($).catch(() => undefined)
      })
    }

    return
  }
  shownAt = at
  const { helpers } = await getStaff($)
  const was = await getOffice($)
  const next = { ...officeOf(helpers, at), desks: desksOf(was.desks ?? [], helpers, at), faceless: facelessOf(helpers, at) }

  if (JSON.stringify(next) !== JSON.stringify(was)) {
    await setOffice($, () => next)
  }
}

async function ask($: EngineInterface): Promise<void> {
  const list = await $.agent.list()
  const at = await $.clock.now()
  await setStaff($, was => merge(was, list, at))
}

// The office is an extra: whatever goes wrong here, Claude's work goes on.
async function safely(work: () => Promise<void>): Promise<void> {
  await work().catch(() => undefined)
}

export async function lookAtOffice($: EngineInterface): Promise<void> {
  await safely(async () => {
  await ask($)
  await publish($)
})
}

// A chat starts, or starts over with /clear, /resume or /branch.
export async function openOffice($: EngineInterface): Promise<void> {
  await safely(async () => {
  const at = await $.clock.now()
  await setStaff($, was => ({ ...was, mark: at }))
  await ask($)
  await publish($)
})
}

// The person wrote again: the helpers that are done make room.
export async function makeRoom($: EngineInterface): Promise<void> {
  await safely(async () => {
  await ask($)
  const at = await $.clock.now()
  await setStaff($, was => ({
    ...was, mark: at,
    // One that ended a moment ago loses its room, and keeps its workstation a little.
    helpers: was.helpers.flatMap(one => (!isEnded(one.status) ? [one] : at - one.endedAt < LINGER ? [{ ...one, isRoomless: true }] : [])),
    gone: [...was.gone, ...was.helpers.filter(one => isEnded(one.status)).map(one => one.id)].slice(-200),
  }))
  await publish($)
})
}

// Something came from inside one agent. It gets a room once the app's list names
// it: the app's own side jobs, such as shrinking a chat, never do. `isAtWork`:
// it shows that the agent runs now.
async function heard($: EngineInterface, id: string, edit: (was: Helper, at: number) => Helper, isAtWork = false): Promise<void> {
  const at = await $.clock.now()
  await setStaff($, was => {
    const old = was.helpers.find(one => one.id === id)
    // A late word from one that made room brings nothing back.
    if (old === undefined && !isAtWork && was.gone.includes(id)) {
      return was
    }
    const base = old ?? fresh(id, nextTint(was.made, was.helpers), at)
    // Woken: how its last run ended no longer holds.
    const one = edit(isAtWork && isEnded(base.status) ? { ...base, status: 'running', endedAt: 0, isRoomless: false } : base, at)

    return { ...was, made: old === undefined ? base.tint + 1 : was.made, helpers: old === undefined ? [...was.helpers, one] : was.helpers.map(other => (other.id === id ? one : other)) }
  })

  if (!(await getStaff($)).helpers.find(one => one.id === id)?.isListed) {
    await ask($)
  }
  await publish($)
}

export async function helperBegins($: EngineInterface, id: string): Promise<void> {
  await safely(() =>
  heard($, id, (one, at) => ({ ...one, since: one.since > 0 ? one.since : at, newsAt: at, askedAt: at, heard: '', coming: null }), true))
}

export async function helperThinks($: EngineInterface, id: string): Promise<void> {
  await safely(() =>
  heard($, id, (one, at) => ({ ...one, newsAt: at, askedAt: at, heard: '', coming: null }), true))
}

// A step in plain words, with the file's name and never its folders.
function callOf(tool: string, args: Record<string, unknown>, call: string): OfficeCall {
  const scene = sceneFor(tool, args)
  const isNeutral = scene === 'neutral'
  const step = isNeutral && tool.startsWith('mcp__') ? `Using ${plainTool(tool)}`.slice(0, 42) : isNeutral ? 'Using a tool' : stepOf(tool, args)

  return { call, tool, step, scene }
}

export const isStep = (tool: string): boolean => !HOUSEKEEPING.test(tool) && tool !== 'SubagentHandback'

async function helperStarts($: EngineInterface, id: string, tool: string, args: Record<string, unknown>, call: string): Promise<void> {
  await safely(async () => {
  if (!isStep(tool)) {
    return
  }
  const one = callOf(tool, args, call)
  await heard($, id, (was, at) => ({ ...was, newsAt: at, open: [...was.open, one], now: one, steps: was.steps + 1, last: [...was.last, one.step].slice(-5), coming: was.coming?.call === call ? null : was.coming }), true)
})
}

async function helperEnds($: EngineInterface, id: string, tool: string, call: string, result: unknown): Promise<void> {
  await safely(async () => {
  if (!isStep(tool)) {
    return
  }
  const got = (result ?? {}) as Record<string, unknown>
  // A command or a watcher that goes on after its step.
  const behind = textOf(got['backgroundTaskId']) || (tool === 'Monitor' || tool === 'Workflow' ? textOf(got['taskId']) : '')
  await heard($, id, (was, at) => ({
    ...was, newsAt: at, doneAt: at, open: was.open.filter(one => one.call !== call),
    behind: behind === '' ? was.behind : [...was.behind, behind].slice(-20),
  }))
})
}

// Claude has begun to write a call of a helper's: its workstation changes at
// once, with the plain name of the kind of step until the step is known. A fault
// here is caught where the stream is passed on (`passing` in signals.ts).
export async function helperWrites($: EngineInterface, id: string, tool: string, call: string): Promise<void> {
  if (!isStep(tool)) {
    return
  }
  const scene = sceneFor(tool, {})
  const step = scene === 'neutral' ? 'Using a tool' : kindOf(tool).name
  await heard($, id, (was, at) => ({ ...was, newsAt: at, heard: '', coming: { call, tool, step, scene } }), true)
}

// One step of a helper's: shown while it runs, whatever comes of it.
let calls = 0
export async function watchStep<T>($: EngineInterface, id: string, tool: string, args: Record<string, unknown>, run: () => Promise<T>): Promise<T> {
  const call = textOf(args['tool_use_id']) || `call-${calls++}`
  let result: unknown
  await helperStarts($, id, tool, args, call)

  try {
    const ran = await run()
    result = (ran as { result?: unknown }).result

    return ran
  } finally {
    await helperEnds($, id, tool, call, result)
  }
}

export async function helperRests($: EngineInterface, id: string, reason: string): Promise<void> {
  await safely(() =>
  heard($, id, (one, at) => ({ ...rested(one, at), heard: reason, newsAt: at, doneAt: at })))
  // How it ended is asked for at once, so its workstation shows it in time.
  await lookAtOffice($)
}

// Background work that is over, so a helper that waited for it may sleep.
export async function workOver($: EngineInterface, isOver: (id: string) => boolean): Promise<void> {
  await safely(async () => {
  if (!(await getStaff($)).helpers.some(one => one.behind.some(isOver))) {
    return
  }
  await setStaff($, was => ({ ...was, helpers: was.helpers.map(one => ({ ...one, behind: one.behind.filter(id => !isOver(id)) })) }))
  await publish($)
})
}
