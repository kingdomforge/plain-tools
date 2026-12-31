import { expect, test } from 'claude-code/testing'
import { fresh, oldCard, withOutcome } from './report/facts'
import { asText, PARTS } from './report/parts'

const PLUGIN = 'cube-buddy'
const REPORT = { plugin: PLUGIN, component: 'Pane', requestId: 'cube-report', surface: 'desktop', props: { title: 'Work report', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const
const PANEL = { ...REPORT, requestId: 'cube-settings', props: { ...REPORT.props, title: 'Cube settings' } } as const
const BAND = { plugin: PLUGIN, component: 'AbovePrompt', requestId: 'band', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 90, scroll: { offset: 0, bodyRows: 20 }, view: {} } } as const

// Stands for the app beneath the mod. `ran` is what the next step answers.
function app(on: any, choices: Record<string, string> = {}) {
  const kept = new Map<string, unknown>([['prefs', { choices: { place: 'above', ...choices }, off: [], words: [] }]])
  const world = { kept, opened: [] as string[], copied: [] as string[], ran: { result: {} } as Record<string, unknown> }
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
  on('ui.open', (_: any, e: any) => { world.opened.push(e.id); return { value: { isPlaced: true } } })
  on('ui.copy', (_: any, e: any) => { world.copied.push(e.text); return { value: { isCopied: true } } })
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => new Promise(() => undefined))
  on('clock.after', () => ({ value: undefined }))
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => world.ran)
  on('classic.Stop', () => ({}))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))

  return world
}
const start = ($: any) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const ask = async ($: any, turnId: string, text: string) => {
  await $.prompt.submit({ text, origin: { kind: 'composer' } })
  await $.turn.start({ text, turnId })
}
const finish = ($: any, turnId: string, more = {}) => $.turn.complete({ turnId, reason: 'answer', answer: 'ok', isAborted: false, durationMs: 240_000, ...more })
const words = async ($: any, what: any): Promise<string[]> => {
  const ui = await $.ui.mount(what)
  const all = [...await ui.findAll({ type: 'Text' }), ...await ui.findAll({ type: 'Button' })].map((one: any) => one.text || one.props?.label)
  await ui.unmount()

  return all
}
const press = async ($: any, what: any, key: string) => {
  const ui = await $.ui.mount(what)
  await ui.press({ key })
  await ui.unmount()
}

// One job where every number is known.
async function job($: any, world: any) {
  const run = async (input: Record<string, unknown>, ran: Record<string, unknown> = { result: {} }) => {
    world.ran = ran
    await $.tool.call(input as any)
  }
  const patch = (...lines: string[]) => ({ result: { filePath: 'x', originalFile: 'old', structuredPatch: [{ lines }] } })
  await run({ tool: 'Read', file_path: 'C:\\Users\\YourName\\Secret place\\script.md' })
  await run({ tool: 'Grep', pattern: 'x' })
  await run({ tool: 'Edit', file_path: 'C:\\Users\\YourName\\Secret place\\script.md', old_string: 'a', new_string: 'b' }, patch(' same', '+one', '+two', '-gone'))
  await run({ tool: 'Edit', file_path: 'C:\\Users\\YourName\\Secret place\\script.md', old_string: 'a', new_string: 'b' }, patch('+three'))
  await run({ tool: 'Write', file_path: 'C:\\Users\\YourName\\Secret place\\list.md', content: 'a\nb\nc\n' }, { result: { type: 'create', filePath: 'x', content: '', structuredPatch: [], originalFile: null } })
  await run({ tool: 'Write', file_path: 'C:\\Users\\YourName\\Temp\\try.md', content: 'a' }, { result: { type: 'create', filePath: 'x', content: '', structuredPatch: [], originalFile: null } })
  await run({ tool: 'Bash', command: 'ls secret-key-123', description: 'List the files' }, { result: { stdout: '', stderr: '', interrupted: false }, isReadOnly: true })
  await run({ tool: 'Bash', command: 'mv secret-key-123', description: 'Move the pictures' }, { result: { stdout: '', stderr: '', interrupted: false } })
  await run({ tool: 'WebFetch', url: 'https://www.example.com/a', prompt: 'x' }, { isError: true, result: 'no', text: 'no' })
  await run({ tool: 'mcp__Calendar__create_event', title: 'x' })
  await run({ tool: 'mcp__Calendar__list_events' }, { result: {}, isReadOnly: true })
  await run({ tool: 'mcp__ccd_turn__update_plan' })
  await run({ tool: 'ToolSearch', query: 'x' })
}

test('the report says exactly what Claude did', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1', 'Improve my script')
  await job($, world)
  expect(await words($, REPORT)).toContain('Still working')
  expect(await words($, BAND)).not.toContain('See work report')
  await finish($, 't1')
  const all = await words($, REPORT)
  for (const line of ['Finished', '11 steps in 4 min', 'You asked: Improve my script',
    'Reading files', 'Writing files', 'Running commands', 'Looking on the web', 'Using other tools',
    'script.md (changed)', '3 lines added, 1 removed', 'list.md (new)', '3 lines', 'try.md (new, temporary)', '1 line',
    // Everything "Please check" showed is on the card: the failed step, the command
    // that may have changed things (by name), and the connected tools.
    'Is it really done?', 'Ask Claude about 1 step that had an error', 'Visiting example.com. It may have found another way.',
    '1 command may have changed files', 'The cube can’t see which files. Claude calls it: “Move the pictures”.', '2 connected tools may have changed something outside your files', 'create event, list events']) {
    expect(all).toContain(line)
  }
  expect(all.join(' ')).not.toMatch(/secret-key|Secret place|update plan|by helpers/)
  // The numbers at the bars, biggest first.
  expect(all.filter(one => /^\d+$/.test(one))).toEqual(['4', '2', '2', '2', '1'])
})

test('the button opens the report, then goes away until the next job', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1', 'Improve my script')
  await job($, world)
  await finish($, 't1')
  const band = await words($, BAND)
  expect(band).toContain('Is it really done?')
  expect(band).toContain('11 steps in 4 min')
  await press($, BAND, 'report')
  expect(world.opened).toEqual(['cube-report'])
  expect(await words($, BAND)).not.toContain('See work report')
  expect(await words($, BAND)).toContain('Cube settings')
  await ask($, 't2', 'And now?')
  await job($, world)
  await finish($, 't2')
  expect(await words($, BAND)).toContain('Is it really done?')
})

test('a plain answer without any work shows no button', async ($, on) => {
  app(on)
  await start($)
  await ask($, 't1', 'Hello')
  await finish($, 't1')
  expect(await words($, BAND)).not.toContain('See work report')
  expect(await words($, BAND)).not.toContain('Is it really done?')
  expect(await words($, REPORT)).toContain('Nothing was changed, so there is nothing to check. The answer itself isn’t checked.')
})

test('a finished background task goes on in the same report', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1', 'Make the video')
  world.ran = { result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b1' } }
  await $.tool.call({ tool: 'Bash', command: 'x', description: 'Build the video', run_in_background: true } as any)
  await finish($, 't1')
  expect(await words($, REPORT)).toContain('1 task still working')
  await $.prompt.submit({ text: '<task-notification><task-id>b1</task-id></task-notification>', origin: { kind: 'task-notification' } } as any)
  await $.turn.start({ text: '<task-notification>b1</task-notification>', turnId: 't2' })
  world.ran = { result: {} }
  await $.tool.call({ tool: 'Read', file_path: 'a.md' } as any)
  await finish($, 't2', { durationMs: 60_000 })
  const all = await words($, REPORT)
  expect(all).toContain('You asked: Make the video')
  expect(all).toContain('2 steps in 5 min')
  expect(all).not.toContain('1 task still working')
  expect(all).not.toContain('Older')
})

test('older reports stay, up to ten', async ($, on) => {
  const world = app(on)
  await start($)
  for (let at = 1; at <= 12; at++) {
    await ask($, `t${at}`, `Job ${at}`)
    await $.tool.call({ tool: 'Read', file_path: 'a.md' } as any)
    await finish($, `t${at}`)
  }
  expect(await words($, REPORT)).toContain('You asked: Job 12')
  for (let at = 0; at < 9; at++) await press($, REPORT, 'older')
  const oldest = await words($, REPORT)
  expect(oldest).toContain('You asked: Job 3')
  expect(oldest).not.toContain('Older')
  for (let at = 0; at < 9; at++) await press($, REPORT, 'newer')
  expect(await words($, REPORT)).toContain('You asked: Job 12')
  expect(world.opened).toEqual([])
})

test('every part can be hidden, and off means off', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1', 'Improve my script')
  await job($, world)
  await finish($, 't1')
  await press($, PANEL, 'tab-Report')
  // The token parts have their own tests in tokens.test.tsx.
  for (const part of PARTS.filter(one => !['tokens', 'tips', 'safe'].includes(one.id))) {
    expect(await words($, REPORT)).toContain(part.title)
    const ui = await $.ui.mount(PANEL)
    await ui.select({ key: `set-report:${part.id}`, value: 'off' })
    await ui.unmount()
    expect(await words($, REPORT)).not.toContain(part.title)
  }
  const ui = await $.ui.mount(PANEL)
  await ui.select({ key: 'set-report', value: 'off' })
  await ui.unmount()
  const band = await words($, BAND)
  expect(band).not.toContain('See work report')
  expect(band).not.toContain('11 steps in 4 min')
  expect(band).toContain('All done!')
})

test('a job that was stopped or broke off says so', async ($, on) => {
  const world = app(on)
  await start($)
  await ask($, 't1', 'Improve my script')
  await job($, world)
  await finish($, 't1', { reason: 'aborted', isAborted: true })
  expect(await words($, REPORT)).toContain('You stopped Claude before it finished')
  await ask($, 't2', 'Again')
  await finish($, 't2', { reason: 'error' })
  expect(await words($, REPORT)).toContain('Claude ended with an error')
})

test('it can open by itself, and only when something may have changed', async ($, on) => {
  const world = app(on, { report: 'open', reportFrom: 'changed' })
  await start($)
  await ask($, 't1', 'Look')
  world.ran = { result: {} }
  await $.tool.call({ tool: 'Read', file_path: 'a.md' } as any)
  await finish($, 't1')
  expect(world.opened).toEqual([])
  await ask($, 't2', 'Improve my script')
  await job($, world)
  await finish($, 't2')
  expect(world.opened).toEqual(['cube-report'])
})

test('Copy and Claude give the same report as the panel', async ($, on) => {
  const world = app(on, { reportNotes: 'on' })
  await start($)
  await ask($, 't1', 'Improve my script')
  await job($, world)
  await finish($, 't1')
  expect(await words($, REPORT)).toContain('Opening or searching files. This changes nothing.')
  await press($, REPORT, 'copy')
  const text = world.copied[0] ?? ''
  expect(text).toMatch(/^Work report\nYou asked: Improve my script\nFinished: 11 steps in 4 min\n\nIs it really done\?\nSome of it was not checked\nChecked:\n- No check that the cube can see\.\nNot checked:\n/)
  expect(text).toMatch(/\n\nWhat Claude did\n- Writing files: 4\. Making/)
  expect(text).toMatch(/- script\.md \(changed\): 3 lines added, 1 removed\n/)
  expect(text).not.toMatch(/\.\.|undefined|secret-key|Secret place/)
  await ask($, 't2', 'Show my work report')
  const answer = await $.tool.call({ tool: 'mcp__cube-buddy__cube', report: true } as any)
  // Only "safe to clear" is left out: a new message makes it old.
  expect(text).toMatch(/\n\nSafe to clear this chat\?\n- Not yet\. Save first: ask Claude/)
  expect((answer as any).result).toBe(text.replace(/\n\nSafe to clear[\s\S]*?(?=\n\n|$)/, ''))
})

// The app sets "only looked" itself, so a pretend app can't: this asks the count directly.
test('steps that only looked are not called changes', () => {
  const bash = (description: string) => ({ command: 'secret-key-123', description })
  let report = { ...fresh('t1', 'Tidy up'), state: 'done' as const, ms: 5000, steps: { command: 2, tool: 2 }, byHelpers: 1 }
  report = withOutcome(report, 'Bash', bash('List the files'), { result: {}, isReadOnly: true }) as typeof report
  report = withOutcome(report, 'mcp__Calendar__list_events', {}, { result: {}, isReadOnly: true }) as typeof report
  const none = { running: [], explains: false }
  expect(asText(report, none)).toMatch(/4 steps in 5 sec, 1 step by helpers/)
  const card = (was: typeof report) => ({ ...none, card: oldCard(was, [], true) })
  expect(asText(report, card(report))).toMatch(/Is it really done\?\nNothing was changed, so there is nothing to check\..*\n\nWhat Claude did[\s\S]*What changed\n- No files\./)
  report = withOutcome(report, 'PowerShell', bash('Move the pictures'), { result: {} }) as typeof report
  report = withOutcome(report, 'mcp__Calendar__create_event', {}, { result: {} }) as typeof report
  const text = asText(report, card(report))
  expect(text).toMatch(/1 command may have changed files\. Move the pictures\n/)
  expect(text).toMatch(/1 connected tool may have changed something outside your files\. create event\n/)
  expect(text).toMatch(/No files that the cube could see\./)
  expect(text).not.toMatch(/List the files|list events|secret-key/)
  // Seen in the real app: a command without a name.
  const quiet = (was: typeof report) => withOutcome(was, 'Bash', { command: 'secret-key-123' }, { result: {} }) as typeof report
  // The names and the "had no name" words are now worked out from the job's
  // steps: see card.test.tsx. An older report still counts every command.
  expect(asText(quiet(report), card(quiet(report)))).toMatch(/2 commands may have changed files\. Move the pictures\n/)
})
