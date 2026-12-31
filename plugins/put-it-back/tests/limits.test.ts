// What isn't covered, old copies, and several chats.
import { expect, test } from 'claude-code/testing'

import { PANE, ROOT, run, SAFETY, say, setUp, type, World, write } from './world'

const MB = 1024 * 1024
// The two tests with thousands of files may take longer than the usual 5 s.
const latest = (world: World) => Object.keys(world.files(`${world.project()}/Latest copy`))

test('one file: exactly 200 MB is copied, one byte more is not, and is named', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/just.bin`, 'j', 200 * MB)
  world.write(`${ROOT}/over.bin`, 'o', 200 * MB + 1)
  await say($, 'go')
  await run($, world, 'ls', () => {})
  expect(latest(world)).toEqual(['just.bin'])
  const listed = await type($)
  expect(listed).toContain('Too big to copy (over 200 MB each): over.bin')
  expect(listed).not.toContain('just.bin')
  expect(world.toasts.join()).toContain('no copy')

  await say($, 'delete')
  await run($, world, 'rm', () => world.rm(`${ROOT}/over.bin`))
  expect(await type($)).toContain('no copy of over.bin')
  expect(await type($, 'back 1')).toContain('there is no copy of over.bin')

  // A file tool too.
  await say($, 'write')
  world.write(`${ROOT}/over2.bin`, 'o', 200 * MB + 1)
  await write($, `${ROOT}/over2.bin`, 'small now')
  expect(world.toasts.join()).toContain('No copy of over2.bin: too big to copy')
  expect(await type($)).toContain('no copy of over2.bin')
})

test('5,000 files are copied, the 5,001st is named', { timeoutMs: 60_000 }, async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/oldest.txt`, 'left over')
  for (let at = 0; at < 5000; at++) world.write(`${ROOT}/d${at % 50}/f${at}.txt`, 'x')
  await say($, 'go')
  await run($, world, 'ls', () => {})
  expect(latest(world).length).toBe(5000)
  const listed = await type($)
  expect(listed).toContain('1 file with no copy: oldest.txt')
})

test('1 GB together is copied, one byte more is named', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/one-byte.bin`, 'b', 1)
  world.write(`${ROOT}/rest.bin`, 'r', 24 * MB)
  for (let at = 0; at < 5; at++) world.write(`${ROOT}/big${at}.bin`, 'b', 200 * MB)
  await say($, 'go')
  await run($, world, 'ls', () => {})
  expect(latest(world)).not.toContain('one-byte.bin')
  expect(latest(world)).toContain('rest.bin')
  expect(await type($)).toContain('1 file with no copy: one-byte.bin')
})

test('folders past the 8,000th entry are not looked into, and are named', { timeoutMs: 60_000 }, async ($, on) => {
  const world = setUp(on)
  for (let at = 0; at < 8001; at++) world.write(`${ROOT}/f${at}.txt`, 'x')
  world.write(`${ROOT}/zz/hidden.txt`, 'x')
  await say($, 'go')
  expect(await type($)).toContain('so nothing there has a copy from commands: zz')
})

test('left out on purpose, a failed copy, and outside files a command names', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/node_modules/lib.js`, 'x')
  world.write(`${ROOT}/.git/config`, 'x')
  world.write(`${ROOT}/open.xlsx`, 'x')
  world.write(`${ROOT}/a.txt`, 'a')
  world.write('C:/pictures/cat.png', 'cat')
  world.locked.add(`${ROOT}/open.xlsx`)
  await say($, 'go')
  await run($, world, 'rm C:/pictures/cat.png', () => world.rm('C:/pictures/cat.png'))
  const listed = await type($)
  expect(listed).toContain('Left out on purpose: .git, node_modules')
  expect(listed).toContain('Could not be copied: open.xlsx')
  expect(listed).toContain('C:/pictures/cat.png was changed by a command: there is no copy')
  expect(world.toasts.join()).toContain('This command names cat.png')
  expect(Object.keys(world.files(SAFETY)).join()).not.toContain('lib.js')
})

test("when copies can't be written, the tool still runs and it is said", async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'a')
  world.isFull = true
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'b')
  await run($, world, 'rm', () => world.rm(`${ROOT}/a.txt`))
  expect(world.at(`${ROOT}/a.txt`)).toBeUndefined()
  expect(await type($)).toContain('No copy is being made right now: the disk is full.')
})

test('a command left running: its later changes are kept, and asked about', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'go')
  await run($, world, 'serve', () => {}, { run_in_background: true })
  world.write(`${ROOT}/a.txt`, 'changed later')
  await run($, world, 'ls', () => {})
  const said = await type($, 'back 1')
  expect(said).toContain('a.txt - changed since Claude changed it')
  await type($, 'back 1 yes')
  expect(world.text(`${ROOT}/a.txt`)).toBe('start')
})

test('copies are never removed by themselves; the button removes only those older than 30 days, after asking', async ($, on) => {
  const world = setUp(on)
  world.isPlaced = true
  world.write(`${ROOT}/a.txt`, 'one')
  await say($, 'old message')
  await write($, `${ROOT}/a.txt`, 'two')
  const old = world.points()[0]!
  world.time += 31 * 24 * 60 * 60 * 1000
  await say($, 'new message')
  await write($, `${ROOT}/a.txt`, 'three')
  await run($, world, 'rm', () => world.rm(`${ROOT}/a.txt`))
  await type($, 'back 1')
  // The notes of running commands are not copies: they go when the command is over.
  const kept = world.removed.filter(path => path.startsWith(SAFETY) && !path.endsWith('.put-it-back') && !path.includes('/running/'))
  expect(kept).toEqual([])
  expect(world.at(old)).toBeDefined()

  await type($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'clear' })
  expect((await ui.find({ type: 'Text', text: /This removes/ }))?.text).toContain('1 message, 1 file')
  expect(world.at(old)).toBeDefined()
  await ui.press({ key: 'cancel' })
  expect(world.at(old)).toBeDefined()
  await ui.press({ key: 'clear' })
  await ui.press({ key: 'clear-yes' })
  expect(world.at(old)).toBeUndefined()
  expect(world.points().length).toBeGreaterThan(0)
  expect(world.removed.filter(path => !path.startsWith(SAFETY) && !path.endsWith('.put-it-back'))).toEqual([])
  await ui.unmount()
})

test('two chats in one folder, a restart and /clear keep their copies apart', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'a')
  world.write(`${ROOT}/b.txt`, 'b')
  await say($, 'first chat')
  await write($, `${ROOT}/a.txt`, 'A')
  world.sid = 'bbbb2222'
  await say($, 'first chat')
  await write($, `${ROOT}/b.txt`, 'B')
  expect(world.points().length).toBe(2)

  world.sid = 'cccc3333'
  await $.classic.SessionStart({ source: 'clear' } as never).catch(() => undefined)
  const listed = await type($)
  expect(listed.match(/another chat/g)?.length).toBe(2)
  // The older message of chat one also reaches back over chat two's change: it asks.
  const said = await type($, 'back 2')
  expect(said).toContain('b.txt - changed by another chat')
  expect(world.text(`${ROOT}/b.txt`)).toBe('B')
  await type($, 'back 2 yes')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'a', 'b.txt': 'b' })
})

test('the same message keeps its folder of copies after the chat is shrunk', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'a')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'b')
  await $.classic.SessionStart({ source: 'compact' } as never).catch(() => undefined)
  await write($, `${ROOT}/a.txt`, 'c')
  expect(world.points().length).toBe(1)
  expect(world.text(`${world.points()[0]}/before/a.txt`)).toBe('a')
})

test('a folder that cannot be read is named, and never taken for empty', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/private/diary.txt`, 'mine')
  world.write(`${ROOT}/a.txt`, 'a')
  await say($, 'go')
  await run($, world, 'ls', () => {})
  world.sealed.add(`${ROOT}/private`)
  await run($, world, 'ls again', () => {})
  const listed = await type($)
  expect(listed).toContain('so nothing there has a copy from commands: private')
  expect(listed).toContain('Nothing to put back yet')
})

test('many uncovered names go into a list, and many changed files into pages', async ($, on) => {
  const world = setUp(on)
  world.isPlaced = true
  for (let at = 0; at < 7; at++) world.write(`${ROOT}/film${at}.mov`, 'f', 200 * MB + 1)
  for (let at = 10; at < 60; at++) world.write(`${ROOT}/n${at}.txt`, 'before')
  await say($, 'go')
  await run($, world, 'all', () => {
    for (let at = 10; at < 60; at++) world.write(`${ROOT}/n${at}.txt`, 'after')
  })
  await type($)
  const list = world.text(`${world.project()}/not covered.txt`)
  for (let at = 0; at < 7; at++) expect(list).toContain(`film${at}.mov  (too big to copy)`)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Some files have no copy/ })).toBeDefined()
  const id = world.points()[0]!.split('/').at(-1)!
  await ui.press({ key: `show:${id}` })
  expect(await ui.find({ type: 'Button', key: `file:${id}:${ROOT}/n59.txt` })).toBeUndefined()
  await ui.press({ key: 'next-page' })
  await ui.press({ key: `file:${id}:${ROOT}/n59.txt` })
  expect(world.text(`${ROOT}/n59.txt`)).toBe('before')
  expect(world.text(`${ROOT}/n10.txt`)).toBe('after')
  await ui.unmount()
})
