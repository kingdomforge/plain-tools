import { expect, mock, test } from 'claude-code/testing'
import { CUBE_CSS, makeKit } from './cube'
import { MOMENTS, PLAY } from './visuals/index'

const PLUGIN = 'cube-buddy'
const VIEW = { view: {} } as const
const BACK = { plugin: PLUGIN, component: 'Backdrop', requestId: 'back', surface: 'desktop', props: { scene: 'cube-buddy', plugin: PLUGIN, glass: false } } as const
const BAND = { plugin: PLUGIN, component: 'AbovePrompt', requestId: 'band', props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 90, scroll: { offset: 0, bodyRows: 20 }, ...VIEW } } as const
const LINE = { plugin: PLUGIN, component: 'Spinner', requestId: 'line', surface: 'desktop', props: { word: 'Running a command', message: null, suffix: '…', mode: 'tool-use' }, ...VIEW } as const
const beside = (maxColumns: number) => ({ plugin: PLUGIN, component: 'BesidePrompt', requestId: 'site:beside-prompt', surface: 'desktop', props: { maxColumns, floatRows: 40, floatColumns: 200, isWorking: false, ...VIEW } })
const PANEL = { plugin: PLUGIN, component: 'Pane', requestId: 'cube-settings', props: { title: 'Cube settings', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, ...VIEW } } as const

// Stands for the app beneath the mod, with a clock the test can move.
function app(on: any, hasClock = true) {
  const kept = new Map<string, unknown>()
  const timers: (() => void)[] = []
  const world = { at: 1_000_000, kept, asked: [] as string[], opened: [] as unknown[], result: {} as Record<string, unknown>, tick: async () => { for (const go of timers.splice(0)) go(); await new Promise<void>(done => queueMicrotask(done)) } }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, e.value); return { value: undefined } })
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('theme.set', (_: any, e: any) => { world.asked.push(JSON.stringify(e)); return { value: { isDrawn: true } } })
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: `mcp__cube-buddy__${e.name}` } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.open', (_: any, e: any) => { world.opened.push(e); return { value: { isPlaced: true } } })
  if (hasClock) {
    on('clock.now', () => ({ value: world.at }))
    on('clock.every', () => new Promise(done => { timers.push(() => done({ value: undefined })) }))
    on('clock.after', () => ({ value: undefined }))
  }
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: world.result }))
  on('classic.Stop', () => ({}))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))

  return world
}
const start = ($: any) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const seen = async ($: any, what: any): Promise<string> => {
  const ui = await $.ui.mount(what)
  // Beside the chat the words under a desk are a drawing of their own.
  const svgs = await ui.findAll({ type: 'Svg' })
  const text = `${svgs[0]?.props?.alt ?? ''}\n${svgs.map((one: any) => one.props?.source ?? '').join('')}`
  await ui.unmount()

  return text
}

test('the cube rests, works, and cheers at the end', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { place: 'auto' }, off: [], words: [] })
  await start($)
  expect(await seen($, BACK)).toMatch(/^Resting/)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const working = await seen($, BACK)
  expect(working).toMatch(/…:/)
  expect(working).toMatch(/class="word"/)
  await $.turn.complete({ turnId: 't1', reason: 'answer', text: 'ok' })
  expect(await seen($, BACK)).toMatch(/^All done!/)
})

test('each background task gets a small cube until it finishes', async ($, on) => {
  const world = app(on)
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  world.result = { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b1' }
  await $.tool.call({ tool: 'Bash', command: 'long one', description: 'Make the video', run_in_background: true })
  world.result = { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b2' }
  await $.tool.call({ tool: 'Bash', command: 'long two', description: 'Check the files', run_in_background: true })
  await $.turn.complete({ turnId: 't1', reason: 'answer', text: 'ok' })
  const waiting = await seen($, BACK)
  expect(waiting).toMatch(/^Waiting…/)
  expect(waiting).toMatch(/<title>Make the video<\/title>/)
  expect(waiting).toMatch(/<title>Check the files<\/title>/)
  expect(waiting).toMatch(/2 still running/)
  await $.prompt.submit({ text: '<task-id>b1</task-id> done', origin: { kind: 'task-notification' } })
  expect(await seen($, BACK)).toMatch(/Make the video \(finished\)/)
})

test('a background task that Claude stops early leaves at once', async ($, on) => {
  const world = app(on)
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  world.result = { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b1' }
  await $.tool.call({ tool: 'Bash', command: 'long one', description: 'Make the video', run_in_background: true })
  world.result = { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b2' }
  await $.tool.call({ tool: 'Bash', command: 'long two', description: 'Check the files', run_in_background: true })
  world.result = { message: 'Successfully stopped task: b1', task_id: 'b1', task_type: 'local_bash' }
  await $.tool.call({ tool: 'TaskStop', task_id: 'b1' })
  await $.turn.complete({ turnId: 't1', reason: 'answer', text: 'ok' })
  const waiting = await seen($, BACK)
  expect(waiting).not.toMatch(/Make the video/)
  expect(waiting).toMatch(/<title>Check the files<\/title>/)
  expect(waiting).toMatch(/1 still running/)
})

test('the settings panel opens on every tab and saves a choice', async ($, on) => {
  const world = app(on)
  await start($)
  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANEL, surface })
    for (const name of ['Place', 'Behavior', 'Visuals', 'Words', 'My own', 'Look']) {
      await ui.press({ key: `tab-${name}` })
      expect(await ui.find({ type: 'Button', key: 'reset' })).toBeDefined()
    }
    await ui.select({ key: 'set-look', value: 'pixel' })
    await ui.unmount()
  }
  expect(JSON.stringify(world.kept.get('prefs'))).toMatch(/pixel/)
})

test('a new word is added and can be removed', async ($, on) => {
  const world = app(on)
  await start($)
  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'tab-Words' })
  await ui.input({ key: 'new-word', text: 'Moonbaking' })
  expect(JSON.stringify(world.kept.get('prefs'))).toMatch(/Moonbaking/)
  await ui.press({ key: 'drop-Moonbaking' })
  expect(JSON.stringify(world.kept.get('prefs'))).not.toMatch(/Moonbaking/)
  await ui.unmount()
})

test('the phone shows the cube above the message box, with its word', async ($, on) => {
  app(on)
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const ui = await $.ui.mount({ ...BAND, surface: 'mobile' })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /…$/ })).toBeDefined()
  await ui.unmount()
})

test('on the phone the cube stands in the chat, and above the box once that row is out of sight', async ($, on) => {
  app(on)
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const row = { plugin: PLUGIN, component: 'Placed', requestId: 'turn-t1', surface: 'mobile' }
  expect(await seen($, { ...row, props: { id: 'turn-t1', plugin: PLUGIN, onScreen: null } })).toMatch(/…:/)
  expect(await seen($, { ...BAND, surface: 'mobile' })).toMatch(/…/)
  expect(await seen($, { ...row, props: { id: 'turn-old', plugin: PLUGIN } })).toBe('\n')
})

test('every tool gets a visual that fits, and a word', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { place: 'auto' }, off: [], words: [] })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const fits: Record<string, RegExp> = { Read: /Reading notes\.md/, Write: /Writing notes\.md/, Bash: /Make the video/, WebSearch: /Searching for cats/, Skill: /Using magic/, mcp__x__y: /Using a tool/ }
  for (const [tool, step] of Object.entries(fits)) {
    world.result = {}
    await $.tool.call({ tool, command: 'secret-key-123', description: 'Make the video', file_path: 'C:\\Users\\YourName\\Private folder\\notes.md', content: 'x', query: 'cats', skill: 'a:magic' } as any)
    const drawn = await seen($, BACK)
    expect(drawn).toMatch(step)
    expect(drawn).toMatch(/…:/)
    expect(drawn).not.toMatch(/secret-key|Private folder/)
  }
})

test('little room beside the chat moves the cube above the message box', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { place: 'above' }, off: [], words: [] })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(await seen($, BACK)).not.toMatch(/class="word"/)
  expect(await seen($, { ...BAND, surface: 'desktop' })).toMatch(/…/)
})

test('hidden means hidden, and only one favorite is really one', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { place: 'off', lights: 'off', phone: 'off', meaning: 'one', favorite: 'magic' }, off: [], words: [] })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(await seen($, BACK)).not.toMatch(/class="word"/)
  expect(await seen($, { ...BAND, surface: 'desktop' })).toBe('\n')
  expect(await seen($, { ...BAND, surface: 'mobile' })).toBe('\n')
})

test('one visual can stand still while the rest moves', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { motion: 'all', meaning: 'one', favorite: 'magic' }, off: [], words: [] })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(await seen($, BACK)).not.toMatch(/animation:none!important/)
  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'tab-Visuals' })
  await ui.select({ key: 'motion-magic', value: 'still' })
  await ui.unmount()
  expect(await seen($, BACK)).toMatch(/\.m1,\.m2\{animation:none!important\}/)
})

test('Claude can make words for a kind of work, and change the look', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { place: 'auto' }, off: [], words: [] })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const answer = await $.tool.call({ tool: 'mcp__cube-buddy__cube', settings: { color: 'blue', look: 'rainbow' }, work_name: 'Baker', work_words: [{ step: 'reading', word: 'Recipe-sniffing', visual: 'cooking' }, { step: 'reading', word: 'Bad', visual: 'nope' }] } as any)
  expect(typeof (answer as any).result).toBe('string')
  expect(JSON.stringify(answer)).toMatch(/look=rainbow/)
  expect(JSON.stringify(answer)).toMatch(/word Bad/)
  const saved = JSON.stringify(world.kept.get('prefs'))
  expect(saved).toMatch(/Recipe-sniffing/)
  expect(saved).toMatch(/"color":"blue"/)
  expect(saved).not.toMatch(/rainbow|nope/)
  let hits = 0
  for (let at = 0; at < 30; at++) {
    await $.tool.call({ tool: 'Read', file_path: 'a.md' } as any)
    hits += /^Recipe-sniffing…/.test(await seen($, BACK)) ? 1 : 0
    await $.tool.call({ tool: 'Bash', command: 'x', description: 'y' } as any)
  }
  expect(hits > 8).toBe(true)
})

test('the color can follow the work', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', { choices: { color: 'work' }, off: [], words: [] })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  await $.tool.call({ tool: 'Read', file_path: 'a.md' } as any)
  expect(await seen($, BACK)).toMatch(/fill:#3b82f6/)
  await $.tool.call({ tool: 'Write', file_path: 'a.md', content: '' } as any)
  expect(await seen($, BACK)).toMatch(/fill:#22c55e/)
})

test('the working line keeps to words, since the app cuts off anything taller', async ($, on) => {
  app(on)
  const words: string[] = []
  on('ui.render', { component: 'Spinner' }, ($: any, e: any) => {
    words.push(e.props.word)

    return h($.ui.resolve(e).Text, {}, e.props.word)
  })
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(await seen($, LINE)).toBe('\n')
  expect(words.at(-1)).toMatch(/ · Running a command$/)
  expect(await seen($, BACK)).toMatch(/…:/)
})

test('in full screen a click on the button under the cube opens the settings', async ($, on) => {
  const world = app(on)
  await start($)
  const ui = await $.ui.mount(beside(101) as any)
  expect(await ui.find({ type: 'Text', text: 'Cube settings', in: 'settings' } as any)).toBeDefined()
  expect(world.opened.length).toBe(0)
  await (ui as any).pointer({ type: 'enter', x: 3, y: 0 })
  expect(world.opened.length).toBe(0)
  await (ui as any).pointer({ type: 'down', x: 3, y: 0, button: 'left' })
  expect(world.opened.length).toBe(1)
  await ui.unmount()
  const narrow = await $.ui.mount(beside(6) as any)
  expect(await narrow.find({ type: 'Client' })).toBeUndefined()
  await narrow.unmount()
})

test('the background stays plain, and the lights are only for people who turn them on', async ($, on) => {
  const { asked } = app(on)
  await start($)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(asked.length).toBe(1)
  expect(asked[0]).toMatch(/"glass":false/)
  expect(await seen($, BACK)).not.toMatch(/class="m1 light"/)
  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'tab-Place' })
  await ui.select({ key: 'set-lights', value: 'on' })
  await ui.unmount()
  expect(asked[1]).toMatch(/"opacity":0\.5/)
  expect(await seen($, BACK)).toMatch(/class="m1 light"/)
})

test('a cardboard cube takes the color the person picked', async ($, on) => {
  const world = app(on)
  const drawn: string[] = []
  for (const color of ['orange', 'brown', 'blue']) {
    world.kept.set('prefs', { choices: { look: 'card', color, place: 'beside', meaning: 'one', favorite: 'magic' }, off: [], words: [] })
    await start($)
    drawn.push(/height="62" rx="7" fill="(#\w+)"/.exec(await seen($, BACK))?.[1] ?? 'none')
  }
  expect(drawn).not.toContain('none')
  expect(new Set(drawn).size).toBe(3)
})

test('in full screen a hidden cube leaves a button that brings it back', async ($, on) => {
  const world = app(on)
  const hide = { choices: { place: 'off', color: 'blue' }, off: [], words: [] }
  world.kept.set('prefs', hide)
  await start($)
  expect(await seen($, BACK)).toMatch(/^Soft lights/)
  const wide = await $.ui.mount(beside(101) as any)
  expect(await wide.find({ type: 'Text', text: 'Show cube', in: 'settings' } as any)).toBeDefined()
  await (wide as any).pointer({ type: 'down', x: 3, y: 0, button: 'left' })
  await wide.unmount()
  expect(await seen($, BACK)).not.toMatch(/^Soft lights/)
  expect(JSON.stringify(world.kept.get('prefs'))).toMatch(/"place":"auto"/)
  expect(JSON.stringify(world.kept.get('prefs'))).toMatch(/"color":"blue"/)
})

test('in a small window a hidden cube leaves a button that brings it back', async ($, on) => {
  const world = app(on, false)
  const clock = mock.clock(on)
  world.kept.set('prefs', { choices: { place: 'off' }, off: [], words: [] })
  await start($)
  const gutter = await $.ui.mount(beside(6) as any)
  expect(await gutter.find({ type: 'Client' })).toBeUndefined()
  await gutter.unmount()
  await clock.advance(100)
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Svg' })).toBeUndefined()
  await band.press({ key: 'show' })
  await band.unmount()
  expect(JSON.stringify(world.kept.get('prefs'))).toMatch(/"place":"auto"/)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  expect(await seen($, { ...BAND, surface: 'desktop' })).toMatch(/…:/)
})

test('every visual moves the cube itself, and every moving part has a movement', () => {
  for (const one of [...PLAY, ...MOMENTS]) {
    for (const floor of [0, 4, 8]) {
      const art = one.draw(makeKit('card', '#f97316'), floor)
      const css = CUBE_CSS + one.css
      const parts = [...art.matchAll(/class="(m[12]) ([^"]*)"/g)].map(found => ({ kind: found[1], names: (found[2] ?? '').split(' ') }))
      const isMoved = (name: string) => new RegExp(`\\.${name}(?![\\w-])[^{}]*\\{[^}]*animation`).test(css)
      const still = parts.filter(part => !part.names.some(isMoved)).map(part => `${one.id}: ${part.names.join(' ')}`)

      expect(still).toEqual([])
      // Main movement also runs with "Mix": blinking eyes and at least two more parts.
      expect(parts.filter(part => part.kind === 'm1').length >= 3 || one.id === 'napping').toBe(true)
    }
  }
})

// A test starts with an empty chat memory, just as /clear leaves it.
const KEPT = { choices: { color: 'blue', look: 'pixel', size: 'large' }, off: ['cooking'], words: [{ word: 'Zooming', visual: 'moving' }] }
const colorShown = async ($: any): Promise<unknown> => {
  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  const picked = (await ui.find({ type: 'Select', key: 'set-color' }))?.props?.value
  await ui.unmount()

  return picked
}

test('the saved choices come back after /clear, /resume and /branch', async ($, on) => {
  const world = app(on)
  on('classic.SessionStart', () => ({}))
  for (const [source, color] of [['clear', 'blue'], ['resume', 'green'], ['fork', 'pink']] as const) {
    world.kept.set('prefs', { ...KEPT, choices: { ...KEPT.choices, color } })
    await $.classic.SessionStart({ source } as any)
    expect(await colorShown($)).toBe(color)
  }
})

test('after /clear, changing one setting keeps all the others', async ($, on) => {
  const world = app(on)
  on('classic.SessionStart', () => ({}))
  world.kept.set('prefs', KEPT)
  await $.classic.SessionStart({ source: 'clear' } as any)
  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.select({ key: 'set-size', value: 'small' })
  await ui.unmount()
  expect(world.kept.get('prefs')).toEqual({ ...KEPT, choices: { ...KEPT.choices, size: 'small' } })
})

test('with two chats open, one never undoes a change made in the other', async ($, on) => {
  const world = app(on)
  world.kept.set('prefs', KEPT)
  await start($)
  // The other chat saves green, then this one changes the size.
  world.kept.set('prefs', { ...KEPT, choices: { ...KEPT.choices, color: 'green' } })
  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.select({ key: 'set-size', value: 'small' })
  await ui.unmount()
  expect((world.kept.get('prefs') as any).choices).toEqual({ color: 'green', look: 'pixel', size: 'small' })
  // The other chat saves gold, then Claude changes the look here.
  world.kept.set('prefs', { ...KEPT, choices: { ...KEPT.choices, color: 'gold' } })
  await $.tool.call({ tool: 'mcp__cube-buddy__cube', settings: { look: 'card' } } as any)
  expect((world.kept.get('prefs') as any).choices).toEqual({ color: 'gold', look: 'card', size: 'large' })
})
