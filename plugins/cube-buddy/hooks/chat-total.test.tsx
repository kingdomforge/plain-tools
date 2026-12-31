import { expect, mock, test } from 'claude-code/testing'

// Three faults of the Tokens tab: the chat total, the line about its jobs, and
// the numbers at the start of a new job.
const PANEL = { plugin: 'cube-buddy', component: 'Pane', requestId: 'cube-settings', surface: 'desktop', props: { title: 'Cube settings', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any

function app(on: any, remember: string) {
  const kept = new Map<string, unknown>([['prefs', { choices: { remember }, off: [], words: [] }]])
  const clock = mock.clock(on)
  const world = { clock, asked: null as Record<string, number> | null }
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('session.id', () => ({ value: 'one' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 1, window: 1_000_000 }, rateLimits: [] } }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, JSON.parse(JSON.stringify(e.value))); return { value: undefined } })
  on('store.delete', (_: any, e: any) => { kept.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...kept.keys()] }))
  on('env.get', () => ({ value: 'C:\\Users\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('ui.toast', () => ({ value: undefined }))
  on('agent.list', () => ({ value: [] }))
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_: any, e: any) {
    yield { kind: 'text', index: 0, text: 'ok' }

    return { turnId: e.turnId, index: e.index, answer: 'ok', toolUses: [], stopReason: 'end_turn', usage: world.asked }
  })
  on('turn.complete', () => ({ text: '' }))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))

  return world
}
const begin = async ($: any, id: string) => {
  await $.prompt.submit({ text: 'question', origin: { kind: 'composer' } })
  await $.turn.start({ text: 'question', turnId: id })
}
const count = async ($: any, world: any, input: number) => {
  world.asked = { input_tokens: input, output_tokens: 0 }
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 })
  let piece = await stream.next()
  while (piece.done !== true) piece = await stream.next()
}
const job = async ($: any, world: any, id: string, input = 10) => {
  await begin($, id)
  await count($, world, input)
  await $.turn.complete({ turnId: id, reason: 'answer', answer: 'ok', isAborted: false, durationMs: 1000 })
}
const shown = async ($: any): Promise<string> => {
  const ui = await $.ui.mount(PANEL)
  await ui.press({ key: 'tab-Tokens' })
  const all = (await ui.findAll({ type: 'Text' })).map((one: any) => one.text).join('|')
  await ui.unmount()

  return all
}
const start = async ($: any) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

test('with learning off, the chat total goes on past ten jobs', async ($, on) => {
  const world = app(on, 'off')
  await start($)
  for (let n = 1; n <= 11; n++) await job($, world, `t${n}`)
  expect(await shown($)).toMatch(/Input\|10\|This chat: 110\|/)
  for (let n = 12; n <= 25; n++) await job($, world, `t${n}`)
  const all = await shown($)
  expect(all).toMatch(/Input\|10\|This chat: 250\|/)
  expect(all).toContain('this chat, 25 jobs counted')
})

test('after learning is switched on again, the jobs from before still count', async ($, on) => {
  const world = app(on, 'off')
  await start($)
  for (let n = 1; n <= 12; n++) await job($, world, `t${n}`)
  const ui = await $.ui.mount(PANEL)
  await ui.press({ key: 'tab-Tokens' })
  await ui.press({ key: 'set-remember' })
  await ui.unmount()
  await job($, world, 't13')
  const all = await shown($)
  expect(all).toContain('this chat, 13 jobs counted')
  expect(all).toMatch(/This chat: 130\|/)
})

test('a new job does not show the job before it as its own', async ($, on) => {
  const world = app(on, 'on')
  await start($)
  await job($, world, 't1', 77)
  expect(await shown($)).toMatch(/your last job\..*Input\|77\|/)
  await begin($, 't2')
  const all = await shown($)
  expect(all).toContain('this job so far')
  expect(all).toMatch(/Input\|0\|This chat: 77\|/)
  await count($, world, 5)
  expect(await shown($)).toMatch(/Input\|5\|This chat: 82\|/)
})
