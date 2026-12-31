// The person's own files: never written over, moved or removed without being kept
// first, and never without a question when the plan did not show it.
import { expect, test } from 'claude-code/testing'

import { PANE, ROOT, run, SAFETY, say, setUp, type, World, write } from './world'

const MB = 1024 * 1024
// The names of the copies that hold exactly this text.
const holds = (world: World, text: string, folder = SAFETY) =>
  Object.entries(world.files(folder)).filter(([, held]) => held === text).map(([name]) => name)
const lastName = (path: string) => path.split('/').at(-1)!
const MOMENT = 'changed a moment ago, left as it is; press again'
const LINK = 'a shortcut or link is in the way, left as it is'

// ---- One file to this computer, two spellings ----

test('a deleted Report.txt and a new report.txt of the person: asked, both kept, capitals right', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/Report.txt`, 'old')
  await say($, 'tidy')
  await run($, world, 'rm', () => world.rm(`${ROOT}/Report.txt`))
  world.write(`${ROOT}/report.txt`, 'mine')

  const first = await type($, 'back 1')
  expect(first).toContain('Look first')
  expect(first).toContain('would replace report.txt')
  expect(world.files(ROOT)).toEqual({ 'report.txt': 'mine' })

  await type($, 'back 1 yes')
  expect(world.files(ROOT)).toEqual({ 'Report.txt': 'old' })
  expect(holds(world, 'mine').length).toBeGreaterThan(0)
  // Undone: the person's file is back, with their capitals.
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'report.txt': 'mine' })
})

const renamed = async (world: World, $: Parameters<typeof say>[0]) => {
  world.write(`${ROOT}/Notes.txt`, 'old notes')
  world.write(`${ROOT}/other.txt`, 'other')
  await say($, 'rename')
  await run($, world, 'mv', () => {
    world.mv(`${ROOT}/Notes.txt`, `${ROOT}/notes.txt`)
    world.write(`${ROOT}/other.txt`, 'changed')
  })
  world.write(`${ROOT}/notes.txt`, 'my edit')
  await type($)
  return lastName(world.points()[0]!)
}

test('renamed by capitals, then edited: "Only the other" leaves the edit alone', async ($, on) => {
  const world = setUp(on)
  const id = await renamed(world, $)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: `back:${id}` })
  expect(world.text(`${ROOT}/notes.txt`)).toBe('my edit')
  // Both halves of the renaming are in the question, so "the other" is other.txt alone.
  expect((await ui.find({ type: 'Button', key: 'leave' }))?.text).toContain('Only the other 1')
  await ui.press({ key: 'leave' })
  expect(world.files(ROOT)).toEqual({ 'notes.txt': 'my edit', 'other.txt': 'other' })
})

test('renamed by capitals, then edited: all of them keeps the edit, and undo brings it back', async ($, on) => {
  const world = setUp(on)
  await renamed(world, $)
  await type($, 'back 1 yes')
  expect(world.files(ROOT)).toEqual({ 'Notes.txt': 'old notes', 'other.txt': 'other' })
  expect(holds(world, 'my edit').length).toBeGreaterThan(0)
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'notes.txt': 'my edit', 'other.txt': 'changed' })
})

test('renamed by capitals, then edited: the button beside the one file asks first and keeps the edit', async ($, on) => {
  const world = setUp(on)
  const id = await renamed(world, $)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: `show:${id}` })
  await ui.press({ key: `file:${id}:${ROOT}/Notes.txt` })
  expect(world.text(`${ROOT}/notes.txt`)).toBe('my edit')
  await ui.press({ key: 'yes' })
  expect(world.files(ROOT)).toEqual({ 'Notes.txt': 'old notes', 'other.txt': 'changed' })
  expect(holds(world, 'my edit').length).toBeGreaterThan(0)
  await type($, 'back 1')
  expect(world.text(`${ROOT}/notes.txt`)).toBe('my edit')
})

test('the button beside one file of an untouched renaming needs no question', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/Notes.txt`, 'old notes')
  await say($, 'rename')
  await run($, world, 'mv', () => world.mv(`${ROOT}/Notes.txt`, `${ROOT}/notes.txt`))
  await type($)
  const id = lastName(world.points()[0]!)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: `show:${id}` })
  await ui.press({ key: `file:${id}:${ROOT}/Notes.txt` })
  expect(world.files(ROOT)).toEqual({ 'Notes.txt': 'old notes' })
})

test('a renaming with an edit of the person before it: asked about as one, never moved alone', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/Notes.txt`, 'v0')
  await say($, 'go')
  await write($, `${ROOT}/Notes.txt`, 'claude')
  world.write(`${ROOT}/Notes.txt`, 'mine')
  await write($, `${ROOT}/Notes.txt`, 'claude again')
  await run($, world, 'mv', () => world.mv(`${ROOT}/Notes.txt`, `${ROOT}/notes.txt`))
  await type($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: `back:${lastName(world.points()[0]!)}` })
  // Nothing else is left to do "only": moving notes.txt away alone would empty the folder.
  expect(await ui.find({ type: 'Button', key: 'leave' })).toBeUndefined()
})

test('where capitals make two files, as on Linux, nothing changes', async ($, on) => {
  const world = new World()
  world.exact = true
  world.root = '/work'
  world.home = '/home/YourName'
  setUp(on, world)
  world.write('/work/Report.txt', 'old')
  await say($, 'tidy')
  await run($, world, 'rm', () => world.rm('/work/Report.txt'))
  world.write('/work/report.txt', 'mine')
  expect(await type($, 'back 1')).toContain('Put back 1 file')
  expect(world.files('/work')).toEqual({ 'Report.txt': 'old', 'report.txt': 'mine' })
})

test('a folder renamed by capitals: its files come back and stay in the folder', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/Photos/a.txt`, 'picture')
  await say($, 'go')
  await run($, world, 'mv', () => world.mv(`${ROOT}/Photos`, `${ROOT}/photos`))
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'Photos/a.txt': 'picture' })
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'photos/a.txt': 'picture' })
})

test('a file Claude turned into a folder of other capitals comes back without a question', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/Notes`, 'n')
  await say($, 'go')
  await run($, world, 'mkdir', () => {
    world.rm(`${ROOT}/Notes`)
    world.write(`${ROOT}/notes/x.txt`, 'x')
  })
  expect(await type($, 'back 1')).toContain('Put back 2 files')
  expect(world.files(ROOT)).toEqual({ Notes: 'n' })
})

test("the person's empty folder under other capitals is not removed", async ($, on) => {
  const world = setUp(on)
  await say($, 'go')
  await run($, world, 'mkdir', () => {
    world.mkdir(`${ROOT}/New`)
    world.write(`${ROOT}/x.txt`, 'x')
  })
  world.rm(`${ROOT}/New`)
  world.mkdir(`${ROOT}/new`)
  await type($, 'back 1')
  expect(world.folders(ROOT)).toEqual(['new'])
})

// ---- Something changes between the plan and the file's turn ----

test('a file that appears while an earlier one is put back is left as it is', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'aaa')
  world.write(`${ROOT}/b.txt`, 'bbb')
  await say($, 'go')
  await run($, world, 'rm', () => {
    world.rm(`${ROOT}/a.txt`)
    world.rm(`${ROOT}/b.txt`)
  })
  let appeared = ''
  world.fault = (_, to) => {
    if (appeared || (to !== `${ROOT}/a.txt` && to !== `${ROOT}/b.txt`)) return
    appeared = to === `${ROOT}/a.txt` ? 'b.txt' : 'a.txt'
    world.write(`${ROOT}/${appeared}`, 'new of mine')
  }
  const said = await type($, 'back 1')
  expect(said).toContain('Put back 1 file')
  expect(said).toContain(`${appeared}: ${MOMENT}`)
  expect(world.text(`${ROOT}/${appeared}`)).toBe('new of mine')
  // Pressed again it is in the question, and kept.
  expect(await type($, 'back 2')).toContain(`${appeared} - changed since Claude changed it`)
  await type($, 'back 2 yes')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'aaa', 'b.txt': 'bbb' })
  expect(holds(world, 'new of mine').length).toBeGreaterThan(0)
})

// As long as before, only the time tells; with another length the copy already fails.
for (const [how, saved] of [['as long as before', 'SAVED!'], ['longer', 'saved just now']] as const) {
  test(`a file saved while its copy is being made is not written over: ${how}`, async ($, on) => {
    const world = setUp(on)
    world.write(`${ROOT}/a.txt`, 'start')
    await say($, 'go')
    await write($, `${ROOT}/a.txt`, 'claude')
    let isSaved = false
    world.fault = (from, to) => {
      if (isSaved || from !== `${ROOT}/a.txt` || !to.includes('/before/')) return
      isSaved = true
      world.write(`${ROOT}/a.txt`, saved)
    }
    const said = await type($, 'back 1')
    expect(said).toContain(`a.txt: ${MOMENT}`)
    expect(world.text(`${ROOT}/a.txt`)).toBe(saved)
    // Nothing was done, so there is nothing to undo.
    expect(await type($)).not.toContain('Before you put things back')
  })
}

test('a new file that is saved just before it would be moved away stays', async ($, on) => {
  const world = setUp(on)
  await say($, 'go')
  await write($, `${ROOT}/n.txt`, 'claude')
  let isSaved = false
  world.trouble = path => {
    if (isSaved || !path.includes('putting back') || !path.endsWith('note.json.new')) return
    isSaved = true
    world.write(`${ROOT}/n.txt`, 'saved just now')
  }
  expect(await type($, 'back 1')).toContain(`n.txt: ${MOMENT}`)
  expect(world.text(`${ROOT}/n.txt`)).toBe('saved just now')
})

// ---- Between two of Claude's changes ----

const between = async (world: World, $: Parameters<typeof say>[0]) => {
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'letter')
  await write($, `${ROOT}/a.txt`, 'claude 1')
  world.write(`${ROOT}/a.txt`, 'mine')
  await write($, `${ROOT}/a.txt`, 'claude 2')
}

test("the person's edit between two of Claude's edits gets a copy, named, that survives everything but clearing", async ($, on) => {
  const world = setUp(on)
  world.isPlaced = true
  await between(world, $)
  const [kept] = holds(world, 'mine')
  expect(kept).toContain('/also kept/')
  await type($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /a\.txt \(.*also kept/ }))?.text).toContain(`${SAFETY}/${kept}`)

  // Put back, and undone again: the copy and the line stay.
  await type($, 'back 1 yes')
  expect(world.text(`${ROOT}/a.txt`)).toBe('start')
  expect(await ui.find({ type: 'Text', text: /a\.txt \(.*also kept/ })).toBeDefined()
  await type($, 'back 1')
  expect(world.text(`${ROOT}/a.txt`)).toBe('claude 2')
  expect(holds(world, 'mine')).toContain(kept!)

  // A second such edit gets its own copy.
  await say($, 'letter again')
  await write($, `${ROOT}/a.txt`, 'claude 3')
  world.write(`${ROOT}/a.txt`, 'mine again')
  await write($, `${ROOT}/a.txt`, 'claude 4')
  expect(holds(world, 'mine again').length).toBeGreaterThan(0)
  expect(holds(world, 'mine')).toContain(kept!)
  world.isPlaced = false
  const listed = await type($)
  expect(listed).toContain('Also kept')
  expect(listed.split('\n').filter(line => /^a\.txt \(.*\/also kept\//.test(line))).toHaveLength(2)

  // Clearing old copies takes them with their message.
  world.time += 31 * 24 * 60 * 60 * 1000
  await type($)
  await ui.press({ key: 'clear' })
  await ui.press({ key: 'clear-yes' })
  expect(holds(world, 'mine')).toEqual([])
  expect(await type($)).not.toContain('Also kept')
})

test('the same between a Write and a command of Claude', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'claude 1')
  world.write(`${ROOT}/a.txt`, 'mine')
  await run($, world, 'sed', () => world.write(`${ROOT}/a.txt`, 'claude 2'))
  expect(await type($)).toMatch(/a\.txt \(.*\/also kept\//)
})

test('such an edit that is too big to copy stands under "Not covered"', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'claude 1')
  world.write(`${ROOT}/a.txt`, 'huge', 200 * MB + 1)
  await write($, `${ROOT}/a.txt`, 'claude 2')
  expect(world.toasts.join()).toContain('No copy of your version of a.txt: too big to copy')
  const listed = await type($)
  expect(listed.slice(listed.indexOf('Not covered:'))).toContain('No copy of a version of a.txt made between two')
})

// ---- Links ----

test('a link where the file was is named and left, never written through', async ($, on) => {
  const world = setUp(on)
  world.write('C:/elsewhere/t.txt', 'target')
  world.write(`${ROOT}/a.txt`, 'mine')
  await say($, 'go')
  await run($, world, 'ln', () => world.link(`${ROOT}/a.txt`, 'C:/elsewhere/t.txt'))
  const said = await type($, 'back 1')
  expect(said).toContain(`a.txt: ${LINK}`)
  expect(world.at(`${ROOT}/a.txt`)?.link).toBe('C:/elsewhere/t.txt')
  expect(world.files('C:/elsewhere')).toEqual({ 't.txt': 'target' })
  // With the link gone, the file comes back.
  world.rm(`${ROOT}/a.txt`)
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'mine' })
})

test('a link where a folder was: nothing is written into the folder it leads to', async ($, on) => {
  const world = setUp(on)
  world.write('C:/elsewhere/a.txt', 'not yours to touch')
  world.write(`${ROOT}/data/a.txt`, 'mine')
  await say($, 'go')
  await run($, world, 'mklink', () => {
    world.rm(`${ROOT}/data`)
    world.link(`${ROOT}/data`, 'C:/elsewhere')
  })
  const said = await type($, 'back 1 yes')
  expect(said).toContain(`a.txt: ${LINK}`)
  expect(world.files('C:/elsewhere')).toEqual({ 'a.txt': 'not yours to touch' })
  expect(holds(world, 'mine').length).toBeGreaterThan(0)
})

test("a link that took a new file's place is not moved", async ($, on) => {
  const world = setUp(on)
  world.write('C:/elsewhere/t.txt', 'target')
  await say($, 'go')
  await write($, `${ROOT}/n.txt`, 'claude')
  world.link(`${ROOT}/n.txt`, 'C:/elsewhere/t.txt')
  expect(await type($, 'back 1')).toContain(`n.txt: ${LINK}`)
  expect(world.at(`${ROOT}/n.txt`)?.link).toBe('C:/elsewhere/t.txt')
  expect(world.files('C:/elsewhere')).toEqual({ 't.txt': 'target' })
})

test('a link the person made where a folder was is named at once, with no question', async ($, on) => {
  const world = setUp(on)
  world.write('C:/elsewhere/a.txt', 'not yours to touch')
  world.write(`${ROOT}/data/a.txt`, 'mine')
  await say($, 'go')
  await run($, world, 'edit', () => world.write(`${ROOT}/data/a.txt`, 'claude'))
  world.rm(`${ROOT}/data`)
  world.link(`${ROOT}/data`, 'C:/elsewhere')
  const said = await type($, 'back 1')
  expect(said).toContain(`a.txt: ${LINK}`)
  expect(said).not.toContain('Look first')
  expect(world.files('C:/elsewhere')).toEqual({ 'a.txt': 'not yours to touch' })
})

test('an outside file whose folder became a link is not written through', async ($, on) => {
  const world = setUp(on)
  world.write('C:/pictures/out/letter.txt', 'dear')
  world.write('C:/elsewhere/letter.txt', 'another letter')
  await say($, 'go')
  await write($, 'C:/pictures/out/letter.txt', 'claude')
  world.rm('C:/pictures/out')
  world.link('C:/pictures/out', 'C:/elsewhere')
  const said = await type($, 'back 1')
  expect(said).toContain(LINK)
  expect(said).not.toContain('Look first')
  expect(world.files('C:/elsewhere')).toEqual({ 'letter.txt': 'another letter' })
})

test("Claude's Write through a link of the person's own can still be put back", async ($, on) => {
  const world = setUp(on)
  world.write('C:/pictures/team/x.txt', 'before')
  world.link(`${ROOT}/shared`, 'C:/pictures/team')
  await say($, 'go')
  await write($, `${ROOT}/shared/x.txt`, 'claude')
  expect(await type($, 'back 1')).toContain('Put back 1 file')
  expect(world.files('C:/pictures/team')).toEqual({ 'x.txt': 'before' })
})

test('a chat folder that is itself reached through a link works as before', async ($, on) => {
  const world = new World()
  world.root = 'C:/pictures/proj'
  setUp(on, world)
  world.rm('C:/pictures/proj')
  world.write('C:/pictures/real/a.txt', 'before')
  world.link('C:/pictures/proj', 'C:/pictures/real')
  await say($, 'go')
  await write($, 'C:/pictures/proj/a.txt', 'claude')
  expect(await type($)).toContain('1 file changed')
  // Kept as a file of the chat's folder, not as one from outside it.
  expect(holds(world, 'before').filter(name => name.includes('outside the folder'))).toEqual([])
  await type($, 'back 1')
  expect(world.files('C:/pictures/real')).toEqual({ 'a.txt': 'before' })
})

test('a link that comes onto the way after the plan is not written through', async ($, on) => {
  const world = setUp(on)
  world.write('C:/elsewhere/x.txt', 'not yours')
  world.write(`${ROOT}/one/x.txt`, 'mine one')
  world.write(`${ROOT}/two/x.txt`, 'mine two')
  await say($, 'go')
  await run($, world, 'rm', () => {
    world.rm(`${ROOT}/one/x.txt`)
    world.rm(`${ROOT}/two/x.txt`)
  })
  let isLinked = false
  world.fault = (_, to) => {
    if (isLinked || !to.startsWith(`${ROOT}/`)) return
    isLinked = true
    const other = to.includes('/one/') ? 'two' : 'one'
    world.rm(`${ROOT}/${other}`)
    world.link(`${ROOT}/${other}`, 'C:/elsewhere')
  }
  expect(await type($, 'back 1')).toContain(`x.txt: ${LINK}`)
  expect(world.files('C:/elsewhere')).toEqual({ 'x.txt': 'not yours' })
})

// ---- An older Claude Code ----

for (const name of ['copy', 'rename', 'remove']) {
  test(`without $.fs.${name} the mod says once that it needs a newer Claude Code, and does nothing else`, async ($, on) => {
    const world = setUp(on)
    world.missing.add(name)
    world.write(`${ROOT}/a.txt`, 'mine')
    await $.session.start({ source: 'startup' } as never).catch(() => undefined)
    await say($, 'go')
    await run($, world, 'rm', () => world.write(`${ROOT}/a.txt`, 'changed'))
    await write($, `${ROOT}/a.txt`, 'claude')
    await $.turn.complete({ answer: 'done' } as never)
    expect(world.toasts).toHaveLength(1)
    expect(world.toasts[0]).toContain('needs a newer Claude Code')
    expect(world.status.join()).toContain('NO copies')
    expect(await type($)).toContain('needs a newer Claude Code')
    expect(await type($, 'back 1')).toContain('NO copies are being made')
    expect(world.files(SAFETY)).toEqual({})
    expect(world.text(`${ROOT}/a.txt`)).toBe('claude')
  })
}

// ---- Read-only ----

test('a read-only file is put back: moved out of the way first, and undo works', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'claude')
  world.readonly.add(`${ROOT}/a.txt`)
  expect(await type($, 'back 1')).toContain('Put back 1 file')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'start' })
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'claude' })
})

test('a read-only file goes back to its place when the copy then fails', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'start')
  await say($, 'go')
  await write($, `${ROOT}/a.txt`, 'claude')
  world.readonly.add(`${ROOT}/a.txt`)
  // The first try to write is refused by the mark; the one into the empty place breaks.
  let tries = 0
  world.fault = (_, to) => {
    if (to === `${ROOT}/a.txt` && ++tries === 2) throw new Error('ENOSPC: no space left on device')
  }
  expect(await type($, 'back 1')).toContain('a.txt: the disk is full')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'claude' })
})
