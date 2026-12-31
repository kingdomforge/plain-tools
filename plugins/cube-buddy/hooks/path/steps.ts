// CLAUDE'S STEP LIST. This file only follows the list that the app shows while
// Claude works, by the app's own rules. It draws nothing.
import type { EngineInterface } from 'claude-code'

import type { Path, PathStep } from '../../types'
import { getPath, setPath } from '../memory'

const LIST = /^mcp__ccd_turn__(update_plan|wrap_up)$/
// A step list can't be longer than this in the app; more would only cost room.
const MOST = 40

// Is this only Claude keeping its list? Then it is not a step of the work.
export const isListTool = (tool: string): boolean => LIST.test(tool)

type State = PathStep['state']
const STATES: Record<string, State> = { pending: 'todo', in_progress: 'now', completed: 'done' }

function stepsFrom(items: readonly unknown[]): PathStep[] {
  return items.slice(0, MOST).flatMap(item => {
    const { content, status } = (item ?? {}) as { content?: unknown; status?: unknown }
    const name = typeof content === 'string' ? content.replace(/\s+/g, ' ').trim() : ''

    return name === '' ? [] : [{ name: name.slice(0, 200), state: STATES[String(status)] ?? 'todo' }]
  })
}

// What one change makes of the list: tick off, start, or go on to the next step.
export function changed(steps: readonly PathStep[], args: Record<string, unknown>): PathStep[] {
  if (Array.isArray(args['items'])) {
    return stepsFrom(args['items'])
  }
  const states = steps.map(one => one.state)
  const isStep = (at: unknown): at is number => typeof at === 'number' && Number.isInteger(at) && at >= 1 && at <= states.length

  for (const at of Array.isArray(args['done']) ? args['done'] : []) {
    if (isStep(at)) {
      states[at - 1] = 'done'
    }
  }
  if (isStep(args['start'])) {
    states[args['start'] - 1] = 'now'
  }
  if (args['advance'] === true || args['advance'] === 'true') {
    const open = states.indexOf('now')

    if (open >= 0) {
      states[open] = 'done'
    }
    const later = states.indexOf('todo', open + 1)
    const next = later >= 0 ? later : states.indexOf('todo')

    if (next >= 0) {
      states[next] = 'now'
    }
  }

  return steps.map((one, at) => ({ ...one, state: states[at] ?? one.state }))
}

// Where the cube stands: at the open step, else at the first one still to do.
// After the last step it stands at its house.
export function placeIn(steps: readonly PathStep[]): number {
  const open = steps.findIndex(one => one.state === 'now')
  const first = open >= 0 ? open : steps.findIndex(one => one.state === 'todo')

  return first >= 0 ? first : steps.length
}

export const isFinished = (path: Path): boolean => path.steps.length > 0 && placeIn(path.steps) === path.steps.length

async function walkTo($: EngineInterface, edit: (steps: readonly PathStep[]) => PathStep[]): Promise<void> {
  const at = await $.clock.now()
  await setPath($, was => {
    const steps = edit(was.steps)
    const isNew = !was.isOn || steps.length !== was.steps.length || steps.some((one, i) => one.name !== was.steps[i]?.name)
    const place = placeIn(steps)
    const before = isNew ? place - 1 : placeIn(was.steps)
    // The same place again: the cube stays where it is and walks no second time.
    const stays = !isNew && before === place

    return { steps, isOn: steps.length > 0, from: stays ? was.from : before, movedAt: stays ? was.movedAt : at }
  })
}

// Claude changed its list, or wrapped up, which ticks off everything.
export async function followList($: EngineInterface, tool: string, args: Record<string, unknown>, ran: unknown): Promise<void> {
  const { deny, isError } = (ran ?? {}) as { deny?: unknown; isError?: unknown }

  if (deny !== undefined || isError === true) {
    return
  }
  const isEnd = tool.endsWith('wrap_up')

  if (isEnd && !(await getPath($)).isOn) {
    return
  }
  await walkTo($, steps => (isEnd ? steps.map(one => ({ ...one, state: 'done' })) : changed(steps, args)))
}

// Claude is done. With only the last step still open, the app ticks that off too.
export async function endList($: EngineInterface, reason: string): Promise<void> {
  const { steps, isOn } = await getPath($)
  const isLastOnly = steps.length > 0 && steps.every((one, at) => one.state === (at === steps.length - 1 ? 'now' : 'done'))

  if (isOn && isLastOnly && reason === 'answer') {
    await walkTo($, was => was.map(one => ({ ...one, state: 'done' })))
  }
}

// A new message, or a finished list: the cube leaves the path. The steps stay
// known, so the cube comes back when Claude goes on with the same list.
export async function leavePath($: EngineInterface, isNewMessage: boolean): Promise<void> {
  const path = await getPath($)

  if (path.isOn && (isNewMessage || isFinished(path))) {
    await setPath($, was => ({ ...was, isOn: false }))
  }
}
