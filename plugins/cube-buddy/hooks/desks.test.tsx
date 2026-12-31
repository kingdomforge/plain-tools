import { expect, mock, test } from 'claude-code/testing'
import { commandScene } from './command'
import { makeKit } from './cube'
import { aboveGrid, besideGrid } from './places/desks'
import { sceneFor } from './office/view'
import { filesByName, lookAgain, ownFor } from './mine'
import { filesShown, namesSeen, ownTab, passing, pick } from './signals'
import { styleOf } from './scene'
import { DESKS, visualOf } from './visuals/index'

const PLUGIN = 'cube-buddy'
const NOW = 1_000_000
const ORANGE = '#f97316'
const BACK = { plugin: PLUGIN, component: 'Backdrop', requestId: 'back', surface: 'desktop', props: { scene: 'cube-buddy', plugin: PLUGIN, glass: false } } as const
const band = (bodyColumns = 90, surface = 'desktop') => ({ plugin: PLUGIN, component: 'AbovePrompt', requestId: 'band', surface, props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 30, bodyColumns, scroll: { offset: 0, bodyRows: 30 }, view: {} } }) as any
const PANEL = { plugin: PLUGIN, component: 'Pane', requestId: 'cube-settings', surface: 'desktop', props: { title: 'Cube settings', isFocused: false, bodyColumns: 70, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
const LIST = 'mcp__ccd_turn__update_plan'

const agent = (id: string, task: string, more: Record<string, unknown> = {}) => ({
  id, description: task, type: 'general-purpose', status: 'running', taskStatus: 'running', label: task, startTime: NOW, cwd: 'C:\\Users\\YourName\\Work',
  kind: 'local_agent', tokenCount: 0, tokenSamples: [], hasRow: true, ...more,
})

// Stands for the app beneath the mod.
function app(on: any, choices: Record<string, string> = {}, files: Record<string, string> = {}) {
  const kept = new Map<string, unknown>([['prefs', { choices, off: [], words: [] }]])
  const clock = mock.clock(on)
  const world = {
    clock, kept, agents: [] as ReturnType<typeof agent>[], results: {} as Record<string, unknown>,
    held: [] as (() => void)[], isHeld: false, isBroken: false, broke: 0,
    // The stream breaks off with an error after its last piece.
    isCut: false,
    // What Claude streams; `during` runs right after the first piece has been looked at.
    pieces: [] as Record<string, unknown>[], during: undefined as undefined | (() => Promise<void>),
  }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('session.id', () => ({ value: 'one' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 1, window: 1_000_000 }, rateLimits: [] } }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, e.value); return { value: undefined } })
  on('store.delete', (_: any, e: any) => { kept.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...kept.keys()] }))
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: Object.keys(files).length > 0 }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 100 })) }))
  on('fs.read', (_: any, e: any) => ({ value: files[String(e.path).split(/[\\/]/).pop()!] ?? '' }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: world.agents }))
  // Refuses one write, the first after `isBroken` is set.
  on('state.set', (_: any, e: any, next: any) => {
    if (!world.isBroken) return next(e)
    world.isBroken = false
    world.broke++

    return { deny: 'broken on purpose' }
  })
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) {
    for (const [at, piece] of world.pieces.entries()) {
      yield piece
      if (at === 0) await world.during?.()
    }
    if (world.isCut) throw new Error('the stream broke')

    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', async (_: any, e: any) => {
    // Only the next call is held: others may come while it waits.
    if (world.isHeld) {
      world.isHeld = false
      await new Promise<void>(done => world.held.push(done))
    }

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
const later = (world: World, ms = 300) => world.clock.advance(ms)
const say = async ($: any, turnId = 't1') => {
  await $.prompt.submit({ text: 'go', origin: { kind: 'composer' } })
  await $.turn.start({ text: 'go', turnId })
}
const spawn = async ($: any, world: World, id: string, task: string) => {
  world.agents.push(agent(id, task))
  await $.turn.start({ text: 'go', turnId: `turn-${id}`, agentId: id })
  await later(world)
}
const does = async ($: any, world: World, id: string, tool: string, input: Record<string, unknown> = {}) => {
  await $.tool.call({ tool, agentId: id, ...input })
  await later(world)
}
const status = async ($: any, world: World, id: string, to: string) => {
  Object.assign(world.agents.find(one => one.id === id)!, { status: to })
  await world.clock.advance(3_000)
}
const ends = async ($: any, world: World, id: string, to = 'completed', reason = 'answer') => {
  Object.assign(world.agents.find(one => one.id === id)!, { status: to })
  await $.turn.complete({ turnId: `turn-${id}`, reason, agentId: id, answer: 'ok', durationMs: 1 })
  await later(world)
}
// Starts a step and holds it: what comes back ends it.
const holds = async ($: any, world: World, input: Record<string, unknown>) => {
  world.isHeld = true
  const call = $.tool.call(input)
  for (let n = 0; n < 50 && world.held.length === 0; n++) await world.clock.advance(1)
  await later(world)

  return async () => {
    world.isHeld = false
    world.held.splice(0).forEach(done => done())
    await call
    await later(world)
  }
}
// Runs `look` while a step of the main chat is under way.
const during = async ($: any, world: World, input: Record<string, unknown>, look: () => Promise<void>) => {
  const end = await holds($, world, input)
  await look()
  await end()
}

const tree = async ($: any, what: any): Promise<any> => {
  const ui = await $.ui.mount(what)
  const drawn = await ui.drawn()
  await ui.unmount()

  return drawn
}
const kids = (node: any): any[] => {
  const list = node?.children ?? node?.props?.children ?? []

  return (Array.isArray(list) ? list.flat(5) : [list]).filter((one: any) => one !== null && one !== false && one !== undefined)
}
const all = (node: any): any[] => (node === null || typeof node !== 'object' ? [] : [node, ...kids(node).flatMap(all)])
const keyOf = (node: any): string => String(node?.key ?? node?.props?.key ?? '')
const svgs = (node: any): any[] => all(node).filter(one => one.type === 'Svg')
const textOfNode = (node: any): string => (typeof node === 'string' ? node : kids(node).map(textOfNode).join(''))
// The workstations above the message box: their ids, in the order they stand.
const above = (drawn: any): string[] => all(drawn).map(keyOf).filter(key => key.startsWith('desk-')).map(key => key.slice(5))
// Beside the chat they are drawings with that key.
const beside = (drawn: any): any[] => svgs(drawn).filter(one => String(one.props.alt).match(/\. (Working|Waiting|Finished|Stopped|Failed|Quiet for 5 minutes)\. /))
// The big cube’s drawing: the moving one that is not the soft lights.
const bigCube = (drawn: any): any => svgs(drawn).find(one => one.props.isInteractive === true && one.props.alt !== 'Soft lights') ?? svgs(drawn)[0]
// Beside the chat the words under a desk are a drawing of their own, read here too.
const seen = async ($: any, what: any): Promise<{ alt: string; source: string }> => {
  const drawn = await tree($, what)
  const big = bigCube(drawn)
  const under = svgs(drawn).find(one => one !== big && one.props.isInteractive === true && one.props.alt !== 'Soft lights')

  return { alt: String(big?.props?.alt ?? ''), source: `${big?.props?.source ?? ''}${under?.props?.source ?? ''}` }
}
const wordOf = (source: string): string => (/class="word"[^>]*>([^<]*)</.exec(source)?.[1] ?? '').replace('…', '')
const stepOfSource = (source: string): string => /class="step"[^>]*text-anchor="middle">([^<]*)</.exec(source)?.[1] ?? ''
const art = (scene: string, look = 'glow', hex = ORANGE): string => visualOf(`${scene}-desk`).draw(makeKit(look as 'glow', hex), 0)
const isDesk = (source: string): boolean => source.includes('translate(2.5 0) scale(1.2326)')

// Every kind of real step, its scene, and what the line under the word says.
const STEPS: [input: Record<string, unknown>, scene: string][] = [
  [{ tool: 'Read', file_path: 'C:\\Users\\YourName\\W\\notes.md' }, 'read'],
  [{ tool: 'Grep', pattern: 'x' }, 'search'],
  [{ tool: 'Write', file_path: 'C:\\Users\\YourName\\W\\notes.md', content: 'x' }, 'paper'],
  [{ tool: 'Edit', file_path: 'C:\\Users\\YourName\\W\\notes.md' }, 'edit'],
  [{ tool: 'Write', file_path: 'C:\\Users\\YourName\\W\\app.ts', content: 'x' }, 'code'],
  [{ tool: 'Edit', file_path: 'C:\\Users\\YourName\\W\\app.ts' }, 'code'],
  [{ tool: 'WebSearch', query: 'cats' }, 'web'],
  [{ tool: 'Bash', command: 'ls -la', description: 'List the files' }, 'command'],
  [{ tool: 'Bash', command: 'npm test', description: 'Run the tests' }, 'test'],
  [{ tool: 'PowerShell', command: 'ffmpeg -y -i a.png b.mp4', description: 'Make the video' }, 'film'],
  [{ tool: 'Bash', command: 'git add -A && git commit -m "x"', description: 'Save the work' }, 'save'],
  [{ tool: 'Agent', description: 'Look for bugs', prompt: 'x' }, 'helpers'],
  [{ tool: 'Skill', skill: 'a:magic' }, 'skill'],
  [{ tool: 'AskUserQuestion', questions: [] }, 'asking'],
  [{ tool: 'mcp__Gmail__search_threads', query: 'x' }, 'neutral'],
]

test('with no choice saved the big cube shows each real step at its own desk, with a word made for it', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  const check = async (name: string, scene: string) => {
    const now = await seen($, BACK)
    const words = scene === 'asking' ? ['Your turn!'] : visualOf(`${scene}-desk`).words
    expect(`${name}: ${now.source.includes(art(scene))}`).toBe(`${name}: true`)
    expect(`${name}: ${words.includes(wordOf(now.source))} ${wordOf(now.source)}`).toBe(`${name}: true ${wordOf(now.source)}`)
  }
  await check('thinking', 'thinking')
  for (const [input, scene] of STEPS) {
    await during($, world, input, () => check(`${input['tool']} ${input['file_path'] ?? input['command'] ?? ''}`, scene))
  }
  // The command itself is never drawn.
  expect((await seen($, BACK)).source).not.toMatch(/git add|ffmpeg|npm test/)
})

test('both, fun and my favorite are as before, and the saved choice stays', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  for (const meaning of ['both', 'fun', 'one']) {
    world.kept.set('prefs', { choices: { meaning, favorite: 'magic', place: 'beside' }, off: [], words: [] })
    await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
    await say($, `t-${meaning}`)
    for (const [input] of STEPS) {
      await during($, world, input, async () => {
        const now = await seen($, BACK)
        expect(isDesk(now.source)).toBe(false)
      })
    }
    // A call that has only begun changes nothing here.
    const before = (await seen($, BACK)).source
    world.pieces = [{ kind: 'tool', index: 0, id: 'c1', name: 'Write' }, { kind: 'text', index: 1, text: 'done' }]
    const stream = $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 })
    for await (const _ of stream) {}
    await later(world)
    expect((await seen($, BACK)).source).toBe(before)
    expect((world.kept.get('prefs') as any).choices.meaning).toBe(meaning)
  }
  // "Both" still keeps to the visuals of the kind of work.
  const saved = { choices: { meaning: 'both' }, off: [], words: [] }
  for (let n = 0; n < 40; n++) expect(['computer', 'tinkering', 'cooking', 'percolating']).toContain(pick(saved, 'Bash', 'test').visual)
})

test('each desk can be switched off, stilled and replaced by an own file', { timeoutMs: 30_000 }, async ($, on) => {
  expect(DESKS.length).toBe(15)
  const fitting: Record<string, string> = { thinking: '', read: 'Read', search: 'Grep', code: 'Write', paper: 'Write', edit: 'Edit', web: 'WebSearch', command: 'Bash', test: 'Bash', film: 'Bash', save: 'Bash', helpers: 'Agent', skill: 'Skill', neutral: 'mcp__Gmail__x' }
  for (const desk of DESKS.filter(one => one.id !== 'asking-desk')) {
    const scene = desk.id.replace('-desk', '')
    const off = { choices: {}, off: [desk.id], words: [] }
    for (let n = 0; n < 30; n++) {
      const got = pick(off, fitting[scene]!, scene as any).visual
      expect(`${scene}: ${got.endsWith('-desk')}`).toBe(`${scene}: false`)
      // The old fitting visual comes instead; for thinking, only one that means thinking.
      if (scene === 'thinking') expect(['thinking', 'ruminating']).toContain(got)
      if (scene === 'command') expect(['computer', 'tinkering', 'cooking', 'percolating']).toContain(got)
    }
    const moving = styleOf({ choices: { motion: 'all' }, off: [], words: [] }, desk.css, { visual: desk.id } as any)
    const still = styleOf({ choices: { motion: 'all', [`motion:${desk.id}`]: 'still' }, off: [], words: [] }, desk.css, { visual: desk.id } as any)
    expect(moving).not.toMatch(/animation:none!important/)
    expect(still).toContain('.m1,.m2{animation:none!important}')
  }
  // With all the thinking pictures off, the desk stays: nothing else means thinking.
  expect(pick({ choices: {}, off: ['thinking-desk', 'thinking', 'ruminating'], words: [] }, '', 'thinking').visual).toBe('thinking-desk')

  const files = Object.fromEntries(DESKS.map(one => [`${one.name}.svg`, `<svg viewBox="0 0 9 9"><circle id="own-${one.id}" r="1"/></svg>`]))
  const world = app(on, {}, files)
  await start($, world)
  await say($)
  expect((await seen($, BACK)).source).toContain('own-thinking-desk')
  for (const [input, scene] of STEPS) {
    await during($, world, input, async () => {
      expect((await seen($, BACK)).source).toContain(`own-${scene}-desk`)
    })
  }
  const ui = await $.ui.mount(PANEL)
  await ui.press({ key: 'tab-Visuals' })
  for (const desk of DESKS) {
    for (const key of [`motion-${desk.id}`, `see-${desk.id}`, `turn-${desk.id}`]) expect(await ui.find({ key })).toBeDefined()
  }
  await ui.press({ key: 'turn-code-desk' })
  expect((world.kept.get('prefs') as any).off).toContain('code-desk')
  await ui.unmount()
})

test('while Claude writes, the picture changes when the call begins, and every piece goes on as it was', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  await spawn($, world, 'a1', 'Write the report')
  const pieces = [
    { kind: 'tool', index: 0, id: 'c1', name: 'Write' },
    { kind: 'input', index: 0, json: '{"file_path":"a.md"' },
    { kind: 'input', index: 0, json: ',"content":"long"}' },
  ]
  const run = async (more: Record<string, unknown> = {}) => {
    const got: unknown[] = []
    for await (const piece of $.turn.step({ turnId: 't1', index: 0, model: 'm', messageCount: 1, ...more })) got.push(piece)

    return got
  }
  let checked = 0
  world.pieces = pieces
  world.during = async () => {
    await later(world)
    const now = await seen($, BACK)
    expect(now.source).toContain(art('paper'))
    expect(stepOfSource(now.source)).toBe('Writing a file')
    checked++
  }
  expect(await run()).toEqual(pieces)
  // The step itself then names the file, at the same desk with the same word.
  const word = wordOf((await seen($, BACK)).source)
  await during($, world, { tool: 'Write', file_path: 'a.md', content: 'x' }, async () => {
    const now = await seen($, BACK)
    expect(stepOfSource(now.source)).toBe('Writing a.md')
    expect(wordOf(now.source)).toBe(word)
  })
  world.pieces = [{ kind: 'text', index: 0, text: 'Here is what I found.' }, { kind: 'text', index: 0, text: ' More.' }]
  world.during = async () => {
    await later(world)
    const now = await seen($, BACK)
    expect(now.source).toContain(art('paper'))
    expect(stepOfSource(now.source)).toBe('Writing the answer')
    expect(visualOf('paper-desk').words).toContain(wordOf(now.source))
    checked++
  }
  expect(await run()).toEqual(world.pieces)
  // A helper's workstation changes the same way.
  world.pieces = pieces
  world.during = async () => {
    await later(world)
    const desk = beside(await tree($, BACK))[0]
    expect(desk.props.alt).toBe('Write the report. Working. Writing a file')
    checked++
  }
  expect(await run({ agentId: 'a1' })).toEqual(pieces)
  expect(checked).toBe(3)
})

// The app itself leaves a hook that fails mid-stream and hands on the rest, so
// counting the pieces can't see a fault of ours. What would be lost with the
// hook is everything after the fault: the next call's desk.
test('a fault while looking at one piece holds nothing back, and the next call still shows', async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  await spawn($, world, 'a1', 'Write the report')
  world.pieces = [
    { kind: 'input', index: 0, json: '{' },
    { kind: 'tool', index: 1, id: 'c1', name: 'Write' },
    { kind: 'input', index: 1, json: '{' },
    { kind: 'tool', index: 2, id: 'c2', name: 'Read' },
  ]
  // The next write to the chat's memory is refused: the one for the Write call.
  world.during = async () => { world.isBroken = true }
  for (const who of [{}, { agentId: 'a1' }]) {
    const stream = $.turn.step({ turnId: 't1', index: 0, model: 'm', messageCount: 1, ...who })
    const got: unknown[] = []
    let one = await stream.next()
    while (one.done !== true) {
      got.push(one.value)
      one = await stream.next()
    }
    expect(got).toEqual(world.pieces)
    expect((one.value as any).stopReason).toBe('end_turn')
    await later(world)
    if ('agentId' in who) expect(beside(await tree($, BACK))[0].props.alt).toBe('Write the report. Working. Reading files')
    else expect(stepOfSource((await seen($, BACK)).source)).toBe('Reading files')
  }
  expect(world.broke).toBe(2)
})

test('looking at a piece may throw: every piece arrives in order and the stream ends as it would', async () => {
  async function* three() {
    yield 1
    yield 2
    yield 3

    return 'end'
  }
  const looked: number[] = []
  const stream = passing(three(), async piece => {
    looked.push(piece)
    if (piece === 2) throw new Error('on purpose')
  })
  const got: number[] = []
  let one = await stream.next()
  while (one.done !== true) {
    got.push(one.value)
    one = await stream.next()
  }
  expect([got, one.value, looked]).toEqual([[1, 2, 3], 'end', [1, 2, 3]])
})

test('after a step, a while without another one reads as thinking', async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  await $.tool.call({ tool: 'Read', file_path: 'a.md' })
  await world.clock.advance(6_000)
  expect((await seen($, BACK)).source).toContain(art('read'))
  await world.clock.advance(6_000)
  expect((await seen($, BACK)).source).toContain(art('thinking'))
  // A step that is still running is never "thinking".
  await during($, world, { tool: 'Bash', command: 'npm test' }, async () => {
    await world.clock.advance(20_000)
    expect((await seen($, BACK)).source).toContain(art('test'))
  })
})

const NAMES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const POINTS = [340, 520, 760, 1000]

test('above the message box the first three always stand there, nothing is too wide, the rest is counted', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on, { place: 'above' })
  await start($, world)
  await say($)
  let made = 0
  for (const count of [1, 2, 3, 4, 9]) {
    for (; made < count; made++) await spawn($, world, `a${made}`, `Job ${NAMES[made]}`)
    for (const hasPath of [false, true]) {
      if (hasPath) await $.tool.call({ tool: LIST, items: [{ content: 'Read', status: 'in_progress' }, { content: 'Fix', status: 'pending' }] })
      for (const points of POINTS) {
        const columns = Math.round(points / 7.2)
        const drawn = await tree($, band(columns))
        const block = all(drawn).find(one => keyOf(one) === 'desks')
        const rows = all(block).filter(one => keyOf(one).startsWith('desks-'))
        const shown = above(drawn)
        const name = `${count} agents, ${points} points, path ${hasPath}`
        const fits = { 340: 4, 520: 3, 760: 4, 1000: 6 }[points as 340]
        expect(`${name}: ${shown}`).toBe(`${name}: ${Array.from({ length: Math.min(count, fits) }, (_, n) => `a${n}`)}`)
        expect(rows.length).toBe(points === 340 && count > 2 ? 2 : 1)
        for (const row of rows) {
          const cells = kids(row).map((one: any) => one.props.width as number)
          expect(cells.reduce((a, b) => a + b, 0) + (cells.length - 1) * row.props.columnGap <= columns).toBe(true)
          for (const desk of kids(row)) {
            const picture = svgs(desk)[0].props
            expect(picture.width >= 150 && picture.width <= 220 && picture.width <= desk.props.width * 7.2).toBe(true)
            const [title, step] = kids(desk).filter((one: any) => one.type === 'Text')
            expect(title.props.wrap).toBe('truncate-end')
            expect(title.props.weight).toBe('bold')
            expect(step.props.wrap).toBe('truncate-end')
          }
        }
        const rest = count - shown.length
        const more = all(block).find(one => one.type === 'Text' && textOfNode(one).startsWith('and '))
        expect(more === undefined ? '' : textOfNode(more)).toBe(rest === 0 ? '' : `and ${rest} more at work`)
        // With the path, the row stands right under the path's picture.
        if (hasPath) expect(all(drawn).some(one => one.type === 'Svg' && String(one.props.alt).startsWith('Step 1 of 2'))).toBe(true)
      }
      if (hasPath) await $.tool.call({ tool: LIST, items: [] })
    }
  }
})

test('three always fit above the box, also in a window too small for 150 points each', () => {
  for (let columns = 16; columns <= 200; columns++) {
    for (const count of [1, 2, 3, 4, 9]) {
      const { shown, perLine, cells } = aboveGrid(columns, count)
      const across = Math.min(shown, perLine)
      expect(shown >= Math.min(count, 3)).toBe(true)
      expect(across * cells + (across - 1) * 2 <= columns).toBe(true)
      expect(Math.ceil(shown / perLine) <= 2 || perLine >= 3).toBe(true)
      if (columns >= 45) expect(cells * 7.2 >= 150).toBe(true)
      expect(Math.floor(cells * 7.2) <= 220).toBe(true)
    }
  }
})

// The app's count of columns may be one more than the band holds at 7.2 points
// each (the pictures round it, and 760 points count as 106 columns = 763).
test('no row above the box is wider than the band, at any width and number of desks', () => {
  const wide: string[] = []
  for (let points = 340; points <= 1000; points++) {
    for (let count = 1; count <= 9; count++) {
      for (const columns of [Math.floor(points / 7.2), Math.round(points / 7.2), Math.ceil(points / 7.2)]) {
        const { shown, perLine, cells } = aboveGrid(columns, count)
        const across = Math.min(shown, perLine)
        if ((across * cells + (across - 1) * 2) * 7.2 > points) wide.push(`${points} points, ${columns} columns, ${count} desks`)
        expect(shown >= Math.min(count, 3) && cells * 7.2 >= 150).toBe(true)
      }
    }
  }
  expect(`${wide.length} too wide: ${wide.slice(0, 3).join('; ')}`).toBe('0 too wide: ')
})

test('beside the chat the workstations stand above the cube, inside the room and under 760 points', { timeoutMs: 120_000 }, async ($, on) => {
  const world = app(on, { place: 'beside' })
  await start($, world)
  await say($)
  // Commands in the background make the cube taller.
  for (let n = 0; n < 12; n++) {
    world.results = { Bash: { backgroundTaskId: `b${n}` } }
    await $.tool.call({ tool: 'Bash', command: 'sleep 9', description: `Wait ${n}` })
  }
  let made = 0
  for (const count of [1, 2, 3, 4, 9]) {
    for (; made < count; made++) await spawn($, world, `a${made}`, `A long task name number ${NAMES[made]} that needs to be cut`)
    for (const size of ['small', 'medium', 'large']) {
      for (const side of ['left', 'right']) {
        for (const free of [210, 310, 480, 700]) {
          world.kept.set('prefs', { choices: { place: 'beside', size, side }, off: [], words: [] })
          await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
          const room = Math.ceil((free + 28) / 7.6)
          const ui = await $.ui.mount({ plugin: PLUGIN, component: 'BesidePrompt', requestId: 'site:beside-prompt', surface: 'desktop', props: { maxColumns: room, floatRows: 40, floatColumns: 200, isWorking: false, view: {} } } as any)
          await ui.unmount()
          await later(world, 100)
          const drawn = await tree($, BACK)
          const name = `${count} agents, ${free} free, ${size}, ${side}`
          expect(drawn.type).toBe('Box')
          expect(drawn.props.flexDirection).toBe('column')
          expect(drawn.props.justifyContent).toBe('flex-end')
          expect(drawn.props.alignItems).toBe(side === 'left' ? 'flex-start' : 'flex-end')
          const flow = kids(drawn).filter((one: any) => one.props?.position !== 'absolute')
          const cube = flow.findIndex((one: any) => one === bigCube({ children: flow }))
          const rows = flow.filter((one: any) => keyOf(one).startsWith('desks-'))
          // Every row stands before the cube, so above it; under the cube only the button's room.
          // Under the cube: its words, then the button's room.
          expect(flow.slice(cube + 1).map((one: any) => `${one.type} ${one.props.width === 1 ? `1x${one.props.height}` : String(one.props.alt).endsWith('…')}`)).toEqual(['Svg true', 'Svg 1x46'])
          expect(rows.every((row: any) => flow.indexOf(row) < cube)).toBe(true)
          const shown = beside(drawn)
          expect(`${name}: ${shown.length}`).toBe(`${name}: ${Math.min(count, 4)}`)
          const actual = Math.floor(room * 7.6) - 28
          for (const row of rows) {
            const widths = kids(row).map((one: any) => one.props.width as number)
            // Narrower than 150 only where three would else reach over 760 points.
            const isTight = actual < 308 && size === 'large'
            expect(widths.every(width => width >= (isTight ? 100 : 150) && width <= 220)).toBe(true)
            expect(widths.reduce((a, b) => a + b, 0) + (widths.length - 1) * 8 <= actual).toBe(true)
            expect(kids(row).length <= (actual >= 308 ? 2 : 1)).toBe(true)
            expect(row.props.flexDirection).toBe(side === 'left' ? 'row' : 'row-reverse')
          }
          // Two columns wherever two of 150 fit.
          if (count > 1) expect(kids(rows.at(-1)).length).toBe(actual >= 308 ? 2 : 1)
          const height = flow.reduce((sum: number, one: any) => sum + (one.type === 'Svg' ? one.props.height : kids(one)[0].props.height), 0)
          if (count <= 3) expect(`${name}: ${height <= 760}`).toBe(`${name}: true`)
          const more = flow.find((one: any) => String(one.props?.alt).startsWith('and '))
          expect(more?.props.alt ?? '').toBe(count > 4 ? `and ${count - 4} more at work` : '')
          // The first to come is just above the cube.
          expect(String(kids(rows.at(-1))[0].props.alt)).toMatch(/number one/)
        }
      }
    }
  }
})

test('the free width decides one column or two, and the height stays under 760 with three', () => {
  for (const free of [210, 310, 480, 700]) {
    for (const below of [202, 323, 405, 447]) {
      const { across, width } = besideGrid(free, below, 3)
      expect(across).toBe(free === 210 ? 1 : 2)
      // Three in one column under a very tall cube are the only narrow case.
      expect(width >= (across === 1 && below > 300 ? 100 : 150) && width <= 220).toBe(true)
      expect(across * width + (across - 1) * 8 <= free).toBe(true)
      expect(below + Math.ceil(3 / across) * (Math.round((width * 172) / 288) + 40) <= 760).toBe(true)
    }
  }
})

test('each workstation has its own color, name and step, and a step of one leaves the others alone', async ($, on) => {
  const world = app(on, { place: 'above' })
  await start($, world)
  await say($)
  for (const n of [1, 2, 3]) await spawn($, world, `a${n}`, `Job ${n}`)
  for (const n of [1, 2, 3]) await does($, world, `a${n}`, 'Read', { file_path: `file${n}.md` })
  const desksOf = async () => all(await tree($, band(139))).filter(one => keyOf(one).startsWith('desk-'))
    .map(one => ({ source: String(svgs(one)[0].props.source), words: kids(one).filter((kid: any) => kid.type === 'Text').map(textOfNode).join(' / ') }))
  const first = await desksOf()
  expect(first.map(one => one.words)).toEqual(['Job 1 / Reading file1.md', 'Job 2 / Reading file2.md', 'Job 3 / Reading file3.md'])
  const walls = first.map(one => /width="288" height="172" rx="10" fill="(#\w+)"/.exec(one.source)?.[1])
  expect(new Set(walls).size).toBe(3)
  await does($, world, 'a2', 'Bash', { command: 'npm test', description: 'Run the tests' })
  const second = await desksOf()
  expect(second[1]!.words).toBe('Job 2 / Run the tests')
  expect(second[1]!.source).not.toBe(first[1]!.source)
  expect([second[0]!.source, second[2]!.source]).toEqual([first[0]!.source, first[2]!.source])
  // Beside the chat too: one drawing each, and the big cube's stays as well.
  world.kept.set('prefs', { choices: { place: 'beside' }, off: [], words: [] })
  await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
  await later(world)
  const drawings = async () => {
    const drawn = await tree($, BACK)

    return { desks: beside(drawn).map(one => String(one.props.source)), cube: String(bigCube(drawn).props.source) }
  }
  const before = await drawings()
  await does($, world, 'a3', 'Write', { file_path: 'x.ts', content: 'x' })
  const after = await drawings()
  expect(after.desks.filter(one => !before.desks.includes(one)).length).toBe(1)
  expect(after.cube).toBe(before.cube)
})

test('with many agents no two of those at work share a color', async ($, on) => {
  const world = app(on, { place: 'above' })
  await start($, world)
  await say($)
  await spawn($, world, 'a0', 'Stays')
  for (let n = 1; n <= 7; n++) {
    await spawn($, world, `a${n}`, `Short ${n}`)
    await ends($, world, `a${n}`)
    await world.clock.advance(13_000)
  }
  await spawn($, world, 'a8', 'New')
  const walls = all(await tree($, band(139))).filter(one => keyOf(one).startsWith('desk-')).map(one => /height="172" rx="10" fill="(#\w+)"/.exec(String(svgs(one)[0].props.source))?.[1])
  expect(walls.length).toBe(2)
  expect(new Set(walls).size).toBe(2)
})

test('a workstation follows its helper through work, waiting, ending, waking and ending again', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on, { place: 'above' })
  await start($, world)
  await say($)
  const signs = async () => all(await tree($, band(139))).filter(one => keyOf(one).startsWith('desk-'))
    .map(one => `${keyOf(one).slice(5)} ${String(svgs(one)[0].props.alt).split('. ')[1]}`)
  // Gone no sooner than 10 seconds and no later than 14 after its end.
  const leaves = async (id: string, sign: string) => {
    expect(await signs()).toContain(`${id} ${sign}`)
    await world.clock.advance(9_000)
    expect(await signs()).toContain(`${id} ${sign}`)
    await world.clock.advance(4_600)
    expect((await signs()).filter(one => one.startsWith(id))).toEqual([])
  }
  await spawn($, world, 'a1', 'First')
  await spawn($, world, 'a2', 'Second')
  expect(await signs()).toEqual(['a1 Working', 'a2 Working'])
  await status($, world, 'a1', 'waiting')
  expect(await signs()).toEqual(['a1 Waiting', 'a2 Working'])
  await status($, world, 'a1', 'running')
  await ends($, world, 'a1')
  await leaves('a1', 'Finished')
  await spawn($, world, 'a3', 'Third')
  await ends($, world, 'a3', 'failed', 'error')
  await leaves('a3', 'Failed')
  await spawn($, world, 'a4', 'Fourth')
  await ends($, world, 'a4', 'killed', 'aborted')
  await leaves('a4', 'Stopped')
  // Woken: it comes back at the end of the row, and leaves a second time.
  Object.assign(world.agents[0]!, { status: 'running' })
  await $.turn.start({ text: 'more', turnId: 'again', agentId: 'a1' })
  await later(world)
  expect(await signs()).toEqual(['a2 Working', 'a1 Working'])
  await ends($, world, 'a1')
  await leaves('a1', 'Finished')
  // Woken while the app's list still says it had finished: seen as soon as the list knows.
  await $.turn.start({ text: 'more', turnId: 'third', agentId: 'a1' })
  await later(world)
  await status($, world, 'a1', 'running')
  expect(await signs()).toEqual(['a2 Working', 'a1 Working'])
  await ends($, world, 'a1')
  await leaves('a1', 'Finished')
  // The list learns of an end late: still gone 10 to 14 seconds after it says so.
  await status($, world, 'a2', 'completed')
  await leaves('a2', 'Finished')
  // A sleeping one has none; woken it has one again.
  await spawn($, world, 'a5', 'Fifth')
  await status($, world, 'a5', 'idle')
  expect(await signs()).toEqual([])
  await status($, world, 'a5', 'running')
  expect(await signs()).toEqual(['a5 Working'])
  // The person writes right after an end: the workstation still stays its ten seconds.
  await ends($, world, 'a5')
  await say($, 't2')
  await later(world)
  await leaves('a5', 'Finished')
})

const faces = (source: string): string[] => [...source.matchAll(/<title>([^<]*)<\/title>/g)].map(one => one[1]!.replace(' (finished)', ''))

test('a helper with a workstation is never a tiny face too, and the line counts only the rest', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on, { place: 'beside' })
  await start($, world)
  await say($)
  world.results = { Bash: { backgroundTaskId: 'b1' } }
  await $.tool.call({ tool: 'Bash', command: 'sleep 99', description: 'Watch the log' })
  // One in the background: its task has the helper's own id.
  world.results = { Agent: { status: 'async_launched', agentId: 'a1' } }
  await $.tool.call({ tool: 'Agent', description: 'Read the files', prompt: 'x' })
  await spawn($, world, 'a1', 'Read the files')
  // One that Claude waits for: its task has only the call's id.
  world.results = {}
  await during($, world, { tool: 'Agent', description: 'Look for bugs', prompt: 'x', tool_use_id: 'call-1' }, async () => {
    await spawn($, world, 'a2', 'Look for bugs')
    const drawn = await tree($, BACK)
    expect(beside(drawn).length).toBe(2)
    expect(faces((await seen($, BACK)).source)).toEqual(['Watch the log'])
  })
  // Before the app's list knows a helper it has its face; then only its workstation.
  await ends($, world, 'a2')
  expect(faces((await seen($, BACK)).source)).toEqual(['Watch the log'])
  for (let n = 3; n <= 8; n++) {
    world.results = { Agent: { status: 'async_launched', agentId: `a${n}` } }
    await $.tool.call({ tool: 'Agent', description: `Extra ${n}`, prompt: 'x' })
    await spawn($, world, `a${n}`, `Extra ${n}`)
  }
  await $.turn.complete({ turnId: 't1', reason: 'answer', answer: 'ok', durationMs: 1 })
  await later(world)
  const now = await seen($, BACK)
  expect(faces(now.source)).toEqual(['Watch the log'])
  expect(now.source).toContain('1 still running in the background')
})

test('one small cube each gives the old faces back, hidden shows nothing, terminal and phone are as before', async ($, on) => {
  const world = app(on, { place: 'above' })
  await start($, world)
  await say($)
  world.results = { Agent: { status: 'async_launched', agentId: 'a1' } }
  await $.tool.call({ tool: 'Agent', description: 'Read the files', prompt: 'x' })
  await spawn($, world, 'a1', 'Read the files')
  const choose = async (choices: Record<string, string>) => {
    world.kept.set('prefs', { choices, off: [], words: [] })
    await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
    await later(world)
  }
  expect(above(await tree($, band()))).toEqual(['a1'])
  for (const surface of ['terminal', 'mobile']) {
    const drawn = await tree($, band(90, surface))
    expect(all(drawn).some(one => keyOf(one) === 'desks' || keyOf(one).startsWith('desk-'))).toBe(false)
    if (surface === 'mobile') expect(faces(String(svgs(drawn)[0]!.props.source))).toEqual(['Read the files'])
  }
  await choose({ place: 'above', desks: 'faces' })
  expect(above(await tree($, band()))).toEqual([])
  expect(faces((await seen($, band())).source)).toEqual(['Read the files'])
  await choose({ place: 'beside', desks: 'faces' })
  // No workstation: the big cube's desk and, under it, the faces.
  expect(beside(await tree($, BACK))).toEqual([])
  expect(faces((await seen($, BACK)).source)).toEqual(['Read the files'])
  for (const place of ['beside', 'above']) {
    await choose({ place })
    expect((await tree($, BACK)).type).toBe(place === 'beside' ? 'Box' : 'Svg')
  }
  await choose({ place: 'off' })
  expect(all(await tree($, band())).some(one => keyOf(one) === 'desks')).toBe(false)
  expect((await tree($, BACK)).type).toBe('Svg')
  expect(beside(await tree($, BACK))).toEqual([])
  // The box above the message box shows them also while the big cube rests.
  await choose({ place: 'above' })
  await $.turn.complete({ turnId: 't1', reason: 'answer', answer: 'ok', durationMs: 1 })
  await world.clock.advance(60_000)
  expect(above(await tree($, band()))).toEqual(['a1'])

  // The phone's chat row has no desks: the helper and the command both keep a face.
  world.results = { Bash: { backgroundTaskId: 'b1' } }
  await $.tool.call({ tool: 'Bash', command: 'sleep 99', description: 'Watch the log' })
  world.results = {}
  await choose({ phone: 'chat' })
  await say($, 't2')
  const chat = await tree($, { plugin: PLUGIN, component: 'Placed', requestId: 'turn-t2', surface: 'mobile', props: { id: 'turn-t2', plugin: PLUGIN, onScreen: null } })
  expect(faces(String(svgs(chat)[0]!.props.source))).toEqual(['Read the files', 'Watch the log'])
})

test('styles, movement and speed work on every workstation', async ($, on) => {
  const world = app(on, { place: 'above' })
  await start($, world)
  await say($)
  await spawn($, world, 'a1', 'Job')
  const source = async (choices: Record<string, string>) => {
    world.kept.set('prefs', { choices: { place: 'above', ...choices }, off: [], words: [] })
    await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
    await later(world)

    return String(svgs(all(await tree($, band())).find(one => keyOf(one) === 'desk-a1'))[0].props.source)
  }
  await does($, world, 'a1', 'Bash', { command: 'npm test' })
  expect(await source({ look: 'glow' })).toContain('url(#jelly)')
  expect(await source({ look: 'pixel' })).not.toContain('url(#jelly)')
  expect(await source({ look: 'card' })).toContain('height="62" rx="7"')
  expect(await source({ motion: 'still' })).toContain('.m1,.m2{animation:none!important}')
  expect(await source({ motion: 'mix' })).toContain('.m2{animation:none!important}')
  expect(await source({ motion: 'all' })).not.toContain('animation:none!important')
  expect(await source({ motion: 'all', 'motion:test-desk': 'still' })).toContain('.m1,.m2{animation:none!important}')
  expect(await source({ speed: 'slow' })).toContain('animation:ticked 6.8s')
})

test('every new movement stands on a class the settings can hold, and standing still each desk is whole', () => {
  for (const desk of DESKS) {
    const drawn = desk.draw(makeKit('glow', ORANGE), 0)
    const moving = [...desk.css.matchAll(/\.([a-zA-Z][\w-]*)(?:,[^{]*)?\{animation:(?!none)/g)].map(one => one[1]!).filter(name => !['m1', 'm2', 'legA', 'legB'].includes(name))
    for (const [, classes = ''] of drawn.matchAll(/class="([^"]*)"/g)) {
      const names = classes.split(' ')
      if (names.some(name => moving.includes(name))) expect(`${desk.id} ${classes}: ${names.includes('m1') || names.includes('m2')}`).toBe(`${desk.id} ${classes}: true`)
    }
    // Standing still nothing is left out: no part starts invisible.
    expect(drawn).not.toMatch(/opacity="0"/)
  }
  // Every desk is a picture of its own.
  expect(new Set(DESKS.map(one => one.draw(makeKit('glow', ORANGE), 0))).size).toBe(DESKS.length)
})

test('no drawing is over the app’s limit, with the most agents', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on, { place: 'above', size: 'large' })
  await start($, world)
  await say($)
  for (let n = 0; n < 24; n++) {
    world.results = { Bash: { backgroundTaskId: `b${n}` } }
    await $.tool.call({ tool: 'Bash', command: 'sleep 9', description: `Wait number ${n} with a long name` })
  }
  for (let n = 0; n < 9; n++) {
    await spawn($, world, `a${n}`, 'x'.repeat(500))
    await does($, world, `a${n}`, n % 2 === 0 ? 'Bash' : 'Read', { command: 'npm test', description: 'y'.repeat(300), file_path: 'z.md' })
  }
  let largest = 0
  const measure = async (what: any) => {
    for (const one of svgs(await tree($, what))) largest = Math.max(largest, String(one.props.source).length)
  }
  await measure(band(200))
  await $.tool.call({ tool: LIST, items: Array.from({ length: 30 }, (_, n) => ({ content: 'w'.repeat(200), status: n === 1 ? 'in_progress' : 'pending' })) })
  await measure(band(200))
  await $.tool.call({ tool: LIST, items: [] })
  world.kept.set('prefs', { choices: { place: 'beside', size: 'large', lights: 'on' }, off: [], words: [] })
  await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
  await later(world)
  await measure(BACK)
  ;(globalThis as any).console.log(`MEASURED largest drawing with 9 agents and 24 background tasks: ${largest} characters`)
  expect(largest).toBeGreaterThan(1_000)
  expect(largest).toBeLessThan(131_072)
})

test('the forms of a command', () => {
  const bash: [string, string][] = [
    ['"$CLAUDE_CODE_EXECPATH" plugin test mods/x', 'test'], ['C="/c/x/claude.exe"; cd a && "$C" plugin validate . 2>&1 | tail -3', 'test'],
    ['npm test', 'test'], ['npm run test:unit -- --ci', 'test'], ['pnpm lint', 'test'], ['npx vitest run', 'test'], ['tsc --noEmit', 'test'], ['ruff check .', 'test'],
    ['claude plugin eval x', 'test'], ['yarn typecheck', 'test'], ['bun test', 'test'], ['jest', 'test'], ['mocha', 'test'], ['eslint .', 'test'], ['mypy a.py', 'test'], ['cargo clippy', 'test'], ['dotnet test', 'test'], ['mvn test', 'test'], ['gradle check', 'test'], ['python -m unittest', 'test'], ['python -m py_compile a.py', 'test'], ['blender --python x.py -a', 'film'], ['chrome --headless --print-to-pdf=a.pdf p.html', 'film'], ['git commit --help', 'command'],
    ['cargo test', 'test'], ['go vet ./...', 'test'], ['make check', 'test'], ['node --test', 'test'], ['node --check x.mjs', 'test'], ['node team/check.mjs job abc', 'test'],
    ['node page.test.mjs', 'test'], ['node check-links.mjs', 'test'], ['python -m pytest -q', 'test'], ['python test_a.py', 'test'], ['timeout 60 pytest', 'test'],
    ['F="$HOME/tools/ffmpeg.exe"; "$F" -y -i a.png b.mp4', 'film'], ['ffprobe -v error -show_streams a.mp4', 'film'], ['for f in *.png; do ffmpeg -i "$f" "$f.jpg"; done', 'film'],
    ['"/c/Users/YourName/Program Files/Blender 5.2/blender.exe" -b scene.blend -f 1', 'film'], ['magick a.png -resize 50% b.png', 'film'],
    ['"/c/x/msedge.exe" --headless=new --screenshot=x.png page.html', 'film'], ['npx playwright screenshot a b', 'film'], ['x=$(ffprobe -v error a.mp4)', 'film'],
    ['git commit -m "x"', 'save'], ['git -C "C:/Users/YourName/a b" commit -qm x', 'save'], ['git -c user.name=t push origin main', 'save'], ['git add -A && git commit -q -F - <<\'EOF\'\nnpm test\nEOF', 'save'],
    ['npm test && git commit -m x', 'test'], ['ffmpeg -i a b && git commit -m x', 'film'],
    ['ls -la', 'command'], ['git add -A', 'command'], ['git status', 'command'], ['git log --grep=commit', 'command'], ['git commit --dry-run', 'command'],
    ['grep "git commit" notes.md', 'command'], ['echo "npm test"', 'command'], ['echo done # npm test', 'command'], ['which ffmpeg', 'command'], ['ffmpeg -version', 'command'],
    ['ls "$HOME/ffmpeg/bin/ffmpeg.exe"', 'command'], ['"/c/x/blender.exe" --version', 'command'], ['tsc -p .', 'command'], ['node build.js', 'command'], ['node mk-test.mjs', 'command'],
    ['bash u.sh', 'command'], ['bash -c "npm test"', 'command'], ['node -e "require(\'child_process\')" test.js', 'command'], ['cat > run.sh <<\'EOF\'\nffmpeg -i a b\nEOF', 'command'],
    ['cat <<-X\n\tgit push\n\tX\nls', 'command'], ['cat a > ffmpeg', 'command'], ['frobnicate --commit', 'command'], ['', 'command'],
  ]
  for (const [command, scene] of bash) expect(`${command} -> ${commandScene(command, false)}`).toBe(`${command} -> ${scene}`)
  const powershell: [string, string][] = [
    ['& "C:\\Users\\YourName\\Program Files\\Blender\\blender.exe" -b a.blend -P x.py', 'film'], ['$b = "C:\\Users\\YourName\\x\\blender.exe"; & $b -b a.blend -f 1', 'film'],
    ['& $env:CLAUDE_CODE_EXECPATH plugin test .', 'test'], ['$out = & ffmpeg -y -i a.png b.mp4', 'film'], ['npm test; if ($?) { git push }', 'test'],
    ['Get-Command ffmpeg', 'command'], ['Write-Output \'git commit\'', 'command'], ['@\'\ngit commit\n\'@ | Out-File a.txt', 'command'], ['Get-ChildItem C:\\Users\\YourName\\tools\\ffmpeg', 'command'],
  ]
  for (const [command, scene] of powershell) expect(`${command} -> ${commandScene(command, true)}`).toBe(`${command} -> ${scene}`)
})

// A step that stays under way until the answer of this is called.
const open = async ($: any, world: World, input: Record<string, unknown>) => {
  const at = world.held.length
  world.isHeld = true
  const call = $.tool.call(input)
  for (let n = 0; n < 50 && world.held.length === at; n++) await world.clock.advance(1)
  await later(world)
  const done = world.held[at]!

  return async () => {
    done()
    await call
    await later(world)
  }
}
const HELPER = { tool: 'Agent', description: 'Look for bugs', prompt: 'x' }
const READ = { tool: 'Read', file_path: 'C:\\Users\\YourName\\W\\notes.md' }
const TESTS = { tool: 'Bash', command: 'npm test', description: 'Run the tests' }
const ASK = { tool: 'AskUserQuestion', questions: [] }

test('after a step ends, the big cube shows the newest step that still runs, picture and word', { timeoutMs: 30_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  const shows = async (when: string, scene: string, step: string) => {
    const now = await seen($, BACK)
    const words = scene === 'asking' ? ['Your turn!'] : visualOf(`${scene}-desk`).words
    expect(`${when}: ${now.source.includes(art(scene))} ${words.includes(wordOf(now.source))} ${stepOfSource(now.source)}`).toBe(`${when}: true true ${step}`)

    return wordOf(now.source)
  }
  // The later one ends first.
  let helper = await open($, world, HELPER)
  let read = await open($, world, READ)
  await shows('two', 'read', 'Reading notes.md')
  await read()
  await shows('the later one ended', 'helpers', 'Look for bugs')
  await helper()
  await shows('the last one ended', 'helpers', 'Look for bugs')
  // The earlier one ends first: nothing changes, the word neither.
  helper = await open($, world, HELPER)
  read = await open($, world, READ)
  const word = await shows('two again', 'read', 'Reading notes.md')
  await helper()
  expect(await shows('the earlier one ended', 'read', 'Reading notes.md')).toBe(word)
  await read()
  // Three at once.
  helper = await open($, world, HELPER)
  read = await open($, world, READ)
  let run = await open($, world, TESTS)
  await shows('three', 'test', 'Run the tests')
  await run()
  await shows('the newest of three ended', 'read', 'Reading notes.md')
  await read()
  await shows('then the next', 'helpers', 'Look for bugs')
  await helper()
  helper = await open($, world, HELPER)
  read = await open($, world, READ)
  run = await open($, world, TESTS)
  await read()
  await shows('the middle one ended', 'test', 'Run the tests')
  await run()
  await shows('only the oldest is left', 'helpers', 'Look for bugs')
  await helper()
  // A question that ends, or goes on, beside another step.
  read = await open($, world, READ)
  let ask = await open($, world, ASK)
  await ask()
  await shows('the question was answered', 'read', 'Reading notes.md')
  await read()
  ask = await open($, world, ASK)
  read = await open($, world, READ)
  await read()
  await shows('the question still stands', 'asking', '')
  await ask()
  // While Claude writes its next call, a step that still runs stays; the writing shows once none does.
  helper = await open($, world, HELPER)
  read = await open($, world, READ)
  world.pieces = [{ kind: 'tool', index: 0, id: 'c1', name: 'Write' }]
  let isChecked = false
  world.during = async () => {
    await read()
    await shows('a call being written, a step still running', 'helpers', 'Look for bugs')
    await helper()
    await shows('a call being written, nothing running', 'paper', 'Writing a file')
    isChecked = true
  }
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'm', messageCount: 1 })) {}
  expect(isChecked).toBe(true)
})

test('during one long step the word changes at the chosen pace and the desk’s drawing stays as it is', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  const words = visualOf('test-desk').words
  for (const place of ['beside', 'above']) {
    world.kept.set('prefs', { choices: { place }, off: [], words: [] })
    await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
    const run = await open($, world, TESTS)
    const look = async () => {
      const drawn = await tree($, place === 'beside' ? BACK : band())
      const word = place === 'beside' ? wordOf((await seen($, BACK)).source)
        : textOfNode(all(drawn).find(one => one.type === 'Text' && one.props.size === 'heading')).replace('…', '')

      return { word, drawing: String(bigCube(drawn).props.source) }
    }
    const first = await look()
    let last = first.word
    let changes = 0
    for (let n = 0; n < 40; n++) {
      await world.clock.advance(3_000)
      const now = await look()
      expect(words).toContain(now.word)
      expect(`${place}: ${now.drawing === first.drawing}`).toBe(`${place}: true`)
      if (now.word !== last) changes++
      last = now.word
    }
    // Two minutes at "every 30 seconds".
    expect(`${place}: ${changes >= 3 && changes <= 4}, ${changes}`).toBe(`${place}: true, ${changes}`)
    await run()
  }
})

test('during a running step a changed setting shows at once', { timeoutMs: 60_000 }, async ($, on) => {
  const files: Record<string, string> = {}
  const world = app(on, {}, files)
  await start($, world)
  await say($)
  let run = await open($, world, TESTS)
  const ui = await $.ui.mount(PANEL)
  const picture = async () => String(bigCube(await tree($, BACK)).props.source)
  const word = async () => wordOf((await seen($, BACK)).source)
  const isTestDesk = async () => (await picture()).includes(art('test')) && visualOf('test-desk').words.includes(await word())
  expect(await isTestDesk()).toBe(true)
  // The desk off, and on again.
  await ui.press({ key: 'tab-Visuals' })
  await ui.press({ key: 'turn-test-desk' })
  expect(isDesk(await picture())).toBe(false)
  await ui.press({ key: 'turn-test-desk' })
  expect(await isTestDesk()).toBe(true)
  // Still or moving, for this desk and for all.
  await ui.select({ key: 'motion-test-desk', value: 'still' })
  expect(await picture()).toContain('.m1,.m2{animation:none!important}')
  await ui.select({ key: 'motion-test-desk', value: 'all' })
  expect(await picture()).not.toContain('animation:none!important')
  await ui.select({ key: 'motion-test-desk', value: '' })
  await ui.press({ key: 'tab-Look' })
  await ui.select({ key: 'set-motion', value: 'still' })
  expect(await picture()).toContain('.m1,.m2{animation:none!important}')
  await ui.select({ key: 'set-motion', value: 'mix' })
  // The new pace counts from the word that stands.
  await ui.press({ key: 'tab-Behavior' })
  await ui.press({ key: 'set-pace:15' })
  const before = await word()
  await world.clock.advance(18_000)
  expect(await word()).not.toBe(before)
  await ui.press({ key: 'set-pace:0' })
  const kept = await word()
  await world.clock.advance(120_000)
  expect(await word()).toBe(kept)
  // "Loosely", and back.
  await ui.press({ key: 'set-meaning:both' })
  expect(isDesk(await picture())).toBe(false)
  await ui.press({ key: 'set-meaning:real' })
  expect(await isTestDesk()).toBe(true)
  // Always my favorite, and another favorite.
  await ui.press({ key: 'set-meaning:one' })
  await ui.select({ key: 'set-favorite', value: 'magic' })
  const magic = await picture()
  await ui.select({ key: 'set-favorite', value: 'dancing' })
  expect(await picture()).not.toBe(magic)
  await ui.press({ key: 'set-meaning:real' })
  // An own file for this desk.
  files['Test desk.svg'] = '<svg viewBox="0 0 9 9"><circle id="own-test" r="1"/></svg>'
  await ui.press({ key: 'tab-My own' })
  await ui.press({ key: 'again' })
  expect(await picture()).toContain('own-test')
  delete files['Test desk.svg']
  await ui.press({ key: 'again' })
  expect(await isTestDesk()).toBe(true)
  await run()
  // The words of the person's kind of work go with the plain desks.
  run = await open($, world, { tool: 'Bash', command: 'ls -la', description: 'List the files' })
  await ui.press({ key: 'tab-Behavior' })
  let isCoder = false
  for (let n = 0; n < 20 && !isCoder; n++) {
    await ui.press({ key: 'set-job:general' })
    await ui.press({ key: 'set-job:coder' })
    const now = await word()
    expect([...visualOf('command-desk').words, 'Compiling']).toContain(now)
    isCoder = now === 'Compiling'
  }
  expect(isCoder).toBe(true)
  await ui.unmount()
  await run()
})

test('in "Mix" the ticks of the test list come one after the other, and in "Still" the list stands whole', () => {
  const desk = visualOf('test-desk')
  const ticks = [...desk.draw(makeKit('glow', ORANGE), 0).matchAll(/class="([^"]*\bticked\b[^"]*)"/g)].map(one => one[1]!.split(' '))
  expect(ticks.length).toBe(4)
  // "Mix" holds m2 still, "Still" holds m1 and m2; a tick that is held is shown.
  for (const names of ticks) expect([names.includes('m1'), names.includes('m2')]).toEqual([true, false])
  expect(styleOf({ choices: {}, off: [], words: [] }, desk.css, { visual: desk.id } as any)).toContain('.m2{animation:none!important}')
  // From when on in its round each one is seen: not at the start, then in turn.
  const from = ticks.map(names => {
    const own = names.find(name => /^k\d$/.test(name))!
    const movement = new RegExp(`\\.${own}\\{animation-name:(\\w+)\\}`).exec(desk.css)?.[1] ?? 'ticked'

    return Number(new RegExp(`@keyframes ${movement}\\{0%\\{opacity:0\\}(\\d+)%\\{opacity:1\\}\\}`).exec(desk.css)?.[1])
  })
  expect(from.every((share, at) => share > (from[at - 1] ?? 0) && share < 100)).toBe(true)
  expect(desk.css).not.toMatch(/\.k\d\{animation-delay/)
  // The part that tells the work moves in "Mix" at the other new desks too.
  for (const [scene, part] of [['edit', 'redpen'], ['film', 'snip'], ['save', 'stow']]) {
    expect(visualOf(`${scene}-desk`).draw(makeKit('glow', ORANGE), 0)).toContain(`class="m1 ${part}"`)
  }
})

// A STEP ENDS WHILE CLAUDE STILL WRITES (one message of Claude's with two calls).
const WRITE = [{ kind: 'tool', index: 0, id: 'w1', name: 'Write' }, { kind: 'input', index: 0, json: '{' }]
const ANSWER = [{ kind: 'text', index: 0, text: 'Here is what I found.' }, { kind: 'text', index: 0, text: ' More.' }]
const OWN_LIST = [{ kind: 'tool', index: 0, id: 'l1', name: LIST }, { kind: 'input', index: 0, json: '{' }]
const FIRST_READ = { tool: 'Read', file_path: 'a.md', tool_use_id: 'r1' }
const request = ($: any, who: Record<string, unknown> = {}) => $.turn.step({ turnId: 't1', index: 0, model: 'm', messageCount: 1, ...who })
// One whole request: `look` runs after its first piece has been looked at.
const writing = async ($: any, world: World, pieces: Record<string, unknown>[], look?: () => Promise<void>, who = {}) => {
  world.pieces = pieces
  world.during = look
  for await (const _ of request($, who)) {}
  world.during = undefined
  await later(world)
}
// The desk the big cube is at, and the line under its word.
const atDesk = async ($: any): Promise<string> => {
  const { source } = await seen($, BACK)
  const scene = ['thinking', 'paper', 'read', 'test', 'asking', 'neutral'].find(one => source.includes(art(one))) ?? 'no desk'

  return scene === 'thinking' || scene === 'asking' ? scene : `${scene}: ${stepOfSource(source)}`
}

// A plain answer turns to "thinking" too, since a request that is over with the job
// still going would otherwise leave "Writing the answer" up through a long think.
// After a call of the same message, the call's desk stays while the text comes.
const AFTER_CALL = [{ kind: 'tool', index: 0, id: 'r1', name: 'Read' }, ...ANSWER]

for (const [what, pieces, shown, then] of [
  ['call', WRITE, 'paper: Writing a file', 'thinking'],
  ['answer', ANSWER, 'paper: Writing the answer', 'thinking'],
  ['answer after a call', AFTER_CALL, 'read: Reading a.md', 'thinking'],
] as const) {
  test(`a step ends while Claude writes its ${what}: no "thinking", however long it takes, and it comes after`, { timeoutMs: 60_000 }, async ($, on) => {
    const world = app(on)
    await start($, world)
    await say($)
    // With a call first, that call is the step, and it starts under the stream.
    let end = what === 'answer after a call' ? undefined : await holds($, world, FIRST_READ)
    let checked = 0
    await writing($, world, [...pieces], async () => {
      end ??= await holds($, world, FIRST_READ)
      await end()
      for (const ms of [13_000, 600_000]) {
        await world.clock.advance(ms)
        expect(await atDesk($)).toBe(shown)
        checked++
      }
    })
    expect(checked).toBe(2)
    await world.clock.advance(13_000)
    expect(await atDesk($)).toBe(then)
  })
}

test('a question answered while Claude still writes leaves no "thinking" behind', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  let checked = 0
  const asked = { kind: 'tool', index: 0, id: 'q1', name: 'AskUserQuestion' }
  const question = { tool: 'AskUserQuestion', questions: [], tool_use_id: 'q1' }
  // The next block of the same message arrives while the question is open.
  for (const [pieces, shown] of [[WRITE, 'paper: Writing a file'], [OWN_LIST, 'neutral: Using a tool']] as const) {
    await say($, `t${checked}`)
    const end = await holds($, world, question)
    await writing($, world, [...pieces], async () => {
      // The question stays while it is open.
      expect(await atDesk($)).toBe('asking')
      await end()
      expect(await atDesk($)).toBe(shown)
      await world.clock.advance(13_000)
      expect(await atDesk($)).toBe(shown)
      checked++
    })
  }
  // Text after the question's own call, in one message: the question is on its way,
  // then it opens, then the text arrives.
  await say($, 'text')
  world.pieces = [asked, ...ANSWER]
  const stream = request($)
  await stream.next()
  await stream.next()
  const end = await holds($, world, question)
  await stream.next()
  expect(await atDesk($)).toBe('asking')
  await end()
  expect(await atDesk($)).toBe('paper: Writing the answer')
  await world.clock.advance(13_000)
  expect(await atDesk($)).toBe('paper: Writing the answer')
  while ((await stream.next()).done !== true) { /* the request ends */ }
  expect(checked).toBe(2)
})

test('a request that breaks, is stopped or is left does not switch "thinking" off', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  let checked = 0
  for (const way of ['error', 'stopped', 'left']) {
    await say($, way)
    const end = await holds($, world, FIRST_READ)
    world.pieces = WRITE
    world.during = async () => {
      await end()
      await world.clock.advance(13_000)
      expect(`${way}: ${await atDesk($)}`).toBe(`${way}: paper: Writing a file`)
      checked++
    }
    const stream = request($)
    if (way === 'error') {
      world.isCut = true
      let isThrown = false
      try {
        for await (const _ of stream) {}
      } catch {
        isThrown = true
      }
      expect(isThrown).toBe(true)
      world.isCut = false
    } else {
      // The second piece is asked for, so the first has been looked at.
      await stream.next()
      await stream.next()
      if (way === 'stopped') await stream.return(undefined as never)
    }
    // Left without an end: only the next request says that the writing is over.
    if (way === 'left') await writing($, world, [])
    await world.clock.advance(13_000)
    expect(`${way}: ${await atDesk($)}`).toBe(`${way}: thinking`)
  }
  expect(checked).toBe(3)
})

test('while a call is being written or a step runs, only the word changes: no house, no rest, no end', { timeoutMs: 60_000 }, async ($, on) => {
  let checked = 0
  const world = app(on, { house: 'grow' })
  await start($, world)
  for (const background of [true, false]) {
    await say($, `first-${background}`)
    if (background) {
      world.results = { Bash: { backgroundTaskId: 'b1' } }
      await $.tool.call({ tool: 'Bash', command: 'sleep 999', description: 'Watch the log', run_in_background: true })
      world.results = {}
    }
    await $.turn.complete({ turnId: `first-${background}`, reason: 'answer', answer: 'ok', durationMs: 1 } as never)
    await world.clock.advance(100_000)
    // Both timers are at work before the next job: the house, and the rest after "done".
    expect(wordOf((await seen($, BACK)).source)).toBe(background ? 'Waiting' : '')
    await say($, `next-${background}`)
    const stays = async (shown: string) => {
      let word = ''
      let changes = -1
      for (let n = 0; n < 40; n++) {
        await world.clock.advance(3_000)
        expect(await atDesk($)).toBe(shown)
        const now = wordOf((await seen($, BACK)).source)
        if (now !== word) changes++
        word = now
        // The task in the background ends meanwhile, and its small cube leaves.
        if (background && n === 5) {
          await $.prompt.submit({ text: '<task-notification><task-id>b1</task-id><status>completed</status></task-notification>', origin: { kind: 'task-notification' } } as never)
        }
      }
      // Two minutes at "every 30 seconds".
      expect(`${shown}: ${changes >= 3}, ${changes}`).toBe(`${shown}: true, ${changes}`)
      checked++
    }
    await writing($, world, WRITE, () => stays('paper: Writing a file'))
    await during($, world, { tool: 'Bash', command: 'npm test', description: 'Run the tests' }, () => stays('test: Run the tests'))
  }
  expect(checked).toBe(4)
})

test('a helper’s step ends while it writes its next call: its desk stays at the writing', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  await spawn($, world, 'a1', 'Write the report')
  const desk = async () => beside(await tree($, BACK))[0]?.props.alt
  const end = await holds($, world, { ...FIRST_READ, agentId: 'a1', tool_use_id: 'h1' })
  let checked = 0
  await writing($, world, [{ kind: 'tool', index: 0, id: 'h2', name: 'Write' }, { kind: 'input', index: 0, json: '{' }], async () => {
    await end()
    for (const ms of [13_000, 200_000]) {
      await world.clock.advance(ms)
      expect(await desk()).toBe('Write the report. Working. Writing a file')
      checked++
    }
  }, { agentId: 'a1' })
  expect(checked).toBe(2)
  // The call runs, then the helper asks Claude again: "thinking" comes as before.
  await does($, world, 'a1', 'Write', { file_path: 'a.md', content: 'x', tool_use_id: 'h2' })
  await writing($, world, [], undefined, { agentId: 'a1' })
  await world.clock.advance(13_000)
  expect(await desk()).toBe('Write the report. Working. Thinking')
})

// Claude's next request: a long think, with nothing written yet.
const longThink = async ($: any, world: World, shown: string) =>
  writing($, world, [{ kind: 'thinking', index: 0, text: 'Hm' }], async () => {
    await world.clock.advance(5_000)
    expect(await atDesk($)).toBe(shown)
    await world.clock.advance(8_000)
    expect(await atDesk($)).toBe('thinking')
  })

test('a request that ends with no step begun is not left at "Writing"', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  // Text, then only Claude's own step list.
  await say($, 'list')
  await writing($, world, [...ANSWER, { kind: 'tool', index: 1, id: 'l2', name: LIST }])
  await $.tool.call({ tool: LIST })
  await longThink($, world, 'paper: Writing the answer')
  // A call that is written and never runs.
  await say($, 'never')
  await writing($, world, WRITE)
  await longThink($, world, 'paper: Writing a file')
  // A stream that breaks in the middle of a call, after a read that had ended.
  await say($, 'broken')
  await $.tool.call(FIRST_READ as never)
  world.pieces = WRITE
  world.during = undefined
  world.isCut = true
  let isThrown = false
  try {
    for await (const _ of request($)) {}
  } catch {
    isThrown = true
  }
  expect(isThrown).toBe(true)
  world.isCut = false
  await longThink($, world, 'paper: Writing a file')
  // Stopped in the middle of a call.
  await say($, 'stopped')
  world.pieces = WRITE
  const stream = request($)
  await stream.next()
  await stream.next()
  await stream.return(undefined as never)
  await longThink($, world, 'paper: Writing a file')
  // A plain answer with no step behind it.
  await say($, 'plain')
  await writing($, world, ANSWER)
  await longThink($, world, 'paper: Writing the answer')
  // With the job over there is nothing to think about.
  await say($, 'over')
  await writing($, world, ANSWER)
  await $.turn.complete({ turnId: 'over', reason: 'answer', answer: 'ok', durationMs: 1 } as never)
  await world.clock.advance(13_000)
  expect(wordOf((await seen($, BACK)).source)).toBe('All done!')
})

const ownArt = (id: string): string => `<svg viewBox="0 0 9 9"><circle id="own-${id}" r="1"/></svg>`

test('an own file named after a word shows, before the file of its moment', async ($, on) => {
  const files = Object.fromEntries([...visualOf('paper-desk').words.map(word => [`${word}.svg`, ownArt('word')]), ['working.svg', ownArt('moment')]])
  const world = app(on, {}, files)
  await start($, world)
  await say($)
  await during($, world, { tool: 'Write', file_path: 'C:\\Users\\YourName\\W\\notes.md', content: 'x' }, async () => {
    const { source } = await seen($, BACK)
    expect(source).toContain('own-word')
    expect(source).not.toContain('own-moment')
  })
})

test('the tab "My own" says for each file whether it can show', async ($, on) => {
  const world = app(on, {}, { 'Brewing.svg': ownArt('a'), 'Code desk.svg': ownArt('b'), 'thinking.svg': ownArt('c') })
  await start($, world)
  const ui = await $.ui.mount(PANEL)
  await ui.press({ key: 'tab-My own' })
  const said = textOfNode(await ui.drawn())
  await ui.unmount()
  const loosely = "Shows when 'The cube acts out' is 'Loosely', or when the"
  expect(said).toContain('Code desk.svg is ready')
  expect(said).toContain(`Brewing.svg: ${loosely} Command desk is off (tab 'Visuals')`)
  expect(said).toContain(`thinking.svg: ${loosely} Thinking desk is off (tab 'Visuals')`)
  expect(said).toContain('such as Scribbling.png,')
})

test('what the tab counts as seen holds every picture and word the cube picks', async () => {
  const plain = (name: string) => name.toLowerCase().replace(/[…!]+$/, '')
  const tools: Record<string, string> = { thinking: '', read: 'Read', search: 'Grep', code: 'Write', paper: 'Write', edit: 'Edit', web: 'WebSearch', command: 'Bash', test: 'Bash', film: 'Bash', save: 'Bash', helpers: 'Agent', skill: 'Skill', neutral: 'mcp__x', asking: 'AskUserQuestion' }
  const words = [{ word: 'Humming', visual: 'cooking' }]
  for (const choices of [{}, { meaning: 'both' }, { meaning: 'fun' }, { meaning: 'one' }, { job: 'coder' }] as Record<string, string>[]) {
    for (const off of [[], ['command-desk', 'thinking-desk']]) {
      const saved = { choices, off, words }
      const names = namesSeen(saved)
      for (const [scene, tool] of Object.entries(tools)) {
        for (let n = 0; n < 60; n++) {
          const got = pick(saved, tool, scene as any)
          const missing = [got.visual, got.word].filter(one => !names.has(plain(one)))
          expect(`${JSON.stringify(choices)} ${scene}: ${missing.join()}`).toBe(`${JSON.stringify(choices)} ${scene}: `)
        }
      }
    }
  }
  // At a desk the fun words, and words added by hand, are not seen.
  const real = namesSeen({ choices: {}, off: [], words })
  expect([real.has('brewing'), real.has('humming'), real.has('scribbling')]).toEqual([false, false, true])
})

test('a command whose variables double without end holds nothing up', async () => {
  expect(sceneFor('Bash', { command: 'a=$a$a; '.repeat(40) + 'npm test' })).toBe('test')
  expect(sceneFor('PowerShell', { command: '$a = "$a$a"; '.repeat(40) })).toBe('command')
})

// Every step a tool can lead to, for the test's own look at what the cube can pick.
const EVERY_STEP: readonly (readonly [string, string, Record<string, unknown>])[] = [
  ['thinking', '', {}], ['read', 'Read', {}], ['search', 'Grep', {}], ['code', 'Write', { file_path: 'a.ts' }], ['paper', 'Write', {}],
  ['edit', 'Edit', {}], ['web', 'WebSearch', {}], ['command', 'Bash', { command: 'ls' }], ['test', 'Bash', { command: 'npm test' }],
  ['film', 'Bash', { command: 'ffmpeg -i a.mp4 b.mp4' }], ['save', 'Bash', { command: 'git commit -m x' }], ['helpers', 'Agent', {}],
  ['skill', 'Skill', {}], ['neutral', 'mcp__x', {}], ['neutral', 'mcp__github__search_code', {}], ['asking', 'AskUserQuestion', {}],
]

// false: every one and every two desks off, and every one and every two desks on
// (under a minute). true: all 32,768 ways to switch 15 desks (about 4 minutes); run it once
// after a change to momentsOf, pick or ownFor.
const EVERY_WAY = false

test('what the tab "My own" counts as shown is what ownFor picks at some step, with desks on or off', { timeoutMs: 600_000 }, async () => {
  const names = ['moving', 'Fact-picking', 'Docs-diving', 'Toolbox-diving', 'Code desk', 'Brewing', 'thinking', 'resting', 'done', 'All done', 'Nobody']
  const files = Object.fromEntries(names.map(name => [`${name}.svg`, ownArt(name)]))
  // Fills the pictures that ownFor hands out, here in the test as in the mod. It
  // then fails at keeping the list, which this test does not need.
  await lookAgain({
    env: { get: async () => 'C:\\Users\\YourName' },
    fs: {
      exists: async () => true,
      list: async () => Object.keys(files).map(name => ({ name, kind: 'file', size: 100 })),
      read: async (path: string) => files[path.split('/').pop()!] ?? '',
    },
  } as never).catch(() => undefined)
  const list = names.map(name => ({ name, kind: 'svg' as const, problem: '' }))
  const picked = (mode: string, visual: string, word: string): string => {
    const own = ownFor(list, { mode, visual, word } as never)

    return own === undefined ? '' : /id="own-([^"]+)"/.exec(own.source)![1]!
  }
  const known = new Map<string, string[]>()
  // What ownFor picks at one step: pick() is asked so often that every word that
  // matters to these names has its turn (the rarest comes about once in 300 draws).
  const atStep = (saved: any, at: number): string[] => {
    const [scene, tool] = EVERY_STEP[at]!
    const key = `${JSON.stringify(saved.choices)} ${at} ${saved.off.includes(`${scene}-desk`)}`
    let found = known.get(key)
    if (found === undefined) {
      const moments = new Set<string>()
      for (let n = 0; n < 6_000; n++) {
        const got = pick(saved, tool === '' && scene === 'paper' ? 'Write' : tool, scene as never)
        moments.add(`${got.visual}|${got.word}`)
      }
      found = [...new Set([...moments].map(one => picked('working', one.split('|')[0]!, one.split('|')[1]!)))]
      known.set(key, found)
    }

    return found
  }
  const oracle = (saved: any): string => {
    const isReal = (saved.choices.meaning ?? 'real') === 'real'
    const asking = isReal && !saved.off.includes('asking-desk') ? 'asking-desk' : 'asking'
    const found = new Set([
      picked('resting', 'resting', ''), picked('asking', asking, 'Your turn!'), picked('done', 'done', 'All done!'),
      picked('done', 'resting', 'All done!'), picked('waiting', 'house', 'Waiting…'),
    ])
    EVERY_STEP.forEach(([scene], at) => {
      // Without "The real work" a question never takes a word from pick().
      if (isReal || scene !== 'asking') atStep(saved, at).forEach(one => found.add(one))
    })
    found.delete('')

    return [...found].sort().join(', ')
  }
  expect(picked('resting', 'resting', '')).toBe('resting')
  for (const [scene, tool, args] of EVERY_STEP) expect(`${tool}: ${sceneFor(tool, args)}`).toBe(`${tool}: ${scene}`)

  const byName = filesByName(list)
  const answer = (saved: any): string => [...filesShown(saved, byName)].map(one => one.name).sort().join(', ')
  const desks = DESKS.map(one => one.id)
  const wrong: string[] = []
  let checked = 0
  const compare = (saved: any) => {
    const [says, is] = [answer(saved), oracle(saved)]
    if (says !== is && wrong.length < 5) wrong.push(`${JSON.stringify(saved.choices)} off ${saved.off.join()}: tab [${says}] ownFor [${is}]`)
    checked++
  }
  let ways = 0
  for (let set = 0; set < 2 ** desks.length; set++) {
    const off = desks.filter((_, n) => set & (1 << n)).length
    if (!EVERY_WAY && off > 2 && off < desks.length - 2) continue
    ways++
    compare({ choices: { job: 'coder' }, off: desks.filter((_, n) => set & (1 << n)), words: [] })
  }
  for (const choices of [{ meaning: 'both' }, { meaning: 'fun' }, { meaning: 'one' }, {}]) {
    for (const off of [[], desks, ['neutral-desk'], ['web-desk', 'thinking-desk']]) compare({ choices, off, words: [] })
  }
  expect(wrong).toEqual([])
  expect(ways).toBe(EVERY_WAY ? 2 ** 15 : 2 * (1 + 15 + 105))
  expect(checked).toBe(ways + 16)
  // The case that was wrong: only the Tool desk off, so only a "search" tool shows it.
  expect(oracle({ choices: {}, off: ['neutral-desk'], words: [] })).toContain('moving')
  expect(oracle({ choices: {}, off: [], words: [] })).not.toContain('moving')
})

test('the tab "My own" says "is ready" for a file that only a "search" tool can show', async ($, on) => {
  const world = app(on, {}, { 'moving.svg': ownArt('moving') })
  await start($, world)
  const said = async (off: string[]): Promise<string> => {
    world.kept.set('prefs', { choices: {}, off, words: [] })
    await $.tool.call({ tool: 'mcp__cube-buddy__cube' })
    const ui = await $.ui.mount(PANEL)
    await ui.press({ key: 'tab-My own' })
    const drawn = await ui.drawn()
    await ui.unmount()

    return all(drawn).filter(one => one.type === 'Text').map(textOfNode).find(one => one.startsWith('moving.svg'))!
  }
  expect(await said(['neutral-desk'])).toBe('moving.svg is ready')
  expect(await said([])).toBe("moving.svg: Shows when 'The cube acts out' is 'Loosely', or when the Web desk is off (tab 'Visuals')")
})

test('the tab "My own" says that a picture is switched off, and that another file goes first', async ($, on) => {
  const names = ['Code desk', 'Brewing', 'cooking', 'done', 'All done', 'Nobody']
  const world = app(on, {}, Object.fromEntries(names.map(name => [`${name}.svg`, ownArt(name)])))
  world.kept.set('prefs', { choices: {}, off: ['code-desk', 'cooking', 'percolating'], words: [] })
  await start($, world)
  const ui = await $.ui.mount(PANEL)
  await ui.press({ key: 'tab-My own' })
  const said = textOfNode(await ui.drawn())
  await ui.unmount()
  const off = "Does not show: its picture is switched off (tab 'Visuals')"
  expect(said).toContain(`Code desk.svg: ${off}`)
  for (const name of ['Brewing', 'cooking']) expect(said).toContain(`${name}.svg: ${off}. It also needs 'The cube acts out' set to 'Loosely'`)
  expect(said).toContain('done.svg: Does not show: another of your files goes first')
  expect(said).toContain('All done.svg is ready')
  expect(said).toContain('Nobody.svg: Does not show: nothing has this name with your settings')
})

test('the tab "My own" reckons 100 files quickly, and only when something changed', { timeoutMs: 60_000 }, async () => {
  const list = Array.from({ length: 100 }, (_, n) => ({ name: `Own ${n}`, kind: 'svg' as const, problem: '' }))
  const saved = { choices: {}, off: ['cooking', 'code-desk'], words: [] }
  const before = performance.now()
  const first = ownTab(saved, list)
  const ms = performance.now() - before
  // Far above the usual time, so a busy computer stays green.
  expect(`${ms < 1_500} ${Math.round(ms)}`).toBe(`true ${Math.round(ms)}`)
  expect(first.why.length).toBe(100)
  expect(ownTab({ ...saved }, [...list]) === first).toBe(true)
  expect(ownTab({ ...saved, off: [] }, list) === first).toBe(false)
})

test('a step that runs stays on the cube while Claude already writes the next one', { timeoutMs: 60_000 }, async ($, on) => {
  const world = app(on)
  await start($, world)
  await say($)
  const BASH = { tool: 'Bash', command: 'npm test', description: 'Run the tests', tool_use_id: 'b1' }
  const TWO = [
    { kind: 'tool', index: 0, id: 'b1', name: 'Bash' }, { kind: 'input', index: 0, json: '{}' },
    { kind: 'tool', index: 1, id: 'w1', name: 'Write' }, { kind: 'input', index: 1, json: '{' },
  ]
  // Takes pieces until the cube has looked at `seen` of them.
  const upTo = async (stream: any, seen: number, taken = 0) => {
    for (let n = taken; n <= seen; n++) await stream.next()
    await later(world)
  }
  const drain = async (stream: any) => {
    while ((await stream.next()).done !== true) { /* the request ends */ }
    await later(world)
  }
  // The app's order: the command's call arrives, the command starts, then the next call arrives.
  world.pieces = TWO
  let stream = request($)
  await upTo(stream, 1)
  let end = await holds($, world, BASH)
  await upTo(stream, 3, 2)
  expect(await atDesk($)).toBe('test: Run the tests')
  // The word changes on its own; the step stays.
  await world.clock.advance(40_000)
  expect(await atDesk($)).toBe('test: Run the tests')
  // The command ends while the file is still being written: now the writing shows.
  await end()
  expect(await atDesk($)).toBe('paper: Writing a file')
  await drain(stream)
  // The next call arrives before the command has started, and is still being written when it ends.
  await say($, 't2')
  stream = request($)
  await upTo(stream, 3)
  expect(await atDesk($)).toBe('paper: Writing a file')
  end = await holds($, world, BASH)
  expect(await atDesk($)).toBe('test: Run the tests')
  await end()
  expect(await atDesk($)).toBe('paper: Writing a file')
  await drain(stream)
  // The message is over while the command still runs.
  await say($, 't3')
  stream = request($)
  await upTo(stream, 1)
  end = await holds($, world, BASH)
  await drain(stream)
  expect(await atDesk($)).toBe('test: Run the tests')
  await end()
  // An answer that comes while a command runs.
  end = await holds($, world, BASH)
  await writing($, world, ANSWER, async () => expect(await atDesk($)).toBe('test: Run the tests'))
  expect(await atDesk($)).toBe('test: Run the tests')
  await end()
  // A helper's desk does the same.
  await spawn($, world, 'a1', 'Write the report')
  const desk = async () => beside(await tree($, BACK))[0]?.props.alt
  end = await holds($, world, { ...BASH, tool_use_id: 'hb', agentId: 'a1' })
  let checked = 0
  await writing($, world, [{ kind: 'tool', index: 0, id: 'hw', name: 'Write' }, { kind: 'input', index: 0, json: '{' }], async () => {
    expect(await desk()).toBe('Write the report. Working. Run the tests')
    checked++
  }, { agentId: 'a1' })
  expect(await desk()).toBe('Write the report. Working. Run the tests')
  await end()
  expect(await desk()).toBe('Write the report. Working. Writing a file')
  expect(checked).toBe(1)
})
