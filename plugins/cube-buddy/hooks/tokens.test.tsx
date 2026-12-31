import { expect, mock, test } from 'claude-code/testing'
import type { Chat, Habits, Report } from '../types'
import { NO_HABITS } from './memory'
import { fresh } from './report/facts'
import { TIPS, tipsFor } from './tokens/tips'
import { about, exact, timeOf, whenOf } from './tokens/words'

const PLUGIN = 'cube-buddy'
const REPORT = { plugin: PLUGIN, component: 'Pane', requestId: 'cube-report', surface: 'desktop', props: { title: 'Work report', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const
const PANEL = { ...REPORT, requestId: 'cube-settings', props: { ...REPORT.props, title: 'Cube settings' } } as const
const BAND = { plugin: PLUGIN, component: 'AbovePrompt', requestId: 'band', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 90, scroll: { offset: 0, bodyRows: 20 }, view: {} } } as const
const NOW = new Date(2026, 11, 24, 14, 0).getTime()
const HOUR = 3_600_000
const GIT = { vcs: 'git', root: 'C:/Users/YourName/Work', mainRoot: 'C:/Users/YourName/Work', revision: 'abc', branch: 'main', defaultBranch: 'main', remote: null }

// Stands for the app beneath the mod. `usage` is what the app says about the chat.
function app(on: any, choices: Record<string, string> = {}, kept = new Map<string, unknown>()) {
  if (!kept.has('prefs')) kept.set('prefs', { choices: { place: 'above', ...choices }, off: [], words: [] })
  const clock = mock.clock(on)
  const world = {
    kept, clock, chat: 'one', box: '', filled: [] as string[], toasts: [] as string[], copied: [] as string[], canFill: true,
    copy: GIT as unknown, changes: [] as unknown[], unknown: undefined as string | undefined,
    asked: null as Record<string, unknown> | null, memory: [] as unknown[], tools: 0, room: 1_000_000,
    usage: { startedAt: 0, context: { tokens: 20_000, window: 1_000_000 }, rateLimits: [] as unknown[], promptCache: undefined as unknown },
  }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('session.id', () => ({ value: world.chat }))
  on('session.usage', (_: any, e: any) => ({ value: { ...world.usage, context: { ...world.usage.context, ...(e.breakdown === undefined ? {} : { breakdown: { rawMaxTokens: world.room,
    memoryFiles: world.memory, categories: [{ id: 'mcp_tools', kind: 'used', tokens: world.tools }, { id: 'mcp_tools_deferred', kind: 'deferred', tokens: 999_999 }],
  } }) } } }))
  on('session.measure', () => ({}))
  on('session.cwd', () => ({ value: 'C:\\Users\\YourName\\Work' }))
  on('vcs.detect', () => world.copy as any)
  on('vcs.status', () => (world.unknown === undefined ? { changes: world.changes, unpublished: 0 } : { unknown: world.unknown }) as any)
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, JSON.parse(JSON.stringify(e.value))); return { value: undefined } })
  on('store.delete', (_: any, e: any) => { kept.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...kept.keys()] }))
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: `mcp__cube-buddy__${e.name}` } }))
  on('ui.toast', (_: any, e: any) => { world.toasts.push(e.text); return { value: undefined } })
  on('ui.log', (_: any, e: any) => { world.toasts.push(`LOG ${e.text}`); return { value: undefined } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.copy', (_: any, e: any) => { world.copied.push(e.text); return { value: { isCopied: true } } })
  on('prompt.read', () => ({ value: { text: world.box, cursor: 0 } }))
  on('prompt.fill', (_: any, e: any) => {
    if (world.canFill) { world.filled.push(e.text); world.box = e.text }
    return world.canFill ? { isFilled: true } : { isFilled: false, refusal: 'no_composer' }
  })
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) {
    yield { kind: 'text', index: 0, text: 'ok' }
    return { turnId: e.turnId, index: e.index, answer: 'ok', toolUses: [], stopReason: 'end_turn', usage: world.asked }
  })
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_: any, e: any) => ({ result: e.tool === 'Write' ? { type: 'create', filePath: e.file_path } : {} }))
  on('classic.Stop', () => ({}))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))

  return world
}
const start = async ($: any, world: any) => {
  await world.clock.set(NOW)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
}
const used = (fresh: number, saved: number, reread: number, written: number, model = 'claude-sonnet-5-6') =>
  ({ input_tokens: fresh, cache_creation_input_tokens: saved, cache_read_input_tokens: reread, output_tokens: written, model })
const step = async ($: any, world: any, usage: unknown, more = {}) => {
  world.asked = usage
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'claude-sonnet-5-6', messageCount: 1, ...more })
  let piece = await stream.next()
  while (piece.done !== true) piece = await stream.next()

  return piece.value
}
const begin = async ($: any, id: string) => {
  await $.prompt.submit({ text: 'secret question', origin: { kind: 'composer' } })
  await $.turn.start({ text: 'secret question', turnId: id })
}
const finish = ($: any, id: string) => $.turn.complete({ turnId: id, reason: 'answer', answer: 'ok', isAborted: false, durationMs: 60_000 })
const job = async ($: any, world: any, id: string, usage: unknown = used(10, 0, 100, 50), more = {}) => {
  await begin($, id)
  await step($, world, usage, more)
  await finish($, id)
}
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
const choose = async ($: any, key: string, value: string) => {
  await press($, PANEL, 'tab-Tokens')
  const ui = await $.ui.mount(PANEL)
  // On the computer it is a card to press, elsewhere a menu.
  if (await ui.find({ type: 'Select', key: `set-${key}` })) {
    await ui.select({ key: `set-${key}`, value })
  } else if (await ui.find({ type: 'Button', key: `set-${key}:${value}` })) {
    await ui.press({ key: `set-${key}:${value}` })
  } else if (((await ui.find({ type: 'Button', key: `set-${key}` }))?.props as any).label.endsWith('On') !== (value === 'on')) {
    await ui.press({ key: `set-${key}` })
  }
  await ui.unmount()
}

test('numbers and times read like plain words', () => {
  expect([0, 950, 1250, 9331, 14_054, 335_211, 999_600, 1_000_000, 2_941_528].map(about)).toEqual(['0', '950', '1,300', '9,300', '14,000', '335,000', '1 million', '1 million', '2.9 million'])
  expect(exact(2_941_528)).toBe('2,941,528')
  expect(timeOf(NOW + HOUR, NOW)).toMatch(/^3:00\sPM$/)
  expect(whenOf(NOW + HOUR, NOW)).toMatch(/^at 3:00\sPM$/)
  expect(whenOf(NOW + 23 * HOUR, NOW)).toMatch(/^on Friday at 1:00\sPM$/)
  expect(whenOf(NOW + 7 * 24 * HOUR, NOW)).toMatch(/^on Thursday, Dec 31 at 2:00\sPM$/)
})

test('the report adds up what each request used, helpers included', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  const passed = await step($, world, used(20, 14_000, 1_000_000, 9000))
  expect(passed.answer).toBe('ok')
  await step($, world, used(5, 30, 1_941_000, 300))
  await step($, world, used(1000, 0, 0, 31), { agentId: 'helper' })
  await step($, world, null)
  world.usage = { startedAt: 0, context: { tokens: 335_211, window: 1_000_000 }, rateLimits: [{ kind: 'seven_day', percentUsed: 61.5, resetsAt: new Date(NOW + 23 * HOUR).toISOString() }], promptCache: { isWarm: true, expiresAt: NOW + HOUR, ttl: '1h', recacheTokens: 335_000 } }
  await finish($, 't1')
  const simple = await words($, REPORT)
  for (const line of ['Tokens used', 'Claude read 3 million tokens and wrote 9,300', '99% of the reading was reused from earlier steps, at a much lower rate.',
    'How full this chat is', '335,000 of 1 million', 'Weekly limit of your plan', '62% used', 'This chat is still fresh', 'Show numbers']) {
    expect(simple).toContain(line)
  }
  expect(simple.join('|')).toMatch(/Starts over on Friday at 1:00\sPM\./)
  expect(simple.join('|')).toMatch(/until 3:00\sPM/)
  expect(simple).not.toContain('Cache read')
  await press($, REPORT, 'numbers')
  const all = await words($, REPORT)
  for (const line of ['1,025', '14,030', '2,941,000', '9,331', '2,965,386', '1,031', '3', 'Hide numbers', 'All your chats, last 7 days', '1 job in 1 chat since the cube started counting.']) {
    expect(all).toContain(line)
  }
})

// Seen in the real app: a model with room for 1 million, in a chat that holds 400,000.
test('how full a chat is counts what the app lets it hold', async ($, on) => {
  const world = app(on)
  world.room = 400_000
  await start($, world)
  world.usage.context.tokens = 325_295
  await job($, world, 't1')
  const all = await words($, REPORT)
  expect(all).toContain('325,000 of 400,000')
  // Not every plan has a 5-hour limit: the cube only shows what the app reports.
  expect(all.join('|')).not.toMatch(/5-hour|limit of your plan/)
})

test('the table can stay open, and both parts can be hidden', async ($, on) => {
  const world = app(on, { numbers: 'open' })
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  expect(await words($, REPORT)).toContain('Cache read')
  expect(await words($, REPORT)).not.toContain('Hide numbers')
  expect(await words($, REPORT)).toContain('Ways to save')
  await press($, PANEL, 'tab-Report')
  for (const [id, title] of [['tokens', 'Tokens used'], ['tips', 'Ways to save']]) {
    const ui = await $.ui.mount(PANEL)
    await ui.select({ key: `set-report:${id}`, value: 'off' })
    await ui.unmount()
    expect(await words($, REPORT)).not.toContain(title)
  }
})

const chat: Chat = { used: 20_000, window: 1_000_000, limits: [], freshUntil: NOW + HOUR, redo: 20_000 }
const find = (more: { chat?: Partial<Chat>; habits?: Partial<Habits>; off?: string }, report?: Report) =>
  tipsFor({ isSaved: false, chat: { ...chat, ...more.chat }, habits: { ...NO_HABITS, ...more.habits }, now: NOW, isOn: id => id !== more.off }, report).map(one => one.tip.id)

test('each tip shows when it should, and only then', () => {
  expect(find({})).toEqual([])
  expect(find({ chat: { used: 149_999 } })).toEqual([])
  expect(find({ chat: { used: 150_000 } })).toEqual(['long'])
  expect(find({ chat: { used: 150_000 }, off: 'long' })).toEqual([])
  // After a long break, shrinking is the wrong advice: only the break tip stays.
  expect(find({ chat: { used: 300_000, redo: 300_000, freshUntil: NOW - 1 } })).toEqual(['break'])
  expect(find({ chat: { used: 30_000, redo: 30_000, freshUntil: NOW - 1 } })).toEqual([])
  const limit = (percent: number, resetsAt = NOW + HOUR) => ({ chat: { limits: [{ kind: 'five_hour', percent: 10, resetsAt }, { kind: 'seven_day', percent, resetsAt }] } })
  expect(find(limit(79.9))).toEqual([])
  expect(find(limit(80))).toEqual(['limit'])
  expect(find(limit(95, NOW - 1))).toEqual([])
  expect(find({ habits: { small: 7, last: 20 } })).toEqual([])
  expect(find({ habits: { small: 8, last: 20 } })).toEqual(['small'])
  const setup = (instructions: number, tools: number) => ({ chat: { setup: { window: 1_000_000, room: 1_000_000, instructions, longest: 'CLAUDE.md', longestTokens: instructions, tools } } })
  expect(find(setup(4999, 9999))).toEqual([])
  expect(find(setup(5000, 0))).toEqual(['setup'])
  expect(find(setup(0, 10_000))).toEqual(['setup'])
  const looked = { ...fresh('t', 'x'), state: 'done' as const, steps: { reading: 15 } }
  const file = { path: 'a.md', isNew: false, plus: 1, minus: 0 }
  expect(find({}, looked)).toEqual(['search'])
  expect(find({}, { ...looked, steps: { reading: 14 } })).toEqual([])
  expect(find({}, { ...looked, state: 'working' })).toEqual([])
  expect(find({}, { ...looked, files: [file, { ...file, path: 'b.md' }] })).toEqual([])
  expect(TIPS.map(one => one.id).sort()).toEqual(['break', 'limit', 'long', 'search', 'setup', 'small'])
})

test('a tip button fills the message box, and never wipes or sends anything', async ($, on) => {
  const world = app(on, { nudge: 'off' })
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  world.box = 'my half-written message'
  await press($, REPORT, 'do-compact')
  expect(world.filled).toEqual([])
  expect(world.box).toBe('my half-written message')
  expect(world.toasts.at(-1)).toMatch(/^Your message box has text in it/)
  world.box = ''
  await press($, REPORT, 'do-compact')
  expect(world.filled).toEqual(['/compact'])
  expect(world.toasts.at(-1)).toMatch(/Press Enter/)
  world.box = ''
  world.canFill = false
  await press($, REPORT, 'do-clear')
  expect(world.toasts.at(-1)).toBe('Type /clear in the message box, then press Enter.')
})

const LONG = 'Tip: This chat is long: Claude goes over about 200,000 tokens at every step.'
test('one nudge in a chat, and it goes away', async ($, on) => {
  const world = app(on)
  await start($, world)
  await job($, world, 't0')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  expect(await words($, BAND)).toContain(LONG)
  expect(await words($, BAND)).toContain('Shrink this chat')
  expect(await words($, { ...BAND, props: { ...BAND.props, bodyColumns: 45 } })).toContain(LONG)
  await press($, BAND, 'not-now')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
  await job($, world, 't2')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
  // The report still has the tip.
  expect((await words($, REPORT)).join('|')).toMatch(/This chat is long/)
})

test('a used button ends the nudge', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  await press($, BAND, 'do-clear')
  expect(world.filled).toEqual(['/clear'])
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
})

// A test starts with an empty chat memory, just as /clear and /resume leave it.
test('the same chat stays quiet after /resume, a new one may speak', async ($, on) => {
  const world = app(on, {}, new Map<string, unknown>([['chat:one', { at: NOW, isNudged: true, jobs: [] }]]))
  on('classic.SessionStart', () => ({}))
  await start($, world)
  world.usage.context.tokens = 200_000
  await $.classic.SessionStart({ source: 'resume' } as any)
  await job($, world, 't1')
  expect((await words($, REPORT)).join('|')).toMatch(/This chat is long/)
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
})

test('the nudge can be switched off', async ($, on) => {
  const world = app(on, { nudge: 'off' })
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
  await choose($, 'nudge', 'on')
  await job($, world, 't2')
  expect(await words($, BAND)).toContain(LONG)
  await begin($, 't3')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
})

test('a finished background task leaves the tip on the screen', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  expect(await words($, BAND)).toContain(LONG)
  await $.prompt.submit({ text: '<task-notification><task-id>b1</task-id></task-notification>', origin: { kind: 'task-notification' } } as any)
  await $.turn.start({ text: '<task-notification>b1</task-notification>', turnId: 't2' })
  await finish($, 't2')
  expect(await words($, BAND)).toContain(LONG)
  await begin($, 't3')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
})

test('after a long break the tip waits for the person, with the right advice', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage = { startedAt: 0, context: { tokens: 200_000, window: 1_000_000 }, rateLimits: [], promptCache: { isWarm: true, expiresAt: NOW + HOUR, ttl: '1h', recacheTokens: 200_000 } }
  await job($, world, 't1')
  expect(await words($, BAND)).toContain(LONG)
  await world.clock.advance(HOUR / 2)
  expect(await words($, BAND)).toContain(LONG)
  await world.clock.advance(HOUR)
  const band = await words($, BAND)
  expect(band).toContain('Tip: After this break, your next message makes Claude read about 200,000 tokens again.')
  expect(band).toContain('Start fresh')
  expect(band).not.toContain('Shrink this chat')
  expect(await words($, REPORT)).toContain('This chat is no longer fresh')
})

test('a plan limit is told once, not again in every chat', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage.rateLimits = [{ kind: 'seven_day', percentUsed: 95.2, resetsAt: new Date(NOW + 23 * HOUR).toISOString() }]
  await job($, world, 't1')
  expect((await words($, BAND)).join('|')).toMatch(/Tip: You have used 95% of your weekly limit\.\|It starts over on Friday at 1:00\sPM\./)
  world.chat = 'two'
  await press($, BAND, 'not-now')
  const other = [...world.kept].find(([key]) => key === 'toldLimits')
  expect((other?.[1] as string[]).length).toBe(1)
})

test('another chat stays quiet about the same limit', async ($, on) => {
  const mark = `seven_day:${Math.round((NOW + 23 * HOUR) / HOUR)}`
  const world = app(on, {}, new Map<string, unknown>([['toldLimits', [mark]]]))
  await start($, world)
  world.usage.rateLimits = [{ kind: 'seven_day', percentUsed: 95.2, resetsAt: new Date(NOW + 23 * HOUR).toISOString() }]
  await job($, world, 't1')
  expect((await words($, BAND)).join('|')).not.toMatch(/Tip:/)
  expect((await words($, REPORT)).join('|')).toMatch(/You have used 95% of your weekly limit/)
})

test('it learns from all chats, and keeps numbers only', async ($, on) => {
  const strong = (id: string, at: number) => ({ id, at, model: 'claude-opus-5-6', effort: 'high', steps: 0, changed: 0, tokens: { requests: 1, fresh: 1, saved: 0, reread: 100, written: 200 } })
  const DAY = 24 * HOUR
  const world = app(on, {}, new Map<string, unknown>([
    ['chat:old', { at: NOW - 31 * DAY, isNudged: false, jobs: [strong('o', NOW - 31 * DAY)] }],
    ['chat:other', { at: NOW - DAY, isNudged: true, jobs: [1, 2, 3, 4, 5, 6, 7].map(at => strong(`x${at}`, NOW - DAY + at)) }],
  ]))
  await start($, world)
  expect(world.kept.has('chat:old')).toBe(false)
  await job($, world, 't1', used(10, 0, 100, 50))
  expect((await words($, REPORT)).join('|')).not.toMatch(/were small/)
  await job($, world, 't2', used(10, 0, 100, 50, 'claude-opus-5-6'), { model: 'claude-opus-5-6', effort: 'high' })
  expect(await words($, REPORT)).toContain('8 of your last 9 jobs were small, but used a strong model or high effort')
  const mine = JSON.stringify(world.kept.get('chat:one'))
  expect(mine).toMatch(/"id":"t2".*"model":"claude-opus-5-6"/)
  expect(mine).not.toMatch(/secret/)
  // The other chat's own numbers are untouched.
  expect((world.kept.get('chat:other') as any).jobs.length).toBe(7)
  await press($, PANEL, 'tab-Tokens')
  expect((await words($, PANEL)).join('|')).toMatch(/9\|jobs\|2\|chats\|30\|days/)
  await press($, PANEL, 'forget')
  expect([...world.kept.keys()].filter(key => key.startsWith('chat:'))).toEqual([])
  expect((await words($, PANEL)).join('|')).toMatch(/0\|jobs\|0\|chats/)
  expect(world.kept.has('prefs')).toBe(true)
})

test('with learning off, nothing is kept', async ($, on) => {
  const world = app(on, { remember: 'off' })
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  expect([...world.kept.keys()].filter(key => key.startsWith('chat:'))).toEqual([])
  expect(await words($, REPORT)).toContain('Tokens used')
})

test('the setup is weighed once, and names only the file', async ($, on) => {
  const world = app(on)
  world.memory = [{ path: 'C:\\Users\\YourName\\Secret place\\CLAUDE.md', type: 'Project', tokens: 6000 }, { path: 'C:\\Users\\YourName\\x\\boss.md', type: 'Managed', tokens: 90_000 }]
  world.tools = 12_000
  await start($, world)
  await job($, world, 't1')
  const all = (await words($, REPORT)).join('|')
  expect(all).toMatch(/Claude carries about 18,000 tokens of instructions and connected tools in every step/)
  expect(all).toMatch(/The longest file is CLAUDE\.md \(about 6,000 tokens\)/)
  expect(all).not.toMatch(/Secret place|See connected tools/)
})

test('Copy has the tips with their commands, and the table only when it is open', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  await press($, REPORT, 'copy')
  expect(world.copied[0]).toMatch(/Tokens used\n- Claude read 110 tokens and wrote 50\. 90% of/)
  expect(world.copied[0]).toMatch(/Ways to save\n- This chat is long.*Start fresh: \/clear\. Shrink this chat: \/compact\./)
  expect(world.copied[0]).not.toMatch(/Cache read|undefined|\.\./)
  await press($, REPORT, 'numbers')
  await press($, REPORT, 'copy')
  expect(world.copied[1]).toMatch(/- Cache read: 100\b/)
})

// SAFE TO CLEAR
const claim = async ($: any, notes = 'LESSONS.md', open = '') => ((await $.tool.call({ tool: 'mcp__cube-buddy__cube', safe_check: { notes, open } } as any)) as any).result as string
const write = ($: any, path: string) => $.tool.call({ tool: 'Write', file_path: path, content: 'one', tool_use_id: 'w' } as any)
const SAFE = 'Safe to clear this chat.'
const UNSAFE = 'Not safe to clear yet.'

test('safe to clear needs both: the files committed and the notes written', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  await write($, 'C:\\Users\\YourName\\work\\a.md')
  world.changes = [{ path: 'a.md', state: 'untracked' }, { path: 'old.txt', state: 'modified' }]
  const no = await claim($)
  expect(no).toMatch(/^Not safe to clear yet/)
  expect(no).toMatch(/Not OK: 1 file that Claude changed is not committed: a\.md\. 1 other changed file is not committed\. Clearing doesn’t delete it\./)
  world.changes = [{ path: 'old.txt', state: 'modified' }]
  const yes = await claim($, 'LESSONS.md', 'Choose a name')
  expect(yes).toMatch(/^Safe to clear as soon as you are done/)
  expect(yes).toMatch(/OK: Claude says your decisions are in: LESSONS\.md\. Still open: Choose a name/)
  // While Claude still works, the person sees no such line.
  expect((await words($, BAND)).join('|')).not.toMatch(/[Ss]afe to clear/)
  await finish($, 't1')
  await world.clock.advance(100)
  const band = await words($, BAND)
  expect(band).toContain(SAFE)
  expect(band).toContain('Start fresh')
  expect(await words($, REPORT)).toContain('Yes. A new chat can go on from your notes.')
  await press($, BAND, 'do-clear')
  expect(world.filled).toEqual(['/clear'])
  expect(await words($, BAND)).not.toContain(SAFE)
})

test('a change after the check takes "safe" back', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  await claim($)
  await write($, 'C:/Users/YourName/Work/late.md')
  world.changes = [{ path: 'late.md', state: 'untracked' }]
  await finish($, 't1')
  await world.clock.advance(100)
  const band = await words($, BAND)
  expect(band).toContain(UNSAFE)
  expect(band).toContain('1 file that Claude changed is not committed: late.md.')
  expect(band).toContain('Save first')
  expect(band).not.toContain('Start fresh')
})

test('a new message makes the old answer old', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  await claim($)
  await finish($, 't1')
  expect(await words($, BAND)).toContain(SAFE)
  await job($, world, 't2')
  expect((await words($, BAND)).join('|')).not.toMatch(/[Ss]afe to clear/)
  expect(await words($, REPORT)).toContain('✗ Claude hasn’t said that your decisions are written down')
})

test('it waits for background tasks, and takes no empty answer', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  expect(await claim($, '  ')).toMatch(/^Not saved: say in "notes"/)
  await $.classic.Stop({ background_tasks: [{ id: 'b1', description: 'Make video 1/2', type: 'shell', status: 'running' }] } as any)
  expect(await claim($)).toMatch(/Not OK: 1 task still working: Make video 1\/2\./)
  await finish($, 't1')
  const band = await words($, BAND)
  expect(band).toContain(UNSAFE)
  expect(band).not.toContain('Start fresh')
  expect(band).not.toContain('Save first')
})

test('no Git, or no answer about the files, is said and never called committed', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  world.copy = null
  expect(await claim($)).toMatch(/Note: This folder keeps no older versions/)
  world.copy = GIT
  world.unknown = 'refused'
  const answer = await claim($)
  expect(answer).toMatch(/Note: The cube couldn’t check your files/)
  expect(answer).not.toMatch(/are committed/)
  world.unknown = undefined
  expect(await claim($)).toMatch(/OK: The changed files the cube saw are committed/)
})

test('a new folder counts as changed when Claude made a file in it', async ($, on) => {
  const world = app(on)
  await start($, world)
  await begin($, 't1')
  await write($, 'C:\\Users\\YourName\\Work\\new\\a.md')
  world.changes = [{ path: 'new/', state: 'untracked' }]
  expect(await claim($)).toMatch(/1 file that Claude changed is not committed/)
  world.changes = [{ path: 'newer/', state: 'untracked' }]
  expect(await claim($)).toMatch(/OK: The changed files the cube saw are committed/)
})

test('the long-chat tip says to save first, and the button only asks Claude', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage.context.tokens = 200_000
  await job($, world, 't1')
  const band = await words($, BAND)
  expect(band).toContain('New topic? Save first, then start fresh. Same topic? Shrink it: Claude keeps a summary, so small details can get lost.')
  await press($, BAND, 'do-save')
  expect(world.filled.length).toBe(1)
  expect(world.filled[0]).toMatch(/^Before I clear this chat: write what we decided/)
  expect(world.toasts.at(-1)).toBe('The request is in your message box. Press Enter to send it.')
})

test('the line can be turned off, and the report still says it', async ($, on) => {
  const world = app(on)
  await start($, world)
  await choose($, 'safe', 'off')
  await begin($, 't1')
  await claim($)
  await finish($, 't1')
  expect(await words($, BAND)).not.toContain(SAFE)
  expect(await words($, REPORT)).toContain('Yes. A new chat can go on from your notes.')
})

// Sizes the desktop app uses above the message box (read in app 19.56994, Dec 24, 2026):
// each button sticks out 4 pixels above and below the room it gets.
const PIXELS: Record<string, number> = { xs: 8, sm: 12, md: 16, lg: 28, xl: 40 }
const kids = (one: any): any[] => (one?.children ?? []).flat().filter((kid: any) => kid !== null && typeof kid === 'object')
const hasButtonAt = (one: any, side: 'top' | 'bottom'): boolean => {
  if (one.type === 'Button') return true
  const inside = kids(one)
  const isColumn = one.props?.flexDirection === 'column'

  return inside.length > 0 && (isColumn ? hasButtonAt(inside.at(side === 'top' ? 0 : -1), side) : inside.some(kid => hasButtonAt(kid, side)))
}
// The space a person sees between two rows of buttons: inside one group, and between groups.
const spaces = (one: any): { inside: number[]; between: number[] } => {
  const inside = kids(one)
  const found = inside.map(spaces)
  const down = PIXELS[one.props?.rowGap ?? one.props?.gap] ?? 0
  const buttons = inside.filter(kid => kid.type === 'Button').length
  const isColumn = one.props?.flexDirection === 'column'

  return {
    inside: [...found.flatMap(part => part.inside), ...(!isColumn && buttons > 1 ? [down - 8] : [])],
    between: [...found.flatMap(part => part.between), ...(isColumn ? inside.slice(1).flatMap((kid, at) => (hasButtonAt(inside[at], 'bottom') && hasButtonAt(kid, 'top') ? [down - 8] : [])) : [])],
  }
}

const spacesAt = async ($: any, columns: number) => {
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: columns } } as any)
  const tree = await ui.drawn()
  await ui.unmount()

  return spaces(tree)
}
const longJobWithReport = async ($: any, world: any) => {
  await start($, world)
  world.usage.context.tokens = 200_000
  await begin($, 't1')
  await step($, world, used(10, 0, 100, 50))
  await $.tool.call({ tool: 'Write', file_path: 'C:/Users/YourName/Work/a.txt', content: 'a' })
  await finish($, 't1')
  const band = await words($, BAND)
  expect(band).toContain('Shrink this chat')
  expect(band).toContain('Is it really done?')
}

test('rows of buttons above the message box never touch', async ($, on) => {
  await longJobWithReport($, app(on))
  // Wide: the tip has its buttons, and the two that are always there stand clearly apart.
  expect(await spacesAt($, 90)).toEqual({ inside: [8, 8], between: [20] })
  // Narrow: the tip stands under the cube, so its text is between the two groups.
  expect(await spacesAt($, 45)).toEqual({ inside: [8, 8], between: [] })
})

test('the tip and the report button stay apart when the cube is beside the chat', async ($, on) => {
  await longJobWithReport($, app(on, { place: 'beside' }))
  expect(await words($, BAND)).not.toContain('Cube settings')
  expect(await spacesAt($, 90)).toEqual({ inside: [8], between: [20] })
})

test('on the path the tip and the buttons that are always there stay apart too', async ($, on) => {
  const world = app(on)
  await start($, world)
  world.usage.context.tokens = 200_000
  await begin($, 't1')
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: [{ content: 'Write it', status: 'in_progress' }], scope: 'first_task' })
  await step($, world, used(10, 0, 100, 50))
  await $.tool.call({ tool: 'Write', file_path: 'C:/Users/YourName/Work/a.txt', content: 'a' })
  await $.tool.call({ tool: 'mcp__ccd_turn__wrap_up', recap: 'x' })
  await finish($, 't1')
  const shown = await words($, BAND)
  expect(shown).toContain('The step is done, in 1 min')
  expect(shown).toContain('Shrink this chat')
  expect(shown).toContain('Is it really done?')
  expect(await spacesAt($, 104)).toEqual({ inside: [8, 8], between: [20] })
})

test('the Tokens tab shows the four kinds, for the last job and for the chat', async ($, on) => {
  const world = app(on)
  await start($, world)
  await press($, PANEL, 'tab-Tokens')
  expect((await words($, PANEL)).join('|')).toMatch(/No job counted in this chat yet/)
  await job($, world, 't1', used(11, 220, 3300, 440))
  await job($, world, 't2', used(5, 60, 700, 80))
  const four = /Input\|5\|This chat: 16\|.*Output\|80\|This chat: 520\|.*thinking.*Cache write\|60\|This chat: 280\|.*Cache read\|700\|This chat: 4,000\|/
  const done = (await words($, PANEL)).join('|')
  expect(done).toMatch(four)
  expect(done).toMatch(/your last job\. Below it: this chat, 2 jobs counted/)
  // While a job goes on, the big numbers are about that job.
  await begin($, 't3')
  await step($, world, used(9, 0, 0, 1))
  expect((await words($, PANEL)).join('|')).toMatch(/this job so far.*Input\|9\|This chat: 25\|/)
  // Without pictures the same numbers are plain lines.
  const phone = (await words($, { ...PANEL, surface: 'mobile' })).join('|')
  expect(phone).toMatch(/Cache read: 0\. This chat: 4,000\./)
  // Never an amount of money.
  expect(done + phone).not.toMatch(/\$/)
})

test('the four kinds still add up when the cube may not learn from chats', async ($, on) => {
  const world = app(on, { remember: 'off' })
  await start($, world)
  await job($, world, 't1', used(10, 0, 100, 50))
  await job($, world, 't2', used(10, 0, 100, 50))
  await press($, PANEL, 'tab-Tokens')
  expect((await words($, PANEL)).join('|')).toMatch(/Input\|10\|This chat: 20\|/)
})

// Each limit becomes one whole number: the nearest, as the app's usage pop-up shows it.
const SHOWN = [[0, 0], [0.4, 0], [79.6, 80], [97.4, 97], [97.5, 98], [97.6, 98], [99.6, 99], [100, 100], [104, 104]] as const

test('the tip starts at a real 80 and never calls a limit full before it is', () => {
  const said = (percent: number) => tipsFor({ isSaved: false, chat: { ...chat, limits: [{ kind: 'seven_day', percent, resetsAt: NOW + HOUR }] }, habits: NO_HABITS, now: NOW, isOn: () => true }).map(one => one.found.text)
  for (const [percent, shown] of [...SHOWN, [79.9, 80], [80, 80]] as const) {
    expect(said(percent)).toEqual(percent < 80 ? [] : [`You have used ${shown}% of your weekly limit`])
  }
})

test('the report, its bar and its copy show a limit as the same whole number', async ($, on) => {
  const world = app(on)
  await start($, world)
  for (const [percent, shown] of SHOWN) {
    world.usage.rateLimits = [{ kind: 'seven_day', percentUsed: percent, resetsAt: new Date(NOW + 23 * HOUR).toISOString() }]
    await job($, world, `at ${percent}`)
    const ui = await $.ui.mount(REPORT)
    const texts = (await ui.findAll({ type: 'Text' })).map((one: any) => one.text)
    const bars = (await ui.findAll({ type: 'Box' })).filter((one: any) => one.props?.backgroundColor === 'warning').map((one: any) => one.props.width)
    await ui.press({ key: 'copy' })
    await ui.unmount()
    expect(texts).toContain(`${shown}% used`)
    // The limit's bar is the last one. An empty one keeps a sliver, a passed limit stays full.
    expect(bars.at(-1)).toBe(`${Math.max(2, Math.min(100, shown))}%`)
    expect(world.copied.at(-1)).toContain(`Weekly limit of your plan: ${shown}% used`)
    expect(world.copied.at(-1)!.includes(`You have used ${shown}% of your weekly limit`)).toBe(percent >= 80)
  }
})
