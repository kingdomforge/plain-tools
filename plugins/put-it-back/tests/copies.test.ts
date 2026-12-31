// Copies before changes, and putting them back.
import { expect, test } from 'claude-code/testing'

import { PANE, pick, ROOT, run, SAFETY, say, setUp, type, write } from './world'

const beforeFile = (world: ReturnType<typeof setUp>, point: number, name: string) => world.text(`${world.points()[point]}/before/${name}`)

test('a file tool gets an exact copy before the first change after each message', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/cake.txt`, 'flour')
  await say($, 'first message')
  await write($, `${ROOT}/cake.txt`, 'sugar')
  await write($, `${ROOT}/cake.txt`, 'salt')
  await say($, 'second message')
  await $.tool.call({ tool: 'Edit', file_path: `${ROOT}/cake.txt`, old_string: 'salt', new_string: 'honey' })
  await say($, 'third message')
  await write($, `${ROOT}/cake.txt`, 'butter')

  expect(world.points().length).toBe(3)
  expect([0, 1, 2].map(n => beforeFile(world, n, 'cake.txt'))).toEqual(['flour', 'salt', 'honey'])

  // Back to before the middle one, not only the last.
  await type($, `back ${pick(await type($), 'second message')}`)
  expect(world.text(`${ROOT}/cake.txt`)).toBe('salt')
  await type($, `back ${pick(await type($), 'first message')}`)
  expect(world.text(`${ROOT}/cake.txt`)).toBe('flour')
})

test('NotebookEdit and files outside the folder are copied too', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/n.ipynb`, 'cells')
  world.write('C:/elsewhere/letter.txt', 'Dear Ann')
  await say($, 'go')
  await $.tool.call({ tool: 'NotebookEdit', notebook_path: `${ROOT}/n.ipynb`, new_source: 'x' })
  await write($, 'C:\\elsewhere\\letter.txt', 'Dear Bob')

  expect(beforeFile(world, 0, 'n.ipynb')).toBe('cells')
  expect(beforeFile(world, 0, 'outside the folder/C/elsewhere/letter.txt')).toBe('Dear Ann')
  await type($, 'back 1')
  expect(world.text('C:/elsewhere/letter.txt')).toBe('Dear Ann')
  expect(world.text(`${ROOT}/n.ipynb`)).toBe('cells')
})

test('a command: deleted, changed, moved, renamed by capitals, new files and folders all go back', async ($, on) => {
  const world = setUp(on)
  for (const [name, text] of Object.entries({ 'gone.txt': 'g', 'changed.txt': 'c', 'moved.txt': 'm', 'Notes.txt': 'n', 'sub/gone.txt': 'same name', 'old/deep/x.txt': 'x', 'é 日.txt': 'letters' })) {
    world.write(`${ROOT}/${name}`, text)
  }
  const files = world.files(ROOT)
  const folders = world.folders(ROOT)
  await say($, 'tidy up')
  await run($, world, 'mess', () => {
    world.rm(`${ROOT}/gone.txt`)
    world.rm(`${ROOT}/sub/gone.txt`)
    world.rm(`${ROOT}/é 日.txt`)
    world.write(`${ROOT}/changed.txt`, 'changed!')
    world.mv(`${ROOT}/moved.txt`, `${ROOT}/new place/moved.txt`)
    world.mv(`${ROOT}/Notes.txt`, `${ROOT}/notes.txt`)
    world.mv(`${ROOT}/old`, `${ROOT}/older`)
  })
  const after = world.files(ROOT)
  const said = await type($, 'back 1')

  expect(said).toContain('Put back')
  expect(world.files(ROOT)).toEqual(files)
  expect(world.folders(ROOT)).toEqual(folders)
  // What Claude made was moved into the copies, not deleted.
  const undo = world.points().find(path => path.includes('putting back'))!
  expect(world.text(`${undo}/before/new place/moved.txt`)).toBe('m')
  expect(world.removed.filter(path => path.startsWith(ROOT) && !path.endsWith('.put-it-back') && /\.txt$/.test(path))).toEqual([])
  // A wrong press is undone the same way.
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual(after)
})

test('only what changed since the last look is copied again', async ($, on) => {
  const world = setUp(on)
  for (let at = 0; at < 20; at++) world.write(`${ROOT}/f${at}.txt`, `text ${at}`)
  await say($, 'go')
  await run($, world, 'ls', () => {})
  expect(world.copies.length).toBe(20)
  await run($, world, 'ls again', () => {})
  expect(world.copies.length).toBe(20)
  world.write(`${ROOT}/f3.txt`, 'the person wrote this')
  await say($, 'more')
  await run($, world, 'rm', () => world.rm(`${ROOT}/f3.txt`))
  // One for the person's new version, and the deleted file from "Latest copy".
  await type($, 'back 1')
  expect(world.text(`${ROOT}/f3.txt`)).toBe('the person wrote this')
  // The version before the person's edit is still kept.
  expect(Object.values(world.files(SAFETY))).toContain('text 3')
})

test('works when the chat folder is Documents itself', async ($, on) => {
  const world = setUp(on)
  world.root = 'C:/home/Documents'
  world.mkdir(world.root)
  world.write('C:/home/Documents/tax.xlsx', 'numbers')
  await say($, 'go')
  await run($, world, 'rm', () => world.rm('C:/home/Documents/tax.xlsx'))
  await type($, 'back 1')
  expect(world.text('C:/home/Documents/tax.xlsx')).toBe('numbers')
})

test('the folders of copies are named with date, time and words that any system accepts', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, '1')
  await say($, 'what is 3/4 of "this": <é 日> * done? | yes. ')
  await write($, `${ROOT}/a.txt`, '2')
  await say($, 'CON')
  await write($, `${ROOT}/a.txt`, '3')
  await say($, '')
  await write($, `${ROOT}/a.txt`, '4')
  const deep = `${ROOT}/${'long folder name '.repeat(6).trim()}/${'another long one '.repeat(5).trim()}/deep file.txt`
  world.write(deep, 'deep')
  await write($, deep, 'deeper')

  const names = world.points().map(path => path.split('/').at(-1)!)
  expect(names[0]).toMatch(/^2026-12-25 10-4\d-\d\d what is 3 4 of this é 日 \[aaaa\]$/)
  expect(names[1]).toContain('_CON')
  expect(names[2]).toContain('message')
  for (const name of names) expect(name).not.toMatch(/[<>:"/\\|?*]|[. ]$/)
  // Too deep for Windows: a short way there that keeps the file's name.
  const copy = Object.keys(world.files(world.points()[2]!)).find(path => path.endsWith('deep file.txt'))!
  expect(copy).toMatch(/^before\/long names\//)
  expect(`${world.points()[2]}/${copy}`.length).toBeLessThan(251)
  expect(await type($, 'back 1')).toContain('Put back')
  expect(world.text(deep)).toBe('deep')
})

test('asks first when the person changed a file after Claude did', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  world.write(`${ROOT}/b.txt`, 'start')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'claude')
  await write($, `${ROOT}/b.txt`, 'claude')
  world.write(`${ROOT}/a.txt`, 'mine, by hand')

  const said = await type($, 'back 1')
  expect(said).toContain('a.txt - changed since Claude changed it')
  expect(said).not.toContain('b.txt - ')
  expect(world.text(`${ROOT}/a.txt`)).toBe('mine, by hand')
  expect(world.text(`${ROOT}/b.txt`)).toBe('claude')

  await type($, 'back 1 yes')
  expect(world.text(`${ROOT}/a.txt`)).toBe('start')
  expect(Object.values(world.files(SAFETY))).toContain('mine, by hand')
})

test("asks when the person's change sits between two of Claude's", async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'one')
  await write($, `${ROOT}/a.txt`, 'claude 1')
  world.write(`${ROOT}/a.txt`, 'mine')
  await say($, 'two')
  await write($, `${ROOT}/a.txt`, 'claude 2')

  expect(await type($, 'back 2')).toContain('a.txt - changed since Claude changed it')
})

test('a missing copy means nothing is touched', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'claude')
  world.rm(`${world.points()[0]}/before/a.txt`)

  expect(await type($, 'back 1')).toContain('the copy is missing')
  expect(world.text(`${ROOT}/a.txt`)).toBe('claude')
})

test('the panel: one file, all of them, the question and Cancel', async ($, on) => {
  const world = setUp(on)
  world.isPlaced = true
  world.write(`${ROOT}/a.txt`, 'a')
  world.write(`${ROOT}/b.txt`, 'b')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'A')
  await write($, `${ROOT}/b.txt`, 'B')
  expect(await type($)).toBe('The panel is open.')

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /2 files changed/ }))?.text).toContain('2 files changed')
    await ui.unmount()
  }
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // Nothing is missing here, so there is no warning.
  expect(await ui.find({ type: 'Text', text: /Some files have no copy/ })).toBeUndefined()
  const id = world.points()[0]!.split('/').at(-1)!
  await ui.press({ key: `show:${id}` })
  await ui.press({ key: `file:${id}:${ROOT}/a.txt` })
  expect([world.text(`${ROOT}/a.txt`), world.text(`${ROOT}/b.txt`)]).toEqual(['a', 'B'])

  world.write(`${ROOT}/b.txt`, 'mine')
  await ui.press({ key: `back:${id}` })
  expect(await ui.find({ type: 'Text', text: /changed since Claude changed it/ })).toBeDefined()
  await ui.press({ key: 'cancel' })
  expect(world.text(`${ROOT}/b.txt`)).toBe('mine')
  await ui.press({ key: `back:${id}` })
  await ui.press({ key: 'yes' })
  expect(world.text(`${ROOT}/b.txt`)).toBe('b')
  await ui.unmount()
})

test('the button above the message box shows only when there is something to put back', async ($, on) => {
  const world = setUp(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return h(Text, {}, 'nothing here') as never
  })
  const band = { plugin: 'put-it-back', surface: 'desktop', component: 'AbovePrompt', props: { bodyColumns: 80, view: {} } } as const
  world.write(`${ROOT}/a.txt`, 'a')

  const empty = await $.ui.mount(band as never)
  expect(await empty.find({ type: 'Button' })).toBeUndefined()
  await empty.unmount()

  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'b')
  const full = await $.ui.mount(band as never)
  expect(await full.find({ type: 'Button' })).toBeDefined()
  expect(world.opened).toEqual([])
  await full.press({ key: 'put-it-back' })
  expect(world.opened).toEqual(['put-it-back'])
  await full.unmount()

  await type($, 'back 1')
  await type($, 'back 1')
  await type($, 'back 1')
  expect(world.text(`${ROOT}/a.txt`)).toBe('a')
})

test("an add-on tool that writes is copied, inside the folder and outside it", async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'inside')
  world.write('C:/elsewhere/b.txt', 'outside')
  await say($, 'go')
  await $.tool.call({ tool: 'mcp__files__write_file', path: `${ROOT}/a.txt`, content: 'changed' } as never)
  await $.tool.call({ tool: 'mcp__files__write_file', path: 'C:/elsewhere/b.txt', content: 'changed' } as never)
  await type($, 'back 1')
  expect(world.text(`${ROOT}/a.txt`)).toBe('inside')
  expect(world.text('C:/elsewhere/b.txt')).toBe('outside')
})

test('the size shown in the panel follows the copies', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'x'.repeat(5000))
  await type($) // opened before anything is copied
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'new')
  await $.turn.complete({ answer: 'done' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Copies take [1-9][\d.]* KB/ })).toBeDefined()
})
