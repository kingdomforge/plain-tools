import { expect, mock, test } from 'claude-code/testing'
import type { Prefs } from '../types'
import { emptyPicture, roomPicture } from './office/picture'
import { officeOf, sceneOf } from './office/view'

const PLUGIN = 'cube-buddy'
const MINUTE = 60_000
const NOW = 1_000_000
const PLAIN: Prefs = { choices: {}, off: [], words: [] }
const panel = (surface = 'desktop', bodyColumns = 70) => ({ plugin: PLUGIN, component: 'Pane', requestId: 'cube-settings', surface, props: { title: 'Cube settings', isFocused: false, bodyColumns, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } }) as any

// One entry of the app's own list of agents.
const agent = (id: string, task: string, more: Record<string, unknown> = {}) => ({
  id, description: task, type: 'general-purpose', status: 'running', taskStatus: 'running', label: task, startTime: NOW, cwd: 'C:\\Users\\YourName\\Work',
  kind: 'local_agent', tokenCount: 0, tokenSamples: [], hasRow: true, ...more,
})

// Stands for the app beneath the mod.
function app(on: any, choices: Record<string, string> = {}) {
  const kept = new Map<string, unknown>([['prefs', { choices: { place: 'above', ...choices }, off: [], words: [] }]])
  const clock = mock.clock(on)
  const world = { clock, agents: [] as ReturnType<typeof agent>[], redraws: [] as number[], at: 0, results: {} as Record<string, unknown>, held: [] as (() => void)[], isHeld: false }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('session.id', () => ({ value: 'one' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 1, window: 1_000_000 }, rateLimits: [] } }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, e.value); return { value: undefined } })
  on('store.delete', (_: any, e: any) => { kept.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...kept.keys()] }))
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: world.agents }))
  // Each new writing of the rooms is one redraw of the panel.
  on('state.set', (_: any, e: any, next: any) => {
    if (e.key === 'office') world.redraws.push(world.at)

    return next(e)
  })
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) {
    yield { kind: 'text', index: 0, text: 'ok' }

    return { turnId: e.turnId, index: e.index, answer: 'ok', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', async (_: any, e: any) => {
    if (world.isHeld) await new Promise<void>(done => world.held.push(done))

    return { result: world.results[e.tool] ?? {} }
  })
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('classic.Stop', () => ({}))
  on('classic.SessionStart', () => ({}))

  return world
}
type World = ReturnType<typeof app>

const start = async ($: any, world: World) => {
  await world.clock.set(NOW)
  await $.session.start({ cwd: 'C:\\Users\\YourName\\Work', surface: 'desktop', isInteractive: true })
}
// A helper appears in the app's list and begins its run.
const spawn = async ($: any, world: World, id: string, task: string, more: Record<string, unknown> = {}) => {
  world.agents.push(agent(id, task, more))
  await $.turn.start({ text: 'go', turnId: `turn-${id}`, agentId: id })
  await world.clock.advance(300)
}
const does = async ($: any, world: World, id: string, tool: string, input: Record<string, unknown> = {}) => {
  await $.tool.call({ tool, agentId: id, ...input })
  await world.clock.advance(300)
}
const becomes = async ($: any, world: World, id: string, status: string) => {
  const one = world.agents.find(old => old.id === id)!
  Object.assign(one, { status })
  await world.clock.advance(3_000)
}
const thinks = async ($: any, id: string) => {
  const stream = $.turn.step({ turnId: `turn-${id}`, index: 0, model: 'm', messageCount: 1, agentId: id })
  let piece = await stream.next()
  while (piece.done !== true) piece = await stream.next()
}
const person = async ($: any, turnId: string, kind = 'composer') => {
  await $.prompt.submit({ text: 'next thing', origin: { kind } })
  await $.turn.start({ text: 'next thing', turnId })
}

const open = async ($: any, surface = 'desktop', bodyColumns = 70) => {
  const ui = await $.ui.mount(panel(surface, bodyColumns))
  await ui.press({ key: 'tab-Office' })

  return ui
}
const texts = async (ui: any): Promise<string> => {
  const all = [...await ui.findAll({ type: 'Text' }), ...await ui.findAll({ type: 'Button' })].map((one: any) => one.text || one.props?.label)

  return all.join('|')
}
const roomKeys = async (ui: any): Promise<string[]> =>
  (await ui.findAll({ type: 'Button' })).map((one: any) => String(one.props?.key ?? one.key)).filter((key: string) => key.startsWith('room-')).map((key: string) => key.slice(5))
const label = async (ui: any, id: string): Promise<string> => ((await ui.find({ type: 'Button', key: `room-${id}` }))?.props as any)?.label
// The pictures in the panel, the big cube's left out.
const rooms = async (ui: any): Promise<string[]> =>
  (await ui.findAll({ type: 'Svg' })).map((one: any) => String(one.props.source)).filter((source: string) => source.includes('viewBox="0 0 288 172"'))

test('the office has its own tab, and stands below the short tabs until it is switched off', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Read the note')
  const ui = await $.ui.mount(panel())
  const isThere = async () => (await texts(ui)).includes('Read the note')
  const hasLine = async () => (await ui.findAll({ type: 'Svg' })).some((one: any) => one.props.height === 1)
  for (const tab of ['Look', 'Place', 'Report', 'Visuals', 'Words', 'My own']) {
    await ui.press({ key: `tab-${tab}` })
    expect(`${tab} ${await isThere()} ${await hasLine()}`).toBe(`${tab} true true`)
  }
  for (const tab of ['Behavior', 'Tokens']) {
    await ui.press({ key: `tab-${tab}` })
    expect(`${tab} ${await isThere()} ${await hasLine()}`).toBe(`${tab} false false`)
  }
  await ui.press({ key: 'tab-Office' })
  expect(await isThere()).toBe(true)
  await ui.select({ key: 'set-office', value: 'off' })
  expect(await isThere()).toBe(true)
  await ui.press({ key: 'tab-Look' })
  expect(await isThere()).toBe(false)
  expect(await hasLine()).toBe(false)
  await ui.press({ key: 'tab-Office' })
  await ui.select({ key: 'set-office', value: 'on' })
  await ui.press({ key: 'tab-Look' })
  expect(await isThere()).toBe(true)
  await ui.unmount()
})

test('a room is titled with the task, and says the real step with the file name only', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Fix the card sizes', { type: 'worker' })
  await does($, world, 'a1', 'Edit', { file_path: 'C:\\Users\\YourName\\Ana Secret\\mod\\cards.tsx', old_string: 'a', new_string: 'b' })
  const ui = await open($)
  expect(await label(ui, 'a1')).toBe('Fix the card sizes. Working. Changing cards.tsx')
  await does($, world, 'a1', 'Read', { file_path: '/home/YourName/ana/private/plan.md' })
  expect(await label(ui, 'a1')).toBe('Fix the card sizes. Working. Reading plan.md')
  await does($, world, 'a1', 'WebFetch', { url: 'https://www.example.com/a/b?token=zzz' })
  expect(await label(ui, 'a1')).toBe('Fix the card sizes. Working. Visiting example.com')
  await ui.press({ key: 'room-a1' })
  const all = JSON.stringify(await ui.drawn())
  expect(all).not.toMatch(/Ana Secret|home\/YourName|\/ana\/|private|token=zzz/)
  await ui.unmount()
})

test('the picture fits the step, and an unknown tool gets a neutral one', async ($, on) => {
  const cases: [tool: string, file: string, scene: string][] = [
    ['Edit', 'cards.tsx', 'code'], ['Write', 'run.py', 'code'], ['Write', 'script-3.md', 'paper'], ['Edit', 'notes', 'edit'],
    ['Read', 'a.ts', 'read'], ['Grep', '', 'search'], ['Glob', '', 'search'], ['WebFetch', '', 'web'], ['WebSearch', '', 'web'],
    ['mcp__Claude_Browser__computer', '', 'web'], ['Bash', '', 'command'], ['PowerShell', '', 'command'], ['', '', 'thinking'],
    ['Agent', '', 'helpers'], ['Skill', '', 'skill'], ['AskUserQuestion', '', 'asking'],
    ['mcp__Gmail__search_threads', '', 'neutral'], ['mcp__Drive__search_files', '', 'neutral'], ['SomethingNew', '', 'neutral'],
  ]
  for (const [tool, file, scene] of cases) expect(`${tool} ${file} ${sceneOf(tool, file)}`).toBe(`${tool} ${file} ${scene}`)
  // Sixteen scenes, sixteen different pictures.
  const scenes = ['thinking', 'code', 'paper', 'read', 'search', 'web', 'command', 'helpers', 'skill', 'asking', 'neutral', 'waiting', 'asleep', 'finished', 'stopped', 'failed'] as const
  expect(new Set(scenes.map(scene => roomPicture(PLAIN, { scene, sign: 'Working', tint: 0 }))).size).toBe(16)
  // And the drawn room holds the picture of its step.
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'One job')
  const ui = await open($)
  const shows = (scene: any) => roomPicture({ choices: { place: 'above' }, off: [], words: [] }, { scene, sign: 'Working', tint: 0 })
  expect((await rooms(ui))[0]).toBe(shows('thinking'))
  for (const [tool, input, scene] of [['Edit', { file_path: 'a.ts' }, 'code'], ['Write', { file_path: 'a.md' }, 'paper'], ['Bash', { command: 'ls' }, 'command'], ['mcp__Gmail__search_threads', { query: 'bank' }, 'neutral']] as const) {
    await does($, world, 'a1', tool, input)
    expect((await rooms(ui))[0]).toBe(shows(scene))
  }
  expect(await label(ui, 'a1')).toBe('One job. Working. Using search threads')
  await ui.unmount()
})

test('from the first moment a helper is thinking, and a finished step makes way for thinking', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.agents.push(agent('a1', 'Look around'))
  const ui = await open($)
  await world.clock.advance(3_000)
  expect(await label(ui, 'a1')).toBe('Look around. Working. Thinking')
  await does($, world, 'a1', 'Read', { file_path: 'a.md' })
  await thinks($, 'a1')
  await world.clock.advance(3_000)
  expect(await label(ui, 'a1')).toBe('Look around. Working. Reading a.md')
  await world.clock.advance(9_000)
  expect(await label(ui, 'a1')).toBe('Look around. Working. Thinking')
  await ui.unmount()
})

test('the sign follows the state the app gives', async ($, on) => {
  const world = app(on)
  await start($, world)
  for (const [id, status] of [['p', 'pending'], ['r', 'running'], ['i', 'idle'], ['w', 'waiting'], ['c', 'completed'], ['f', 'failed'], ['k', 'killed']] as const) {
    world.agents.push(agent(id, `Job ${id}`, { status }))
  }
  const ui = await open($)
  await world.clock.advance(3_000)
  const signs = []
  for (const id of ['p', 'r', 'i', 'w', 'c', 'f', 'k']) signs.push((await label(ui, id)).split('. ')[1])
  expect(signs).toEqual(['Waiting', 'Working', 'Asleep', 'Waiting', 'Finished', 'Failed', 'Stopped'])
  expect(await texts(ui)).toContain('1 working, 2 waiting, 1 asleep, 1 failed, 1 stopped, 1 finished')
  // The app says it waits, and the cube saw no cause.
  expect(await label(ui, 'w')).toBe('Job w. Waiting. Waiting for something in the background')
  await ui.unmount()
})

test('a waiting helper is never asleep, an idle one only when nothing of its own goes on', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Boss')
  await spawn($, world, 'a2', 'Its own helper', { parentId: 'a1' })
  await becomes($, world, 'a1', 'waiting')
  const ui = await open($)
  // A helper of a helper has a room too.
  expect(await roomKeys(ui)).toEqual(['a1', 'a2'])
  expect(await label(ui, 'a1')).toBe('Boss. Waiting. Waiting for its own helper')
  // Idle itself, with a helper of its own that waits: that is still something going on.
  await becomes($, world, 'a2', 'waiting')
  await becomes($, world, 'a1', 'idle')
  expect(await label(ui, 'a1')).toBe('Boss. Waiting. Waiting for its own helper')
  await becomes($, world, 'a2', 'completed')
  expect(await label(ui, 'a1')).toBe('Boss. Asleep. Nothing going on')
  await becomes($, world, 'a1', 'waiting')
  expect(await label(ui, 'a1')).toBe('Boss. Waiting. Waiting for something in the background')
  // A command of its own that goes on in the background keeps an idle one up.
  await becomes($, world, 'a1', 'running')
  world.results['Bash'] = { backgroundTaskId: 'b7' }
  await does($, world, 'a1', 'Bash', { command: 'sleep 99', run_in_background: true })
  await becomes($, world, 'a1', 'waiting')
  expect(await label(ui, 'a1')).toBe('Boss. Waiting. Waiting for a command to finish')
  await becomes($, world, 'a1', 'idle')
  expect(await label(ui, 'a1')).toBe('Boss. Waiting. Waiting for a command to finish')
  await $.prompt.submit({ text: '<task-notification><task-id>b7</task-id></task-notification>', origin: { kind: 'task-notification' } } as any)
  await world.clock.advance(3_000)
  expect(await label(ui, 'a1')).toBe('Boss. Asleep. Nothing going on')
  await ui.unmount()
})

test('five minutes without a new step reads as quiet, also in the middle of a long command', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Long build')
  const ui = await open($)
  world.isHeld = true
  const running = $.tool.call({ tool: 'Bash', command: 'make', description: 'Build everything', agentId: 'a1' } as any)
  await world.clock.advance(5 * MINUTE - 3_000)
  expect(await label(ui, 'a1')).toBe('Long build. Working. Build everything')
  await world.clock.advance(6_000)
  expect(await label(ui, 'a1')).toBe('Long build. Quiet for 5 minutes. Build everything')
  expect(await texts(ui)).toContain('1 quiet')
  await ui.press({ key: 'room-a1' })
  await world.clock.advance(7 * MINUTE)
  expect(await texts(ui)).toContain('No new step for 12 minutes')
  world.isHeld = false
  world.held.splice(0).forEach(done => done())
  await running
  await world.clock.advance(1_000)
  expect(await label(ui, 'a1')).toBe('Long build. Working. Build everything')
  await ui.unmount()
})

test('no helper shows an empty office, and eight get a room each', async ($, on) => {
  const world = app(on)
  await start($, world)
  const ui = await open($)
  expect(await texts(ui)).toContain('Rooms appear when Claude gives part of a job to a helper.')
  expect((await rooms(ui))).toEqual([emptyPicture({ choices: { place: 'above' }, off: [], words: [] })])
  for (let n = 1; n <= 8; n++) {
    await spawn($, world, `a${n}`, `Job ${n}`)
    await world.clock.advance(300)
    expect((await roomKeys(ui)).length).toBe(n)
  }
  expect(await texts(ui)).not.toMatch(/shown/)
  expect(await texts(ui)).toContain('8 working')
  await ui.unmount()
})

test('with more than eight, the working ones come first and a line says how many are left out', async ($, on) => {
  const world = app(on)
  await start($, world)
  for (let n = 1; n <= 11; n++) await spawn($, world, `a${n}`, `Job ${n}`)
  for (const id of ['a1', 'a2', 'a3']) await becomes($, world, id, 'completed')
  await becomes($, world, 'a4', 'idle')
  const ui = await open($)
  expect(await roomKeys(ui)).toEqual(['a5', 'a6', 'a7', 'a8', 'a9', 'a10', 'a11', 'a4'])
  expect(await texts(ui)).toContain('7 working, 1 asleep, 3 finished')
  expect(await texts(ui)).toContain('3 more helpers aren’t shown: 3 finished.')
  await ui.unmount()
})

test('finished helpers stay until the person writes again', async ($, on) => {
  const world = app(on)
  await start($, world)
  await person($, 'm1')
  await spawn($, world, 'a1', 'Done soon')
  await spawn($, world, 'a2', 'Still going')
  await $.turn.complete({ turnId: 'turn-a1', agentId: 'a1', reason: 'answer', answer: 'ok', isAborted: false, durationMs: 1 } as any)
  await becomes($, world, 'a1', 'completed')
  const ui = await open($)
  expect(await label(ui, 'a1')).toBe('Done soon. Finished. Done with its task')
  // Claude ends its job, a task reports, a timer fires, and /cube opens the panel.
  await $.turn.complete({ turnId: 'm1', reason: 'answer', answer: 'ok', isAborted: false, durationMs: 1 } as any)
  await person($, 'm2', 'task-notification')
  // A timer's own prompt is not the person.
  await person($, 'm2b', 'scheduled-trigger')
  await $.command.run({ command: 'cube', args: '' } as any)
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual(['a1', 'a2'])
  await person($, 'm3')
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual(['a2'])
  // It stays away, though the app's list still holds it.
  await world.clock.advance(30_000)
  expect(await roomKeys(ui)).toEqual(['a2'])
  // Woken by a new message of Claude's, it has a room again.
  await becomes($, world, 'a1', 'running')
  expect((await roomKeys(ui)).sort()).toEqual(['a1', 'a2'])
  await ui.unmount()
})

test('a message into a running job also makes room', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Done')
  await becomes($, world, 'a1', 'completed')
  const ui = await open($)
  expect(await roomKeys(ui)).toEqual(['a1'])
  await $.prompt.submit({ text: 'and also this', origin: { kind: 'composer' }, turnId: 'm1' } as any)
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual([])
  await ui.unmount()
})

test('a helper the app drops keeps its room only when the cube heard how it ended', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Ends well')
  await spawn($, world, 'a2', 'Stopped by hand')
  await spawn($, world, 'a3', 'Breaks')
  await spawn($, world, 'a4', 'Vanishes')
  const ui = await open($)
  for (const [id, reason] of [['a1', 'answer'], ['a2', 'aborted'], ['a3', 'error']] as const) {
    await $.turn.complete({ turnId: `turn-${id}`, agentId: id, reason, answer: '', isAborted: reason === 'aborted', durationMs: 1 } as any)
  }
  world.agents.length = 0
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual(['a1', 'a2', 'a3'])
  expect(await label(ui, 'a1')).toMatch(/Finished/)
  expect(await label(ui, 'a2')).toMatch(/Stopped/)
  expect(await label(ui, 'a3')).toMatch(/Failed/)
  // Gone from the app's list, they still make room at the next message.
  await person($, 'm9')
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual([])
  await ui.unmount()
})

// A helper's run ends, as the helper itself tells it.
const ends = async ($: any, id: string, reason: string) => {
  await $.turn.complete({ turnId: `turn-${id}`, agentId: id, reason, answer: '', isAborted: reason === 'aborted', durationMs: 1 } as any)
}
// The app's list drops it, whatever it showed before.
const drop = (world: World, id: string) => { world.agents = world.agents.filter(one => one.id !== id) }
// Claude wakes it: back in the list under the same id, as running, and its run begins.
const wakes = async ($: any, world: World, id: string) => {
  const old = world.agents.find(one => one.id === id)
  if (old) Object.assign(old, { status: 'running' })
  else world.agents.push(agent(id, `Job ${id}`))
  await $.turn.start({ text: 'again', turnId: `turn-${id}`, agentId: id })
  await world.clock.advance(300)
}
const signsOf = async (ui: any): Promise<string> => {
  const all = []
  for (const id of await roomKeys(ui)) all.push(`${id} ${(await label(ui, id)).split('. ')[1]}`)

  return all.join(', ')
}

test('a helper that made room and is woken keeps its room when it ends again', async ($, on) => {
  const world = app(on)
  await start($, world)
  await person($, 'm0')
  const ways = [['a1', 'completed', 'answer'], ['a2', 'failed', 'error'], ['a3', 'killed', 'aborted']] as const
  const ended = 'a1 Finished, a2 Failed, a3 Stopped'
  const end = async (isDropped: boolean) => {
    for (const [id, status, reason] of ways) {
      await ends($, id, reason)
      if (isDropped) drop(world, id)
      else Object.assign(world.agents.find(one => one.id === id)!, { status })
    }
    await world.clock.advance(3_000)
  }
  for (const [id] of ways) await spawn($, world, id, `Job ${id}`)
  await end(false)
  const ui = await open($)
  expect(await signsOf(ui)).toBe(ended)
  // Woken twice after making room: once the list keeps the ending, once it drops the helper at once.
  for (const [turn, isDropped] of [['m1', false], ['m2', true]] as const) {
    await person($, turn)
    await world.clock.advance(3_000)
    expect(await signsOf(ui)).toBe('')
    // A late word from a run that is over brings no room back.
    await ends($, 'a1', 'answer')
    await world.clock.advance(3_000)
    expect(await signsOf(ui)).toBe('')
    for (const [id] of ways) await wakes($, world, id)
    expect(await signsOf(ui)).toBe('a1 Working, a2 Working, a3 Working')
    await end(isDropped)
    expect(await signsOf(ui)).toBe(ended)
    await world.clock.advance(60_000)
    expect(await signsOf(ui)).toBe(ended)
  }
  await person($, 'm3')
  await world.clock.advance(3_000)
  expect(await signsOf(ui)).toBe('')
  await ui.unmount()
})

test('as the real app does it: gone without an ending, woken, waiting for its own helper, woken many times', async ($, on) => {
  const world = app(on)
  await start($, world)
  await person($, 'm0')
  // Ended helpers: one leaves the list at the next look, one stays listed as completed for half a minute.
  await spawn($, world, 'a1', 'Job a1')
  await spawn($, world, 'a2', 'Job a2')
  const ui = await open($)
  await ends($, 'a1', 'answer')
  drop(world, 'a1')
  await ends($, 'a2', 'answer')
  await becomes($, world, 'a2', 'completed')
  expect(await signsOf(ui)).toBe('a1 Finished, a2 Finished')
  await world.clock.advance(30_000)
  drop(world, 'a2')
  await world.clock.advance(3_000)
  expect(await signsOf(ui)).toBe('a1 Finished, a2 Finished')
  // Woken: it comes back into the list under the same id, as running.
  await wakes($, world, 'a1')
  expect(await signsOf(ui)).toBe('a1 Working, a2 Finished')
  // Its own helper runs: its turn ends, the list says waiting, later running again.
  await spawn($, world, 'c1', 'Job c1', { parentId: 'a1' })
  await ends($, 'a1', 'answer')
  await becomes($, world, 'a1', 'waiting')
  expect(await label(ui, 'a1')).toBe('Job a1. Waiting. Waiting for its own helper')
  await world.clock.advance(60_000)
  expect(await label(ui, 'a1')).toBe('Job a1. Waiting. Waiting for its own helper')
  await wakes($, world, 'a1')
  // The app's next look takes "waiting" back.
  await world.clock.advance(3_000)
  expect(await signsOf(ui)).toBe('a1 Working, a2 Finished, c1 Working')
  await ends($, 'c1', 'answer')
  drop(world, 'c1')
  await ends($, 'a1', 'answer')
  drop(world, 'a1')
  await world.clock.advance(3_000)
  expect(await signsOf(ui)).toBe('a1 Finished, a2 Finished, c1 Finished')
  // The same helper is woken again and again, and each run ends its own way.
  for (const [reason, sign] of [['answer', 'Finished'], ['error', 'Failed'], ['aborted', 'Stopped'], ['answer', 'Finished']] as const) {
    await wakes($, world, 'a1')
    expect(await label(ui, 'a1')).toMatch(/^Job a1\. Working\./)
    await ends($, 'a1', reason)
    drop(world, 'a1')
    await world.clock.advance(3_000)
    expect((await label(ui, 'a1')).split('. ')[1]).toBe(sign)
    expect((await roomKeys(ui)).sort()).toEqual(['a1', 'a2', 'c1'])
  }
  await person($, 'm1')
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual([])
  await ui.unmount()
})

test('pressing a room tells more, and pressing again closes it', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Seven steps', { type: 'Explore' })
  for (let n = 1; n <= 7; n++) await does($, world, 'a1', 'Read', { file_path: `f${n}.md` })
  // Claude's own housekeeping is no step.
  await does($, world, 'a1', 'ToolSearch', { query: 'x' })
  await world.clock.advance(3 * MINUTE)
  const ui = await open($)
  expect(await texts(ui)).not.toContain('Kind of helper')
  await ui.press({ key: 'room-a1' })
  const about = await texts(ui)
  for (const fact of ['Seven steps', 'Kind of helper: Explore', 'Has worked: 3 minutes', 'Steps: 7', '7. Reading f7.md|6. Reading f6.md|5. Reading f5.md|4. Reading f4.md|3. Reading f3.md']) expect(about).toContain(fact)
  expect(about).not.toContain('f2.md')
  await ui.press({ key: 'room-a1' })
  expect(await texts(ui)).not.toContain('Kind of helper')
  await ui.unmount()
})

test('movement and speed follow the settings, and still stands still', async ($, on) => {
  const scenes = ['thinking', 'code', 'paper', 'read', 'search', 'web', 'command', 'helpers', 'skill', 'asking', 'neutral', 'waiting', 'asleep', 'finished', 'stopped', 'failed'] as const
  const pictures = (choices: Record<string, string>) => [emptyPicture({ ...PLAIN, choices }), ...scenes.map(scene => roomPicture({ ...PLAIN, choices }, { scene, sign: 'Working', tint: 1 }))]
  // Every class that moves stands on something the settings can hold.
  for (const picture of pictures({ motion: 'all' })) {
    const css = picture.match(/<style>([\s\S]*)<\/style>/)![1]!
    const moving = [...css.matchAll(/\.([a-zA-Z][\w-]*)(?:,[^{]*)?\{animation:(?!none)/g)].map(one => one[1]!).filter(name => !['m1', 'm2', 'legA', 'legB'].includes(name))
    for (const [, classes = ''] of picture.matchAll(/class="([^"]*)"/g)) {
      const names = classes.split(' ')
      if (names.some(name => moving.includes(name))) expect(`${classes}: ${names.includes('m1') || names.includes('m2')}`).toBe(`${classes}: true`)
    }
    expect(picture).not.toMatch(/<animate|style="[^"]*animation:/)
  }
  for (const picture of pictures({ motion: 'still' })) expect(picture).toContain('.m1,.m2{animation:none!important}')
  for (const picture of pictures({})) expect(picture).toContain('.m2{animation:none!important}')
  expect(pictures({ speed: 'slow' })[2]).toContain('animation:type 0.85s')
  expect(pictures({})[2]).toContain('animation:type .5s')
  // And the panel's own rooms take the choice.
  const world = app(on, { motion: 'still' })
  await start($, world)
  await spawn($, world, 'a1', 'Quiet please')
  const ui = await open($)
  expect((await rooms(ui))[0]).toContain('.m1,.m2{animation:none!important}')
  await ui.unmount()
})

test('eight busy rooms are redrawn at most ten times a second, and stay small', async ($, on) => {
  const world = app(on)
  await start($, world)
  for (let n = 1; n <= 8; n++) await spawn($, world, `a${n}`, `Job ${n}`)
  const ui = await open($)
  await world.clock.advance(1_000)
  world.redraws.length = 0
  // Forty steps in each of three seconds.
  for (let n = 0; n < 120; n++) {
    await $.tool.call({ tool: 'Read', file_path: `f${n}.md`, agentId: `a${(n % 8) + 1}` } as any)
    await world.clock.advance(25)
    world.at += 25
  }
  await world.clock.advance(1_000)
  const most = Math.max(...world.redraws.map(at => world.redraws.filter(other => other >= at && other < at + 1_000).length))
  expect(most).toBeGreaterThan(0)
  expect(most).toBeLessThan(11)
  // The last steps are not lost on the way.
  expect(await label(ui, 'a8')).toBe('Job 8. Working. Reading f119.md')
  const sizes = (await ui.findAll({ type: 'Svg' })).map((one: any) => String(one.props.source).length)
  ;(globalThis as any).console.log(`MEASURED most redraws in one second ${most}, redraws ${world.redraws.length} for 120 steps, pictures ${sizes.length}, largest ${Math.max(...sizes)}, all together ${sizes.reduce((a: number, b: number) => a + b, 0)}`)
  expect(Math.max(...sizes)).toBeLessThan(131_072)
  expect(sizes.reduce((a: number, b: number) => a + b, 0)).toBeLessThan(131_072)
  await ui.unmount()
})

test('without pictures the office is a list with the same facts', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Sort the list', { type: 'Explore' })
  await does($, world, 'a1', 'Read', { file_path: 'C:\\Users\\YourName\\x\\list.md' })
  for (const surface of ['terminal', 'vscode', 'mobile']) {
    const ui = await open($, surface)
    expect((await rooms(ui)).length).toBe(0)
    const seen = await texts(ui)
    for (const fact of ['Office', '1 working', 'Sort the list: Working', 'Reading list.md']) expect(`${surface}: ${seen}`).toContain(fact)
    await ui.press({ key: 'room-a1' })
    const about = await texts(ui)
    for (const fact of ['Kind of helper: Explore', 'Steps: 1', '1. Reading list.md']) expect(`${surface}: ${about}`).toContain(fact)
    await ui.press({ key: 'room-a1' })
    // The whole panel can be drawn there.
    expect((await ui.drawn()).type).toBe('Box')
    await ui.unmount()
  }
})

test('a narrow panel has one room in a row, a wide one two', async ($, on) => {
  const world = app(on)
  await start($, world)
  for (let n = 1; n <= 3; n++) await spawn($, world, `a${n}`, `Job ${n}`)
  const inRows = async (bodyColumns: number) => {
    const ui = await open($, 'desktop', bodyColumns)
    const counts: number[] = []
    const walk = (node: any) => {
      if (typeof node !== 'object') return
      const here = (node.children ?? []).filter((child: any) => child?.children?.[0]?.props?.key?.startsWith?.('room-')).length
      if (here > 0) counts.push(here)
      ;(node.children ?? []).forEach(walk)
    }
    walk(await ui.drawn())
    await ui.unmount()

    return counts
  }
  expect(await inRows(80)).toEqual([2, 1])
  expect(await inRows(40)).toEqual([1, 1, 1])
})

test('after /clear and after a restart the office holds what still runs, nothing older', async ($, on) => {
  const world = app(on)
  await world.clock.set(NOW)
  world.agents.push(agent('old', 'Long done', { status: 'completed', startTime: NOW - 10 * MINUTE }), agent('on', 'Still running', { startTime: NOW - 4 * MINUTE }))
  await $.classic.SessionStart({ source: 'clear' } as any)
  const ui = await open($)
  expect(await roomKeys(ui)).toEqual(['on'])
  await ui.press({ key: 'room-on' })
  expect(await texts(ui)).toContain('Has worked: 4 minutes')
  world.agents.length = 0
  await start($, world)
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual([])
  await ui.unmount()
})

test('the app’s own side jobs, such as shrinking a chat, get no room', async ($, on) => {
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Real one')
  const ui = await open($)
  await $.turn.start({ text: '', turnId: 'compact', agentId: 'compact-77' } as any)
  await thinks($, 'compact-77')
  await does($, world, 'compact-77', 'Read', { file_path: 'x.md' })
  await world.clock.advance(3_000)
  expect(await roomKeys(ui)).toEqual(['a1'])
  expect(await texts(ui)).toContain('1 working')
  await ui.unmount()
})

test('two helpers with one task name keep their own rooms, and a long name is cut only on the card', async ($, on) => {
  const long = `Check ${'every single page of the very long handbook '.repeat(6)}to the end`
  const world = app(on)
  await start($, world)
  await spawn($, world, 'a1', 'Same name')
  await spawn($, world, 'a2', 'Same name')
  await spawn($, world, 'a3', long)
  await does($, world, 'a1', 'Read', { file_path: 'one.md' })
  await does($, world, 'a2', 'Read', { file_path: 'two.md' })
  const ui = await open($)
  expect(await label(ui, 'a1')).toBe('Same name. Working. Reading one.md')
  expect(await label(ui, 'a2')).toBe('Same name. Working. Reading two.md')
  await ui.press({ key: 'room-a2' })
  expect(await texts(ui)).toContain('1. Reading two.md')
  expect(await texts(ui)).not.toContain('1. Reading one.md')
  expect((await label(ui, 'a3')).length).toBeLessThan(100)
  await ui.press({ key: 'room-a3' })
  expect(await texts(ui)).toContain(long)
  await ui.unmount()
})

test('the office reckons from the records alone', () => {
  expect(officeOf([], NOW)).toEqual({ rooms: [], counts: '', hidden: '' })
})
