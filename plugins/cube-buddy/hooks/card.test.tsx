// THE CARD IN THE MOD: what a person sees and presses, with a stand-in for the
// app and for Git beneath.
import { expect, mock, test } from 'claude-code/testing'
import { oldCard } from './report/facts'
import { asText } from './report/parts'

const PLUGIN = 'cube-buddy'
const BAND = { plugin: PLUGIN, component: 'AbovePrompt', requestId: 'band', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 90, scroll: { offset: 0, bodyRows: 20 }, view: {} } } as const
const REPORT = { plugin: PLUGIN, component: 'Pane', requestId: 'cube-report', surface: 'desktop', props: { title: 'Work report', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const

const ROOT = 'C:/w'
type Git = { status: string[]; head: string; diff: string[]; files: Record<string, number>; isBroken?: boolean; hang?: boolean; isBlind?: boolean }

function app(on: any, choices: Record<string, string> = {}) {
  const clock = mock.clock(on, { now: 1_000_000 })
  const kept = new Map<string, unknown>([['prefs', { choices: { place: 'above', ...choices }, off: [], words: [] }]])
  const world = {
    clock, kept, copied: [] as string[], filled: [] as string[], sent: [] as string[], toasts: [] as string[], asked: [] as string[][],
    box: '', cwd: ROOT, ran: { result: {} } as Record<string, any>, during: undefined as undefined | (() => Promise<void>),
    git: { status: [], head: 'a1', diff: [], files: {} } as Git, limits: [] as number[],
    verdict: { decision: 'allow' } as Record<string, string>, isForgotten: false,
    // Folders that are there, what was asked about, and a disk that doesn't answer.
    dirs: new Set<string>(), looked: [] as string[], isSlow: false,
  }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  // An empty folder stands for an app that doesn’t say.
  on('session.cwd', () => (world.cwd === '' ? { deny: 'not now' } as any : { value: world.cwd }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, e.value); return { value: undefined } })
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('fs.stat', async (_: any, e: any) => {
    const path = String(e.path).replace(/\\/g, '/')
    const stamp = world.git.files[path]

    world.looked.push(path)
    if (world.isSlow) await world.clock.sleep(60_000)
    if (world.dirs.has(path.toLowerCase())) return { value: { kind: 'dir', size: 0, mtimeMs: 1, isLink: false } }

    // The app refuses a path that isn’t there; a blind one fails some other way.
    if (world.git.isBlind) return { deny: 'failed: EPERM' }
    if (stamp === undefined) return { deny: 'failed: ENOENT' }

    return { value: { kind: 'file', size: 1, mtimeMs: stamp, isLink: false } }
  })
  on('process.run', async (_: any, e: any) => {
    const argv: string[] = e.argv ?? e.command
    world.asked.push(argv)
    world.limits.push(e.init?.timeoutMs)
    if (world.git.hang) await world.clock.sleep(60_000)
    const out = world.git.isBroken ? undefined
      : argv.includes('rev-parse') ? `${ROOT}\n`
      : argv.includes('status') ? [`# branch.oid ${world.git.head}`, ...world.git.status].join('\0') + '\0'
      : argv.includes('diff') ? world.git.diff.join('\0') + '\0'
      : undefined

    return { value: { exitCode: out === undefined ? 128 : 0, stdout: out ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: `mcp__cube-buddy__${e.name}` } }))
  on('ui.toast', (_: any, e: any) => { world.toasts.push(e.text); return { value: undefined } })
  on('ui.log', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.copy', (_: any, e: any) => { world.copied.push(e.text); return { value: { isCopied: true } } })
  on('prompt.fill', (_: any, e: any) => { world.filled.push(e.text); return { isFilled: true } })
  on('prompt.read', () => ({ value: { text: world.box, cursor: world.box.length } }))
  on('prompt.submit', (_: any, e: any) => { world.sent.push(e.text); return { text: e.text } })
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.check', () => world.verdict)
  // What the app keeps for the chat; "forgotten" stands for a chat that lost it.
  on('state.get', async (_: any, e: any, next: any) => {
    const read = await next(e)

    return world.isForgotten && e.key === 'logs' ? { value: { ...read.value, value: [] } } : read
  })
  on('tool.call', async () => {
    const ran = world.ran
    await world.during?.()

    return ran
  })
  on('classic.Stop', () => ({}))

  return world
}
type World = ReturnType<typeof app>

const start = ($: any) => $.session.start({ cwd: ROOT, surface: 'desktop', isInteractive: true })
const ask = async ($: any, turnId: string, text = 'Do the thing') => {
  await $.prompt.submit({ text, origin: { kind: 'composer' } })
  await $.turn.start({ text, turnId })
}
const finish = ($: any, turnId: string, more = {}) => $.turn.complete({ turnId, reason: 'answer', answer: 'ok', isAborted: false, durationMs: 4000, ...more })
const call = async ($: any, world: World, input: Record<string, unknown>, ran: Record<string, unknown> = { result: {} }) => {
  world.ran = ran
  await $.tool.call(input as any)
}
const write = ($: any, world: World, file: string, more = {}) => call($, world, { tool: 'Write', file_path: `${ROOT}/${file}`, content: 'a' }, { result: { type: 'create', structuredPatch: [] }, ...more })
const bash = ($: any, world: World, command: string, more: Record<string, unknown> = {}, input: Record<string, unknown> = {}) =>
  call($, world, { tool: 'Bash', command, ...input }, { result: { stdout: '3 passed, 0 failed', stderr: '' }, ...more })
const failed = { isError: true, result: 'Exit code 1\n2 passed, 1 failed', text: 'Exit code 1\n2 passed, 1 failed' }

const nodes = async ($: any, what: any) => {
  const ui = await $.ui.mount(what)
  const all = [...await ui.findAll({ type: 'Text' }), ...await ui.findAll({ type: 'Button' })]
  await ui.unmount()

  return all as any[]
}
const words = async ($: any, what: any): Promise<string[]> => (await nodes($, what)).map(one => one.text || one.props?.label)
const dimmed = async ($: any, text: string) => (await nodes($, REPORT)).find(one => one.text === text)?.props?.dimColor
const colorOf = async ($: any, what: any, text: string) => (await nodes($, what)).find(one => one.text === text)?.props?.color
const press = async ($: any, what: any, key: string) => {
  const ui = await $.ui.mount(what)
  await ui.press({ key })
  await ui.unmount()
}
const copy = async ($: any, world: World) => {
  await press($, REPORT, 'copy')

  return world.copied.at(-1) ?? ''
}

// One job of one kind.
async function one($: any, world: World, turnId: string, steps: () => Promise<void>, more = {}) {
  await ask($, turnId)
  await steps()
  await finish($, turnId, more)
}

// ------------------------------------------------------------- the drawing ----

// Every box of a drawing, and every word or button label inside one.
const boxes = (node: any): any[] => (typeof node === 'object' && node !== null ? [...node.type === 'Box' ? [node] : [], ...[node.children ?? []].flat().flatMap(boxes)] : [])
const inside = (node: any): string[] => typeof node === 'string' ? [node] : typeof node !== 'object' || node === null ? []
  : [...node.props?.label === undefined ? [] : [node.props.label], ...[node.children ?? []].flat().flatMap(inside)]
const drawnTree = async ($: any, what: any) => {
  const ui = await $.ui.mount(what)
  const tree = await ui.drawn()
  await ui.unmount()

  return tree
}

test('each list of the card is one block: its title, then its own lines, set in', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await bash($, world, 'npm test', failed) })
  const all = boxes(await drawnTree($, REPORT))
  for (const [title, own, other] of [['? Not checked', 'changed file not looked at again', 'Not done'], ['✕ Not done', 'A check failed', 'Look at this yourself']] as const) {
    const block = all.find(box => inside([box.children ?? []].flat()[0]).join('') === title)
    expect(inside(block).join('|')).toContain(own)
    expect(inside(block).join('|')).not.toContain(other)
    const line = boxes(block).find(box => box.props?.paddingLeft === 2)
    expect(inside(line).join('|')).toContain(own)
  }
  // An empty list's words are faint, so they don't read as a finding.
  expect(await dimmed($, 'No check that the cube can see.')).toBe(true)
  expect(await dimmed($, 'A check failed and was not seen to pass after that')).not.toBe(true)
})

test('"and N more" under a long list is faint too', async ($, on) => {
  const world = app(on)
  await start($)
  // Five things to look at yourself, one more than a list shows.
  await one($, world, 't1', async () => {
    await write($, world, 'page.html')
    await write($, world, 'notes.md')
    await call($, world, { tool: 'mcp__mail__send', to: 'x' })
    await bash($, world, 'curl example.test', failed)
    world.during = async () => {
      world.verdict = { decision: 'deny', rule: 'Bash(rm:*)' }
      await $.tool.check({ tool: 'Bash', input: { command: 'rm x' }, tool_use_id: 'u1' })
      world.verdict = { decision: 'allow' }
    }
    await call($, world, { tool: 'Bash', tool_use_id: 'u1', command: 'rm x' }, { isError: true, result: 'refused', text: 'refused' })
    world.during = undefined
  })
  expect(await dimmed($, 'and 1 more')).toBe(true)
})

test('in a narrow window the sentence and the button go under the cube', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  // The row that holds the cube's picture.
  const besideCube = async (bodyColumns: number) => {
    const tree = await drawnTree($, { ...BAND, props: { ...BAND.props, bodyColumns } })
    const row = boxes(tree).find(box => [box.children ?? []].flat().some((one: any) => one?.type === 'Svg'))

    return { row: inside(row).join('|'), all: inside(tree).join('|') }
  }
  const narrow = await besideCube(49)
  expect(narrow.all).toContain('Some of it was not checked')
  expect(narrow.all).toContain('Is it really done?')
  expect(narrow.row).toContain('All done!')
  expect(narrow.row).not.toContain('Some of it was not checked')
  expect(narrow.row).not.toContain('Is it really done?')
  const wide = await besideCube(50)
  expect(wide.row).toContain('Some of it was not checked')
  expect(wide.row).toContain('Is it really done?')
})

test('the report’s cube cheers only when the card under it has nothing open', async ($, on) => {
  const world = app(on)
  await start($)
  const cube = async () => boxes(await drawnTree($, REPORT)).flatMap(box => [box.children ?? []].flat()).find((one: any) => one?.type === 'Svg')?.props.alt as string
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await bash($, world, 'npm test') })
  const cheering = await cube()
  await one($, world, 't2', () => write($, world, 'b.js'))
  const calm = await cube()
  expect(calm).not.toBe(cheering)
  await one($, world, 't3', async () => { await write($, world, 'c.js'); await bash($, world, 'npm test') })
  expect(await cube()).toBe(cheering)
})

test('with the card switched off, the report’s cube is as before', async ($, on) => {
  const world = app(on, { 'report:checks': 'off' })
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  const cube = boxes(await drawnTree($, REPORT)).flatMap(box => [box.children ?? []].flat()).find((one: any) => one?.type === 'Svg')
  await one($, world, 't2', async () => { await write($, world, 'b.js'); await bash($, world, 'npm test') })
  const clear = boxes(await drawnTree($, REPORT)).flatMap(box => [box.children ?? []].flat()).find((one: any) => one?.type === 'Svg')
  expect(cube?.props.alt).toBe(clear?.props.alt)
})

// ------------------------------------------------------ beside "All done!" ----

// ------------------------------------- what a beginner reads at a glance ----

// The pictures the band shows, and whether the cube in them cheers: a green
// tick, confetti or raised arms, and on the path a tick on each lantern.
const sources = (node: any): string[] => (typeof node !== 'object' || node === null ? [] : [...node.type === 'Svg' ? [node.props.source as string] : [], ...[node.children ?? []].flat().flatMap(sources)])
const picture = async ($: any): Promise<string> => sources(await drawnTree($, BAND)).join('')
const CHEERS = /class="m1 badge"|class="m1 party|class="m1 bit"|class="m1 hops"|M-4\.500 -37/g
const cheers = async ($: any): Promise<string[]> => [...new Set((await picture($)).match(CHEERS) ?? [])].sort()
const brokenJob = ($: any, world: World, turnId = 't1') => one($, world, turnId, async () => { await write($, world, 'a.js'); await bash($, world, 'npm test', failed) })

test('beside All done the cube cheers only without a warning', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await bash($, world, 'npm test') })
  expect(await cheers($)).toEqual(['class="m1 badge"', 'class="m1 party'])
  await brokenJob($, world, 't2')
  expect((await words($, BAND))).toContain('All done!')
  expect(await cheers($)).toEqual([])
  // It stays calm after the report was opened.
  await press($, BAND, 'report')
  expect(await cheers($)).toEqual([])
  // "Not checked" is no warning.
  await one($, world, 't3', () => write($, world, 'b.js'))
  expect(await cheers($)).toContain('class="m1 badge"')
})

test('with the card switched off the cube cheers as before', async ($, on) => {
  const world = app(on, { 'report:checks': 'off' })
  await start($)
  await brokenJob($, world)
  expect(await cheers($)).toContain('class="m1 badge"')
})

const list = (status: string) => ({ tool: 'mcp__ccd_turn__update_plan', items: ['Read the notes', 'Fix the bug'].map(content => ({ content, status })) })

test('at the end of the step path the cube cheers only without a warning', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await call($, world, list('pending')); await write($, world, 'a.js'); await bash($, world, 'npm test'); await call($, world, list('completed')) })
  expect((await words($, BAND)).join(' ')).toContain('All 2 steps are done')
  expect(await cheers($)).toEqual(['M-4.500 -37', 'class="m1 bit"', 'class="m1 hops"'])
  await one($, world, 't2', async () => { await call($, world, list('pending')); await write($, world, 'b.js'); await bash($, world, 'npm test', failed); await call($, world, list('completed')) })
  expect((await words($, BAND)).join(' ')).toContain('All 2 steps are done')
  expect(await picture($)).toContain('<title>Fix the bug (done)</title>')
  expect(await cheers($)).toEqual([])
})

test('an empty list is faint, heading and all, and says what the cube can’t see', async ($, on) => {
  const world = app(on)
  await start($)
  await brokenJob($, world)
  for (const empty of ['− Checked']) {
    expect(await dimmed($, empty)).toBe(true)
    expect(await colorOf($, REPORT, empty)).toBe(undefined)
  }
  expect(await colorOf($, REPORT, '✕ Not done')).toBe('error')
  expect(await dimmed($, '✕ Not done')).not.toBe(true)
  expect(await dimmed($, 'No check that the cube can see.')).toBe(true)
  await one($, world, 't2', async () => { await write($, world, 'b.js'); await bash($, world, 'npm test') })
  for (const empty of ['? Not checked', '✕ Not done']) {
    expect(await dimmed($, empty)).toBe(true)
    expect(await colorOf($, REPORT, empty)).toBe(undefined)
  }
  expect(await colorOf($, REPORT, '✓ Checked')).toBe('success')
  expect((await words($, REPORT)).filter(one => one === 'None that the cube can see.').length).toBeGreaterThan(1)
})

const heads = async ($: any, world: World) => {
  const told = JSON.stringify(await $.tool.call({ tool: 'mcp__cube-buddy__cube', report: true } as any))

  return [(await words($, REPORT)).join(' | '), await copy($, world), told]
}

test('a job with something not done is not headed Finished, in the panel, Copy and the tool', async ($, on) => {
  const world = app(on)
  await start($)
  await brokenJob($, world)
  for (const text of await heads($, world)) {
    expect(text).toContain('Not finished yet')
    expect(text).not.toContain('Finished')
  }
  // Only "not checked": it stays "Finished".
  await one($, world, 't2', () => write($, world, 'b.js'))
  for (const text of await heads($, world)) {
    expect(text).toContain('Finished')
    expect(text).not.toContain('Not finished yet')
  }
})

test('with the card switched off the head stays Finished', async ($, on) => {
  const world = app(on, { 'report:checks': 'off' })
  await start($)
  await brokenJob($, world)
  expect((await words($, REPORT)).join(' | ')).toContain('Finished')
})

// ------------------------------------------------------ the sentence itself  ----

test('a clean job says so beside All done, in no warning color, with the button', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await bash($, world, 'npm test') })
  const band = await words($, BAND)
  expect(band).toContain('All done!')
  expect(band).toContain('Nothing is left open that the cube can see')
  expect(band).toContain('Is it really done?')
  expect(await colorOf($, BAND, 'Nothing is left open that the cube can see')).not.toBe('warning')
})

test('"not checked" is said without the warning color', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  expect(await words($, BAND)).toContain('Some of it was not checked')
  expect(await colorOf($, BAND, 'Some of it was not checked')).not.toBe('warning')
})

test('"not done" and "stopped" are in the warning color', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => bash($, world, 'npm test', failed))
  expect(await colorOf($, BAND, 'Some of it is not done yet')).toBe('warning')
  await one($, world, 't2', () => write($, world, 'a.js'), { reason: 'aborted', isAborted: true })
  expect(await colorOf($, BAND, 'It stopped before it finished')).toBe('warning')
})

test('a question, or only notes, gets no card button, and the report says why', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => call($, world, { tool: 'Read', file_path: `${ROOT}/a.js` }))
  expect(await words($, BAND)).not.toContain('Is it really done?')
  expect(await words($, REPORT)).toContain('Nothing was changed, so there is nothing to check. The answer itself isn’t checked.')
  await one($, world, 't2', () => call($, world, { tool: 'Write', file_path: 'C:/Users/YourName/.claude/projects/x/agent-memory/m.md', content: 'a' }))
  expect(await words($, BAND)).not.toContain('Is it really done?')
  expect((await words($, REPORT)).join(' ')).toMatch(/Only Claude’s own notes or scratch files changed/)
})

test('the terminal and VS Code say the same in text', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  const terminal = (await words($, { ...BAND, surface: 'terminal' })).join(' ')
  expect(terminal).toContain('Some of it was not checked')
  expect(terminal).toContain('Is it really done? Type /cube report')
  for (const surface of ['terminal', 'vscode'] as const) {
    const report = (await words($, { ...REPORT, surface })).join(' ')
    for (const head of ['Is it really done?', 'Checked', 'Not checked', 'Not done', 'Look at this yourself', 'No test or check ran']) {
      expect(report).toContain(head)
    }
  }
})

test('someone who had "Please check" off sees no card, and the report off shows no button', async ($, on) => {
  const world = app(on, { 'report:checks': 'off' })
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  const band = await words($, BAND)
  expect(band).not.toContain('Is it really done?')
  expect(band).not.toContain('Some of it was not checked')
  expect(band).toContain('See work report')
  expect((await words($, REPORT)).join(' ')).not.toContain('Not checked')
  expect(await copy($, world)).not.toContain('Is it really done?')
})

test('the report switched off stays off', async ($, on) => {
  const world = app(on, { report: 'off' })
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  const band = await words($, BAND)
  expect(band).not.toContain('Is it really done?')
  expect(band).not.toContain('See work report')
})

// ------------------------------------------------------------------- Git ------

test('files that commands changed are named, also one that was already unsaved', async ($, on) => {
  const world = app(on)
  await start($)
  const record = (path: string) => `1 .M N... 100644 100644 100644 aaa aaa ${path}`
  world.git.status = [record('old.js'), record('same.js')]
  world.git.files = { 'C:/w/old.js': 1, 'C:/w/same.js': 1 }
  await one($, world, 't1', async () => {
    world.during = async () => {
      // The command writes a new file and changes the unsaved one again.
      world.git.status = [record('old.js'), record('same.js'), '? new.js']
      world.git.files = { 'C:/w/old.js': 2, 'C:/w/same.js': 1, 'C:/w/new.js': 5 }
    }
    await bash($, world, 'node gen.js')
  })
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('2 files changed while commands ran, not looked at since')
  expect(all).toContain('old.js, new.js. Someone else may have changed some.')
  expect(all).not.toContain('same.js')
  expect(all).not.toContain('may have changed files')
})

test('a commit made by a command is seen', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => {
    world.during = async () => { world.git.head = 'b2'; world.git.diff = ['done.js'] }
    world.git.files = { 'C:/w/done.js': 3 }
    await bash($, world, 'node save.js && git commit -qam x')
  })
  expect((await words($, REPORT)).join(' | ')).toContain('done.js. Someone else may have changed some.')
  expect(world.asked.some(argv => argv.includes('diff') && argv.includes('a1') && argv.includes('b2'))).toBe(true)
})

test('a deleted file is called deleted', async ($, on) => {
  const world = app(on)
  await start($)
  world.git.files = { 'C:/w/a.js': 1 }
  await one($, world, 't1', async () => {
    await bash($, world, 'npm test')
    world.during = async () => { world.git.status = ['1 .D N... 100644 100644 000000 aaa aaa a.js']; world.git.files = {} }
    await bash($, world, 'node clean.js')
  })
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('The last check ran before the last change')
  expect(all).toContain('a.js (deleted)')
})

test('without Git, or when it fails, the old line stays', async ($, on) => {
  const world = app(on)
  await start($)
  world.git.isBroken = true
  await one($, world, 't1', () => bash($, world, 'node gen.js', {}, { description: 'Make the pages' }))
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('1 command may have changed files')
  expect(all).toContain('The cube can’t see which files. Claude calls it: “Make the pages”.')
})

test('a command that only looks asks Git nothing', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await bash($, world, 'ls -la', { isReadOnly: true }); await bash($, world, 'git status', { isReadOnly: true }) })
  expect(world.asked).toEqual([])
})

test('Git is never waited for longer than 2 seconds, and a slow one leaves the old line', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1')
  world.git.hang = true
  let isBack = false
  const running = bash($, world, 'node gen.js').then(() => { isBack = true })
  // Half of the 1.5 second budget goes to the look before the command.
  await world.clock.advance(749)
  expect(isBack).toBe(false)
  await world.clock.advance(1)
  expect(isBack).toBe(true)
  await running
  await finish($, 't1')
  expect((await words($, REPORT)).join(' | ')).toContain('may have changed files')
})

test('Git that turns slow after the command is given up within the 2 seconds', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1')
  world.during = async () => { world.git.hang = true }
  let isBack = false
  const running = bash($, world, 'node gen.js').then(() => { isBack = true })
  await world.clock.advance(2000)
  expect(isBack).toBe(true)
  await running
})

test('a command is run with the time Git has left, never more', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => bash($, world, 'node gen.js'))
  expect(world.limits.length).toBeGreaterThan(0)
  expect(world.limits.every(ms => ms > 0 && ms <= 2000)).toBe(true)
})

// -------------------------------------------------------- refused steps -------

async function refused($: any, world: World, by: 'person' | 'rule') {
  await ask($, 't1')
  const input = { command: 'rm x', description: 'Remove the old file' }
  world.during = async () => {
    world.verdict = by === 'person' ? { decision: 'ask' } : { decision: 'deny', rule: 'Bash(rm:*)' }
    await $.tool.check({ tool: 'Bash', input, tool_use_id: 'u1', ...(by === 'person' ? { approver: 'host' } : {}) })
    world.verdict = { decision: 'allow' }
  }
  await call($, world, { tool: 'Bash', tool_use_id: 'u1', ...input }, { isError: true, result: 'refused', text: 'refused' })
  world.during = undefined
  await finish($, 't1')

  return (await words($, REPORT)).join(' | ')
}

test('a step the person refused is under Not done', async ($, on) => {
  const world = app(on)
  await start($)
  const all = await refused($, world, 'person')
  expect(all).toContain('You said no to 1 step')
  expect(all).toContain('Remove the old file')
  expect(all).not.toContain('blocked')
  expect(await words($, BAND)).toContain('Some of it is not done yet')
})

test('a step a safety rule blocked is for Claude to explain', async ($, on) => {
  const world = app(on)
  await start($)
  const all = await refused($, world, 'rule')
  expect(all).toContain('Ask Claude about 1 blocked step')
  expect(all).not.toContain('You said no')
})

// ----------------------------------------------------- the button -------------

test('the button fills the message box with the open lines and sends nothing', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await bash($, world, 'npm run lint', failed) })
  expect(await words($, REPORT)).toContain('Ask Claude to check the rest')
  const sent = world.sent.length
  await press($, REPORT, 'ask-rest')
  expect(world.filled.length).toBe(1)
  expect(world.filled[0]).toContain('Please check the rest of your last job')
  expect(world.filled[0]).toContain('npm lint')
  expect(world.filled[0]).toContain('a.js')
  expect(world.sent.length).toBe(sent)
})

test('the button never writes over words already in the box', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => write($, world, 'a.js'))
  world.box = 'my own words'
  await press($, REPORT, 'ask-rest')
  expect(world.filled).toEqual([])
  expect(world.toasts.join(' ')).toContain('message box')
})

test('no button when nothing is open, or while Claude works', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await bash($, world, 'npm test') })
  expect(await words($, REPORT)).not.toContain('Ask Claude to check the rest')
  await ask($, 't2')
  await write($, world, 'b.js')
  expect(await words($, REPORT)).not.toContain('Ask Claude to check the rest')
})

// ------------------------------------------------------- awkward moments ------

const notice = (id: string, status: string, code = 0) =>
  `<task-notification>\n<task-id>${id}</task-id>\n<status>${status}</status>\n<summary>Background command finished (exit code ${code})</summary>\n</task-notification>`
const inBack = ($: any, world: World) => call($, world, { tool: 'Bash', command: 'npm test', description: 'Run the tests', run_in_background: true },
  { result: { stdout: '', stderr: '', backgroundTaskId: 'b1' } })

test('a background check is still working until its result, and the woken job goes on in the same card', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await inBack($, world) })
  expect((await words($, REPORT)).join(' | ')).toContain('Claude calls it: “npm test”. No result yet.')
  const text = notice('b1', 'completed')
  await $.prompt.submit({ text, origin: { kind: 'task-notification' }, wait: false })
  await $.turn.start({ text, turnId: 't2' })
  await finish($, 't2')
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('Nothing is left open that the cube can see')
  expect(all).toContain('1 check ran and reported no error')
  expect(all).not.toContain('still working')
  expect(all).toContain('2 steps')
})

test('a background check that fails turns into Not done', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => inBack($, world))
  await $.prompt.submit({ text: notice('b1', 'failed', 1), origin: { kind: 'task-notification' }, wait: false })
  expect((await words($, REPORT)).join(' | ')).toContain('A check failed and was not seen to pass after that')
})

test('a task Claude stops is over, with no result', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await inBack($, world); await call($, world, { tool: 'TaskStop', task_id: 'b1' }, { result: { task_id: 'b1' } }) })
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('A check was stopped before it finished')
  expect(all).not.toContain('still working')
})

test('a result that comes after the next message still reaches the older card', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => inBack($, world))
  await one($, world, 't2', () => write($, world, 'b.js'))
  await $.prompt.submit({ text: notice('b1', 'completed'), origin: { kind: 'task-notification' }, wait: false })
  await press($, REPORT, 'older')
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('1 check ran and reported no error')
  expect(all).not.toContain('b.js')
})

test('two jobs in a row don’t mix', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'first.js'); await bash($, world, 'npm run lint', failed) })
  await one($, world, 't2', () => write($, world, 'second.js'))
  const newest = (await words($, REPORT)).join(' | ')
  expect(newest).toContain('second.js')
  expect(newest).not.toContain('first.js')
  expect(newest).not.toContain('A check failed')
  await press($, REPORT, 'older')
  const older = (await words($, REPORT)).join(' | ')
  expect(older).toContain('A check failed')
  expect(older).not.toContain('second.js')
})

test('a helper still running is "still working", and its test counts when it ends', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => {
    await write($, world, 'a.js')
    await call($, world, { tool: 'Agent', description: 'Run the tests', prompt: 'x', subagent_type: 'general-purpose' }, { result: { status: 'async_launched', agentId: 'h1' } })
  })
  expect((await words($, REPORT)).join(' | ')).toContain('Claude calls it: “Run the tests”. No result yet.')
  await $.turn.complete({ turnId: 'h', agentId: 'h1', reason: 'answer', answer: 'ok', isAborted: false, durationMs: 1 })
  await $.prompt.submit({ text: notice('h1', 'completed'), origin: { kind: 'task-notification' }, wait: false })
  expect((await words($, REPORT)).join(' | ')).not.toContain('No result yet.')
})

test('a job the cube woke into without its memory says it saw only part', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1')
  await write($, world, 'a.js')
  await finish($, 't1')
  world.isForgotten = true
  const text = notice('zz', 'completed')
  await $.prompt.submit({ text, origin: { kind: 'task-notification' }, wait: false })
  await $.turn.start({ text, turnId: 't2' })
  world.isForgotten = false
  await write($, world, 'c.js')
  await finish($, 't2')
  expect((await words($, REPORT)).join(' | ')).toContain('The cube didn’t see the whole job')
})

test('a report saved by 0.7.0 still opens, and is never called clear if anything changed', () => {
  const report: any = {
    id: 'x', asked: 'Old job', state: 'done', ms: 4000, steps: { write: 2 }, byHelpers: 0, problems: ['Visiting a page'], commands: ['Move the pictures'], outside: ['create event'],
    files: [{ path: 'C:/w/a.js', added: 1, removed: 0, isNew: true }],
  }
  const card = oldCard(report, [], true)
  const text = asText(report, { card, isAll: true } as any)
  for (const line of ['Is it really done?', 'This report is from an older cube', 'Move the pictures', 'Open and look: a.js', 'create event', 'Visiting a page']) {
    expect(text).toContain(line)
  }
  expect(card.level).toBe('notChecked')
  expect(oldCard({ ...report, state: 'stopped' }, [], false).level).toBe('stopped')
  expect(oldCard({ ...report, problems: [], commands: [], outside: [], files: [] }, [], false).isQuiet).toBe(true)
})

// -------------------------------------------- Copy, the tool and the limits ---

test('Copy and Claude’s own tool give every file, with the same facts as the panel', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { for (let i = 0; i < 9; i++) await write($, world, `f${i}.js`) })
  const panel = (await words($, REPORT)).join(' | ')
  expect(panel).toContain('f0.js, f1.js, f2.js and 6 more')
  const text = await copy($, world)
  expect(text).toContain('f0.js, f1.js, f2.js, f3.js, f4.js, f5.js, f6.js, f7.js, f8.js')
  const told = await $.tool.call({ tool: 'mcp__cube-buddy__cube', report: true } as any)
  const answer = JSON.stringify(told)
  for (const fact of ['Is it really done?', 'Some of it was not checked', 'No test or check ran', 'f0.js, f1.js, f2.js, f3.js, f4.js, f5.js, f6.js, f7.js, f8.js']) {
    expect(text).toContain(fact)
    expect(answer).toContain(fact)
  }
})

test('500 commands and 500 files in one job stay inside one drawing', { timeoutMs: 400_000 }, async ($, on) => {
  const world = app(on)
  // The job as it was last written down.
  let kept: any
  on('state.set', (_: any, e: any, next: any) => {
    if (e.key === 'logs') kept = e.value.value ?? e.value
    return next(e)
  })
  await start($)
  const deep = 'long-folder-name/'.repeat(10)
  await one($, world, 't1', async () => {
    for (let i = 0; i < 500; i++) {
      await write($, world, `${deep}file${i}.js`)
      // Every command commits five files of its own.
      world.during = async () => { world.git.head = `h${i}`; world.git.diff = [1, 2, 3, 4, 5].map(n => `${deep}made${i}-${n}.js`) }
      await bash($, world, `node step${i}.js ${'x'.repeat(500)}`, i % 2 ? failed : {}, { description: `Step number ${i} ${'y'.repeat(200)}` })
    }
  })
  const steps: any[] = kept.at(-1).steps
  const named = steps.flatMap(step => step.changed ?? [])
  expect(named.length).toBe(1000)
  // The first 200 commands fill the limit; the 300 after it keep no names.
  expect(steps.filter(step => step.git === 'seen').length).toBe(200)
  const drawn = (await words($, REPORT)).join('')
  expect(drawn).toContain('500 changed files not looked at again')
  expect(drawn).toContain('1000 files changed while commands ran')
  expect(drawn).toContain('300 commands may have changed files')
  expect(drawn.length).toBeLessThan(40_000)
  const text = await copy($, world)
  expect(text.length).toBeLessThan(131_072)
})

// ------------------------------------- every source of facts, when it is blind

const CLEAR = 'Nothing is left open that the cube can see'
// A job that changed a file and ran its test, then one more thing.
async function checkedThen($: any, world: World, more: () => Promise<unknown>): Promise<{ band: string; all: string }> {
  await one($, world, 't1', async () => {
    await write($, world, 'a.js')
    await bash($, world, 'npm test')
    await more()
  })

  return { band: (await words($, BAND)).join(' | '), all: (await words($, REPORT)).join(' | ') }
}

test('Git blind to a file it skips: the command stays open and the card is not clear', async ($, on) => {
  const world = app(on)
  await start($)
  // out.log is written and Git ignores it: the status stays as it was.
  const { band, all } = await checkedThen($, world, () => bash($, world, 'node write.js > out.log', {}, { description: 'Write the log' }))
  expect(all).toContain('1 command ran after the last check')
  expect(all).toContain('Your project’s files showed no change, but the cube can’t see everything. Claude calls it: “Write the log”.')
  expect(band).not.toContain(CLEAR)
  expect(all).not.toContain(CLEAR)
})

test('with only such a command and no check, the card still says no check ran', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', () => bash($, world, 'node write.js > out.log'))
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('No test or check ran')
  expect(all).toContain('1 command may have changed files')
  expect(all).not.toContain(CLEAR)
})

test('a file that can’t be looked at is no answer from Git, not an unchanged file', async ($, on) => {
  const world = app(on)
  await start($)
  world.git.status = ['1 .M N... 100644 100644 100644 aaa aaa b.js']
  world.git.files = { 'C:/w/b.js': 1 }
  const { all } = await checkedThen($, world, async () => {
    world.during = async () => { world.git.isBlind = true }
    await bash($, world, 'node write.js', {}, { description: 'Write again' })
  })
  expect(all).toContain('The cube can’t see which files. Claude calls it: “Write again”.')
  expect(all).not.toContain('showed no change')
  expect(all).not.toContain(CLEAR)
})

test('an app that doesn’t say the folder: the test counts as part only', async ($, on) => {
  const world = app(on)
  world.cwd = ''
  await start($)
  const { all } = await checkedThen($, world, async () => {})
  expect(all).toContain('The cube can’t tell if a full test ran after the last change')
  expect(all).not.toContain('No full test ran')
  expect(all).not.toContain(CLEAR)
})

test('a refusal the cube never heard of leaves a command open', async ($, on) => {
  const world = app(on)
  await start($)
  const { all } = await checkedThen($, world, async () => {
    world.ran = { isError: true, result: 'The user doesn’t want to proceed' } as any
    await bash($, world, 'rm old.txt', {}, { description: 'Remove the old file' }).catch(() => undefined)
  })
  expect(all).toContain('1 command ran after the last check')
  expect(all).not.toContain(CLEAR)
})

test('a background test whose end is never told stays still working', async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => { await write($, world, 'a.js'); await inBack($, world) })
  // Time passes and the app never says how it ended.
  await world.clock.advance(3_600_000)
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain('Claude calls it: “npm test”. No result yet.')
  expect((await words($, BAND)).join(' | ')).not.toContain(CLEAR)
  expect(all).not.toContain('check ran and reported no error')
})

test('a job of more steps than the cube keeps says it saw only part', { timeoutMs: 400_000 }, async ($, on) => {
  const world = app(on)
  await start($)
  await one($, world, 't1', async () => {
    await write($, world, 'first.js')
    for (let i = 0; i < 1500; i++) await call($, world, { tool: 'Read', file_path: `${ROOT}/r${i}.js` })
    await bash($, world, 'npm test')
  })
  expect((await words($, REPORT)).join(' | ')).toContain('The cube didn’t see the whole job')
})

// ------------------------------------------- the folders a command moves into --

const CANT_TELL = 'The cube can’t tell if a full test ran after the last change'
const NO_FULL = 'No full test ran after the last change'
// back/n.js changed, the shell stands in front, then this command.
const inFront = async ($: any, world: World, command: string) => {
  await start($)
  await one($, world, 't1', async () => {
    await write($, world, 'back/n.js')
    world.cwd = `${ROOT}/front`
    await bash($, world, command)
  })

  return (await words($, REPORT)).join(' | ')
}

test('"cd .. ; npm test" counts when the folder was there before the command', async ($, on) => {
  const world = app(on)
  world.dirs.add('c:/w')
  expect(await inFront($, world, 'cd .. ; npm test')).toContain(CLEAR)
})

test('a new line counts the same, and a quiet "cd" too', async ($, on) => {
  const world = app(on)
  world.dirs.add('c:/w')
  expect(await inFront($, world, 'cd .. 2>/dev/null\nnpm test')).toContain(CLEAR)
})

test('a folder that wasn’t there leaves "can’t tell", never "no full test"', async ($, on) => {
  const all = await inFront($, app(on), 'cd .. ; npm test')
  expect(all).toContain(CANT_TELL)
  expect(all).toContain('npm test (maybe only part)')
  expect(all).not.toContain(NO_FULL)
  expect(all).not.toContain(CLEAR)
})

test('a file where the folder should be is not a folder', async ($, on) => {
  const world = app(on)
  world.git.files['c:/w'] = 5
  expect(await inFront($, world, 'cd .. ; npm test')).toContain(CANT_TELL)
})

test('"cd .. & npm test" stays open although the folder is there', async ($, on) => {
  const world = app(on)
  world.dirs.add('c:/w')
  const all = await inFront($, world, 'cd .. & npm test')
  expect(all).toContain(CANT_TELL)
  expect(all).not.toContain(CLEAR)
})

test('a disk that doesn’t answer counts as not there, and Git gets no extra time', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1')
  world.dirs.add('c:/w/a')
  world.isSlow = true
  let isBack = false
  const running = bash($, world, 'cd /c/w/a; npm test').then(() => { isBack = true })
  // The look takes the half of the 1.5 second budget that is for before.
  await world.clock.advance(749)
  expect(isBack).toBe(false)
  await world.clock.advance(1)
  expect(isBack).toBe(true)
  await running
  await finish($, 't1')
  expect(world.asked.length).toBe(0)
  expect((await words($, REPORT)).join(' | ')).toContain('(maybe only part)')
})

const five = ['a', 'b', 'c', 'd'].map(one => `cd /c/w/${one}`)
for (const [name, cds, expected] of [
  ['five folders are looked at', [...five, 'cd /c/w'], CLEAR],
  ['a sixth folder is one too many', [...five, 'cd /c/w/e', 'cd /c/w'], CANT_TELL],
] as const) {
  test(name, async ($, on) => {
    const world = app(on)
    for (const one of ['c:/w', 'c:/w/a', 'c:/w/b', 'c:/w/c', 'c:/w/d', 'c:/w/e']) world.dirs.add(one)
    expect(await inFront($, world, `${cds.join('; ')}; npm test`)).toContain(expected)
  })
}

test('no folder is looked at for a command without a test, nor one a tidied path only seems to name', async ($, on) => {
  const world = app(on)
  // What "cd .." from "\\\\server\\share\\front" could be taken for, if the cube looked.
  for (const one of ['c:/w/a', '//server/share', '/server/share', 'c:/server/share']) world.dirs.add(one)
  await start($)
  await one($, world, 't1', async () => { await bash($, world, 'cd /c/w/a; ls'); await bash($, world, 'cd /tmp; npm test') })
  // The kit may report a folder with a "/" at the end.
  expect(world.looked.filter(path => path === 'c:/w/a' || /\/tmp\/?$/i.test(path))).toEqual([])
  await one($, world, 't2', async () => {
    await write($, world, 'back/n.js')
    world.cwd = '\\\\server\\share\\front'
    await bash($, world, 'cd ..; npm test')
  })
  expect(world.looked.filter(path => /server\/share\/?$/i.test(path))).toEqual([])
  expect((await words($, REPORT)).join(' | ')).toContain(CANT_TELL)
})

test('PowerShell "cd /c/..." reaches another folder: the card stays open', async ($, on) => {
  const world = app(on)
  world.dirs.add('c:/w/front')
  await start($)
  await one($, world, 't1', async () => {
    await write($, world, 'front/n1.js')
    await call($, world, { tool: 'PowerShell', command: 'cd "/c/w/front"; npm test' }, { result: { stdout: '3 passed, 0 failed', stderr: '' } })
  })
  const all = (await words($, REPORT)).join(' | ')
  expect(all).toContain(CANT_TELL)
  expect(all).not.toContain(CLEAR)
})
