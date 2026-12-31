import { expect, mock, test } from 'claude-code/testing'
import { CUBE_CSS } from './cube'
import { linesOf, PATH_CSS } from './path/picture'
import { changed, placeIn } from './path/steps'

const PLUGIN = 'cube-buddy'
const VIEW = { view: {} } as const
const NOW = 1_000_000
const LIST = 'mcp__ccd_turn__update_plan'
const WRAP = 'mcp__ccd_turn__wrap_up'
const NAMES = ['Read the notes', 'Fix the bug', 'Run the tests', 'Tell you']
const items = (names: readonly string[], open = 0) =>
  names.map((content, at) => ({ content, status: at < open ? 'completed' : at === open ? 'in_progress' : 'pending' }))
const band = (bodyColumns = 104, surface = 'desktop') => ({ plugin: PLUGIN, component: 'AbovePrompt', requestId: 'band', surface, props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns, scroll: { offset: 0, bodyRows: 20 }, ...VIEW } })
const BACK = { plugin: PLUGIN, component: 'Backdrop', requestId: 'back', surface: 'desktop', props: { scene: 'cube-buddy', plugin: PLUGIN, glass: false } }
const BESIDE = { plugin: PLUGIN, component: 'BesidePrompt', requestId: 'site:beside-prompt', surface: 'desktop', props: { maxColumns: 60, floatRows: 40, floatColumns: 200, isWorking: false, ...VIEW } }

function app(on: any, choices: Record<string, string> = {}) {
  const kept = new Map<string, unknown>([['prefs', { choices: { place: 'beside', ...choices }, off: [], words: [] }]])
  const world = { clock: mock.clock(on), answer: { result: {} } as Record<string, unknown> }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, e.value); return { value: undefined } })
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: `mcp__cube-buddy__${e.name}` } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => world.answer)
  on('classic.Stop', () => ({}))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))

  return world
}
const begin = async ($: any, world: any, names: readonly string[] = NAMES) => {
  await world.clock.set(NOW)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'hi', turnId: 't1' })
  await $.tool.call({ tool: LIST, items: items(names), scope: 'first_task' })
}
const end = ($: any, reason = 'answer') => $.turn.complete({ turnId: 't1', reason, text: 'ok' })
// What a place shows: its picture and its words.
const look = async ($: any, what: any): Promise<{ alt: string; source: string; words: string; width: number }> => {
  const ui = await $.ui.mount(what)
  const svg = await ui.find({ type: 'Svg' })
  // Beside the chat the words under a desk are a drawing of their own.
  const source = (await ui.findAll({ type: 'Svg' })).map((one: any) => one.props?.source ?? '').join('')
  const words = JSON.stringify(ui.tree ?? '')
  const texts = (await ui.findAll?.({ type: 'Text' }) ?? []).map((one: any) => one.text ?? JSON.stringify(one.children)).join(' | ')
  const keys = (await ui.findAll?.({ type: 'Button' }) ?? []).map((one: any) => one.key).join(' ')
  await ui.unmount()

  return { alt: svg?.props?.alt ?? '', source, words: `${texts} ${keys} ${words}`, width: svg?.props?.width ?? 0 }
}
const isOnPath = (alt: string): boolean => /^(Step \d+ of \d+:|All \d+ steps are done)/.test(alt)

test('the list changes by the same rules as in the app', () => {
  const states = (steps: ReturnType<typeof changed>) => steps.map(one => one.state).join(' ')
  const list = changed([], { items: items(NAMES) })
  expect(states(list)).toBe('now todo todo todo')
  expect(states(changed(list, { advance: true }))).toBe('done now todo todo')
  expect(states(changed(list, { done: [1, 2], start: 4 }))).toBe('done done todo now')
  // After a jump, "next" goes back to the step that was left out.
  expect(states(changed(changed(list, { done: [1, 2], start: 4 }), { advance: true }))).toBe('done done now done')
  expect(states(changed(changed([], { items: items(NAMES, 3) }), { advance: true }))).toBe('done done done done')
  // Nonsense changes nothing.
  expect(states(changed(list, { done: [0, 9, 'x'], start: 1.5 }))).toBe('now todo todo todo')
  expect(changed([], { items: [null, 4, { content: '  ' }, { content: 'a\n b' }] })).toEqual([{ name: 'a b', state: 'todo' }])
  expect([placeIn(list), placeIn(changed(list, { advance: true })), placeIn([])]).toEqual([0, 1, 0])
})

test('the cube leaves its corner, walks along the list, and goes back at the end', async ($, on) => {
  const world = app(on)
  await world.clock.set(NOW)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect((await look($, BACK)).source).toMatch(/class="word"/)
  expect(isOnPath((await look($, band())).alt)).toBe(false)

  await $.tool.call({ tool: LIST, items: items(NAMES), scope: 'first_task' })
  expect((await look($, band())).alt).toBe('Step 1 of 4: Read the notes')
  // Only one cube, and only one "Cube settings".
  const corner = await look($, BACK)
  expect(corner.source).not.toMatch(/class="word"|jelly/)
  const side = await $.ui.mount(BESIDE as any)
  expect(await side.find({ key: 'settings' })).toBeUndefined()
  await side.unmount()
  const above = await $.ui.mount(band() as any)
  expect(await above.find({ type: 'Button', key: 'settings' })).toBeDefined()
  await above.unmount()

  await $.tool.call({ tool: LIST, advance: true })
  expect((await look($, band())).alt).toBe('Step 2 of 4: Fix the bug')
  await $.tool.call({ tool: LIST, done: [2], start: 4 })
  expect((await look($, band())).alt).toBe('Step 4 of 4: Tell you')
  await $.tool.call({ tool: WRAP, recap: 'x' })
  expect((await look($, band())).alt).toBe('All 4 steps are done')
  await end($)
  expect((await look($, band())).alt).toBe('All 4 steps are done')
  await world.clock.advance(60_000)
  expect(isOnPath((await look($, band())).alt)).toBe(false)
  expect((await look($, BACK)).source).toMatch(/jelly/)
})

test('the line and the bubble tell the real step, not that Claude keeps its list', async ($, on) => {
  const world = app(on)
  await begin($, world)
  await $.tool.call({ tool: 'Read', file_path: 'C:/Users/YourName/Work/a.txt' })
  const reading = await look($, band())
  expect(reading.words).toContain('Step 1 of 4 · Reading a.txt')
  await $.tool.call({ tool: LIST, advance: true })
  const after = await look($, band())
  expect(after.words).toContain('Step 2 of 4 · Reading a.txt')
  expect(after.words).not.toContain('Using a tool')
  await $.tool.call({ tool: 'Edit', file_path: 'C:/Users/YourName/Work/a.txt', old_string: 'a', new_string: 'b' })
  const writing = await look($, band())
  expect(writing.words).toContain('Step 2 of 4 · Changing a.txt')
  const icon = (source: string) => /stroke="#7c2d12"/.exec(source) && source.slice(source.lastIndexOf('<path d="', source.indexOf('stroke="#7c2d12"')), source.indexOf('stroke="#7c2d12"'))
  expect(icon(writing.source)).not.toBe(icon(reading.source))
})

test('a refused change, or a helper with a list of its own, moves nothing', async ($, on) => {
  const world = app(on)
  await begin($, world)
  world.answer = { isError: true, result: 'no', text: 'no' }
  await $.tool.call({ tool: LIST, advance: true })
  expect((await look($, band())).alt).toMatch(/^Step 1 of 4/)
  world.answer = { result: {} }
  await $.tool.call({ tool: LIST, advance: true, agentId: 'helper' })
  expect((await look($, band())).alt).toMatch(/^Step 1 of 4/)
  await $.tool.call({ tool: LIST, advance: true })
  expect((await look($, band())).alt).toMatch(/^Step 2 of 4/)
})

test('a list that breaks off never says it is done, and can go on later', async ($, on) => {
  const world = app(on)
  await begin($, world)
  await end($, 'aborted')
  expect(isOnPath((await look($, band())).alt)).toBe(false)
  expect((await look($, BACK)).source).toMatch(/jelly/)
  // A new message starts without the old list, until Claude goes on with it.
  await $.turn.start({ text: 'something else', turnId: 't2' })
  expect(isOnPath((await look($, band())).alt)).toBe(false)
  await $.tool.call({ tool: LIST, advance: true })
  expect((await look($, band())).alt).toMatch(/^Step 2 of 4/)
})

test('a finished list is over when Claude starts to work again', async ($, on) => {
  const world = app(on)
  await begin($, world)
  await $.tool.call({ tool: WRAP, recap: 'x' })
  await end($)
  await $.prompt.submit({ text: '<task-notification><task-id>b1</task-id></task-notification>', origin: { kind: 'task-notification' } })
  await $.turn.start({ text: 'the task is done', turnId: 't2' })
  expect(isOnPath((await look($, band())).alt)).toBe(false)
  await $.tool.call({ tool: WRAP, recap: 'x' })
  expect(isOnPath((await look($, band())).alt)).toBe(false)
})

test('without a wrap-up the app ticks off only a last open step, and so does the cube', async ($, on) => {
  const world = app(on)
  await begin($, world, ['One', 'Two'])
  await $.tool.call({ tool: LIST, advance: true })
  await end($)
  expect((await look($, band())).alt).toBe('All 2 steps are done')
})

test('it can be turned off, and a hidden cube stays hidden', async ($, on) => {
  const world = app(on, { path: 'off' })
  await begin($, world)
  expect(isOnPath((await look($, band())).alt)).toBe(false)
  expect((await look($, BACK)).source).toMatch(/jelly/)
})

test('hidden means hidden on the path too', async ($, on) => {
  const world = app(on, { place: 'off' })
  await begin($, world)
  expect((await look($, band())).source).toBe('')
  expect((await look($, BACK)).source).not.toMatch(/jelly/)
})

test('the cube walks once: drawn again it goes on, and later it just stands', async ($, on) => {
  const world = app(on)
  await begin($, world)
  await world.clock.advance(10_000)
  await $.tool.call({ tool: LIST, advance: true })
  const delay = (source: string) => /class="m1 walk" style="--from:(-?[\d.]+)px;animation-delay:-([\d.]+)s/.exec(source)?.slice(1).map(Number)
  const [from, first] = delay((await look($, band())).source) ?? []
  expect(from).toBeLessThan(-100)
  expect(first).toBe(0)
  await world.clock.advance(700)
  await $.tool.call({ tool: 'Bash', command: 'x', description: 'Run it' })
  expect(delay((await look($, band())).source)?.[1]).toBe(0.7)
  await world.clock.advance(5000)
  await $.tool.call({ tool: 'Read', file_path: 'C:/Users/YourName/Work/a.txt' })
  const later = (await look($, band())).source
  expect(later).toMatch(/class="m1 stands"/)
  expect(later).not.toMatch(/class="m1 (walk|track|bubble|lights)"/)
})

test('any name fits in the picture, in every width', async ($, on) => {
  const world = app(on)
  const odd = ['Fix <b>"a" & b</b>', 'Überprüfe’s – 検索', 'x'.repeat(190), 'A name with a lot of words that will never fit under one small lantern at all', 'Five', 'Six']
  await begin($, world, odd)
  for (const [columns, most] of [[104, 760], [90, 640], [58, 400], [20, 300]] as const) {
    const { source, width } = await look($, band(columns))
    expect(width).toBeLessThanOrEqual(most)
    // Every "&" and "<" is part of the drawing, so the app can read it.
    expect(source.replace(/&(amp|lt|gt);/g, '')).not.toMatch(/&/)
    expect((source.match(/<text/g) ?? []).length).toBe((source.match(/<\/text>/g) ?? []).length)
    expect(source).not.toMatch(/NaN|undefined|Infinity/)
    expect(source).toContain('Fix &lt;b&gt;"a" &amp; b&lt;/b&gt;')
  }
  expect((await look($, band())).source).toContain('Überprüfe’s')
  expect(linesOf('one two three four', 7, 3)).toEqual(['one two', 'three', 'four'])
  expect(linesOf('one two three four', 7, 2)).toEqual(['one two', 'three…'])
  expect(linesOf('abcdefghij', 7, 2)).toEqual(['abcdef…'])
})

test('a long list shows the steps around the cube, and counts the rest', async ($, on) => {
  const world = app(on)
  await begin($, world, Array.from({ length: 9 }, (_, at) => `Step number ${at + 1}`))
  expect((await look($, band())).source).toContain('+5 more')
  await $.tool.call({ tool: LIST, done: [1, 2, 3, 4], start: 5 })
  const middle = (await look($, band())).source
  expect(middle).toContain('>3 done<')
  expect(middle).toContain('+2 more')
  await $.tool.call({ tool: LIST, done: [5, 6, 7, 8], start: 9 })
  const last = (await look($, band())).source
  expect(last).toContain('>5 done<')
  expect(last).not.toContain(' more')
})

test('the picture keeps its height from step to step, so the chat never jumps', async ($, on) => {
  const world = app(on)
  await begin($, world, ['Short', 'A much longer name that needs more than one line here', 'Mid one', 'Four', 'Five', 'Six'])
  for (const columns of [104, 58]) {
    const heights = new Set<string | undefined>()
    for (let at = 1; at <= 6; at += 1) {
      await $.tool.call({ tool: LIST, items: items(['Short', 'A much longer name that needs more than one line here', 'Mid one', 'Four', 'Five', 'Six'], at) })
      heights.add(/height="(\d+)"/.exec((await look($, band(columns))).source)?.[1])
    }
    expect(heights.size).toBe(1)
  }
})

test('small cubes stay with the big one on the path', async ($, on) => {
  const world = app(on)
  await begin($, world)
  world.answer = { result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b1' } }
  await $.tool.call({ tool: 'Bash', command: 'long', description: 'Make the video', run_in_background: true })
  const { source, words } = await look($, band())
  expect(source).toContain('<title>Make the video</title>')
  expect(words).toContain('1 in the background')
})

test('every moving part of the path has a movement, and "Still" stops them all', async ($, on) => {
  const world = app(on, { motion: 'still' })
  await begin($, world)
  const walking = (await look($, band())).source
  await $.tool.call({ tool: WRAP, recap: 'x' })
  const home = (await look($, band())).source
  const css = CUBE_CSS + PATH_CSS
  for (const source of [walking, home]) {
    expect(source).toContain('.m1,.m2{animation:none!important}')
    const names = [...source.matchAll(/class="([^"]+)"/g)].map(found => (found[1] ?? '').split(' '))
    const moves = (name: string) => new RegExp(`\\.${name}(?![\\w-])[^{}]*\\{[^}]*animation:(?!none)`).test(css)
    // What moves can be stopped, and what can be stopped does move.
    expect(names.filter(list => list.some(moves) && !list.some(name => name === 'm1' || name === 'm2'))).toEqual([])
    expect(names.filter(list => list.some(name => name === 'm1' || name === 'm2') && !list.some(moves) && !list.includes('stands'))).toEqual([])
  }
})
