// What is still true when something does not end as expected: a command that never
// reports back, a disk that fills up, two things at once. One test for each way the
// mod once lost a file or hid a change.
import { expect, test } from 'claude-code/testing'
import { cut, PANE, ROOT, run, SAFETY, say, setUp, type, write, type World } from './world'

const holds = (world: World, text: string) => Object.entries(world.files(SAFETY)).filter(([, held]) => held === text).map(([name]) => name)
const two = (world: World) => {
  world.write(`${ROOT}/a.txt`, 'aaa')
  world.write(`${ROOT}/b.txt`, 'bbb')
}
const damage = (world: World) => () => {
  world.rm(`${ROOT}/a.txt`)
  world.write(`${ROOT}/b.txt`, 'changed')
}
const GIVEN_BACK = { 'a.txt': 'aaa', 'b.txt': 'bbb' }

test('a command that is stopped: everything it did is listed under its message and comes back', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'clean')
  await cut($, world, 'rm', damage(world))
  const listed = await type($)
  expect(listed).toContain('A step was cut off')
  expect(listed).toContain('"clean"')
  expect(listed).toContain('1 file changed, 1 deleted')
  expect(listed).not.toContain('Nothing to put back')
  expect(await type($, 'back 1')).toContain('a step was cut off')
  await type($, 'back 1 yes')
  expect(world.files(ROOT)).toEqual(GIVEN_BACK)
})

test('a stopped command is picked up by the next message, not by opening the panel', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'clean')
  await cut($, world, 'rm', damage(world))
  await say($, 'go on')
  const ui = await $.ui.mount({ plugin: 'put-it-back', component: 'AbovePrompt', surface: 'desktop', props: {} } as never)
  expect(await ui.find({ type: 'Text', text: /1 deleted/ })).toBeDefined()
})

test('after a restart, a command the closed app cut off is listed', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'clean')
  await cut($, world, 'rm', damage(world))
  world.sid = 'bbbb2222'
  await run($, world, 'ls', () => {})
  // Under the folder of the chat that ran it, not in a second one.
  expect(world.points().filter(name => name.includes('clean'))).toHaveLength(1)
  expect(world.points().filter(name => name.includes('clean [aaaa]'))).toHaveLength(1)
  const listed = await type($)
  expect(listed).toContain('"clean"')
  expect(listed).toContain('1 file changed, 1 deleted')
})

test('a command the app moved to the background at its time limit is still watched', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'clean')
  world.result = { backgroundTaskId: 'b1' }
  await run($, world, 'slow', () => {})
  world.result = {}
  damage(world)()
  await say($, 'look')
  await run($, world, 'ls', () => {})
  const listed = await type($)
  expect(listed).toContain('"clean"')
  expect(listed).toContain('1 file changed, 1 deleted')
  expect(listed).not.toContain('Nothing to put back')
  await type($, 'back 1 yes')
  expect(world.files(ROOT)).toEqual(GIVEN_BACK)
})

test('cut off with nothing found yet, the panel does not say there is nothing', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'clean')
  await cut($, world, 'sleep', () => {})
  const listed = await type($)
  expect(listed).toContain('No changed file has been found so far')
  expect(listed).not.toContain('Nothing to put back')
})

test('a Write and an add-on tool that never report back are listed too', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'clean')
  world.stops = true
  await expect(write($, `${ROOT}/a.txt`, 'written')).rejects.toThrow()
  await expect($.tool.call({ tool: 'mcp__files__write_file', path: 'C:/elsewhere/c.txt', content: 'new' } as never)).rejects.toThrow()
  world.stops = false
  const listed = await type($)
  expect(listed).toContain('1 file changed, 1 new')
  await type($, 'back 1 yes')
  expect(world.files(ROOT)).toEqual(GIVEN_BACK)
  expect(world.at('C:/elsewhere/c.txt')).toBeUndefined()
})

test('a file renamed only in capitals keeps a usable copy', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/Budget.txt`, '100')
  world.write(`${ROOT}/Letter.txt`, 'Dear Ann')
  await say($, 'one')
  await run($, world, 'ls', () => {})
  world.mv(`${ROOT}/Budget.txt`, `${ROOT}/budget.txt`)
  world.write(`${ROOT}/budget.txt`, '250')
  world.mv(`${ROOT}/Letter.txt`, `${ROOT}/letter.txt`)
  await say($, 'two')
  await run($, world, 'ls', () => {})
  await run($, world, 'tidy', () => {
    world.rm(`${ROOT}/letter.txt`)
    world.write(`${ROOT}/budget.txt`, 'ruined')
  })
  expect(await type($)).not.toContain('with no copy')
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'budget.txt': '250', 'letter.txt': 'Dear Ann' })
  expect(holds(world, '100').length).toBeGreaterThan(0)
})

test('a newer version another chat put into "Latest copy" is kept as what it is', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/both.txt`, 'v0')
  await say($, 'one')
  await run($, world, 'ls', () => {})
  // A second look: from here this chat remembers what "Latest copy" holds.
  await run($, world, 'ls', () => {})
  // The other chat changes the file, copies it (saying so), and changes it again.
  world.write(`${ROOT}/both.txt`, 'v1-long')
  const v1 = world.at(`${ROOT}/both.txt`)!
  world.write(`${world.project()}/Latest copy/both.txt`, v1.text, v1.size, v1.mtime)
  world.write(`${world.project()}/latest stamp.txt`, 'the other chat')
  world.write(`${ROOT}/both.txt`, 'v2-longer')
  await run($, world, 'ls', () => {})
  expect(holds(world, 'v1-long').filter(name => name.includes(`also kept/${v1.mtime}-${v1.size}/`))).toHaveLength(1)
})

for (const second of ['a command', 'a Write']) {
  test(`${second} while a command still runs: "Put it back" gives the first state`, async ($, on) => {
    const world = setUp(on)
    world.write(`${ROOT}/a.txt`, 'v0')
    await say($, 'one')
    let go = () => {}
    let started = () => {}
    const gate = new Promise<void>(done => (go = done))
    const hasStarted = new Promise<void>(done => (started = done))
    const first = run($, world, 'A', (async () => {
      world.write(`${ROOT}/a.txt`, 'half')
      started()
      await gate
    }) as () => void)
    await hasStarted
    if (second === 'a Write') await write($, `${ROOT}/a.txt`, 'full')
    else await run($, world, 'B', () => world.write(`${ROOT}/a.txt`, 'full'))
    go()
    await first
    await type($, 'back 1')
    expect(world.text(`${ROOT}/a.txt`)).toBe('v0')
  })
}

test('a file that made place for a folder of its name is listed and comes back', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/notes`, 'my notes')
  world.write(`${ROOT}/x.txt`, 'x')
  await say($, 'make a folder')
  await run($, world, 'mkdir', () => {
    world.rm(`${ROOT}/notes`)
    world.write(`${ROOT}/notes/a.txt`, 'new')
    world.write(`${ROOT}/x.txt`, 'y')
  })
  expect(await type($)).toContain('1 file changed, 1 deleted, 1 new')
  // The copies make room too: the new file gets one, and so does the file again.
  await run($, world, 'ls', () => {})
  expect(await type($)).not.toContain('Could not be copied')
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ notes: 'my notes', 'x.txt': 'x' })
  await run($, world, 'ls', () => {})
  expect(await type($)).not.toContain('Could not be copied')
})

for (const tool of ['a command', 'a Write']) {
  test(`${tool} when the second copy cannot be made: the first one stays and is used`, async ($, on) => {
    const world = setUp(on)
    world.write(`${ROOT}/a.txt`, 'v0')
    await say($, 'one')
    await run($, world, 'ls', () => {})
    world.fault = (_, to) => {
      if (to.includes('/before/')) throw new Error('ENOSPC: no space left on device')
    }
    if (tool === 'a Write') await write($, `${ROOT}/a.txt`, 'v1')
    else await run($, world, 'change', () => world.write(`${ROOT}/a.txt`, 'v1'))
    expect(holds(world, 'v0').length).toBeGreaterThan(0)
    world.fault = undefined
    await type($, 'back 1')
    expect(world.text(`${ROOT}/a.txt`)).toBe('v0')
  })
}

test('"Put it back" that fails half way can be undone for that file too', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'v0 v0 v0')
  world.write(`${ROOT}/b.txt`, 'b0')
  await say($, 'one')
  await write($, `${ROOT}/a.txt`, 'claude')
  await write($, `${ROOT}/b.txt`, 'b1')
  world.fault = (_, to) => {
    if (to === `${ROOT}/a.txt`) {
      world.write(to, 'v0 ')
      throw new Error('ENOSPC: no space left on device')
    }
  }
  expect(await type($, 'back 1')).toContain('Not put back: a.txt')
  world.fault = undefined
  await type($, 'back 1')
  expect(world.files(ROOT)).toEqual({ 'a.txt': 'claude', 'b.txt': 'b1' })
})

test('the first copy says why it takes a while, and only the first one', async ($, on) => {
  const world = setUp(on)
  for (let number = 0; number < 1200; number++) world.write(`${ROOT}/${number}.txt`, 'x')
  world.timer = Promise.resolve()
  await say($, 'one')
  await run($, world, 'ls', () => {})
  expect(world.status).toEqual(['Making safety copies of 1,200 files, only this first time', undefined])
  world.write(`${ROOT}/more.txt`, 'x')
  await run($, world, 'ls', () => {})
  expect(world.status).toHaveLength(2)
})

test('a row says that it also undoes later messages', async ($, on) => {
  const world = setUp(on)
  world.isPlaced = true
  two(world)
  await say($, 'one')
  await write($, `${ROOT}/a.txt`, 'a1')
  await say($, 'two')
  await write($, `${ROOT}/b.txt`, 'b1')
  await type($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: 'Goes back to before this message, also undoing 1 later message' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /also undoing 2/ })).toBeUndefined()
})

test('undoing again and again keeps names a person can read', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'v0')
  await say($, 'two')
  await write($, `${ROOT}/a.txt`, 'v1')
  await type($, 'back 1')
  await type($, 'back 1')
  const said = await type($, 'back 1')
  expect(said).toContain('Put back 1 file, the way it was before you put things back.')
  expect(world.points().filter(name => name.includes('putting back putting back'))).toEqual([])
  expect(world.points().filter(name => name.includes('putting back two'))).toHaveLength(3)
})

test('a message that changed nothing is no row, though old copies were set aside there', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'one')
  await run($, world, 'ls', () => {})
  world.write(`${ROOT}/a.txt`, 'my own edit')
  await say($, 'look only')
  await run($, world, 'ls', () => {})
  await say($, 'change')
  await write($, `${ROOT}/b.txt`, 'b1')
  const listed = await type($)
  expect(listed).toContain('"change"')
  expect(listed).not.toContain('look only')
})

test("another chat's running command is not called cut off, and makes no second row", async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'one')
  await write($, `${ROOT}/a.txt`, 'a1')
  let go = () => {}
  let started = () => {}
  const gate = new Promise<void>(done => (go = done))
  const hasStarted = new Promise<void>(done => (started = done))
  const theirs = run($, world, 'slow', (async () => {
    started()
    await gate
    world.write(`${ROOT}/b.txt`, 'b1')
  }) as () => void)
  await hasStarted
  // The note on the disk, as a second chat would find it.
  const note = Object.keys(world.files(SAFETY)).find(name => name.includes('running/'))!
  const held = world.files(SAFETY)[note]!
  world.write(`${SAFETY}/${note.replace('.json', ' other.json')}`, held.replace('"session":"aaaa1111"', '"session":"cccc3333"'))
  const quiet = await type($)
  expect(quiet).not.toContain('cut off (')
  go()
  await theirs
  expect(world.points().filter(name => name.includes('one'))).toHaveLength(1)
})

test('a yes covers what was listed: a file changed since the question is asked about too', async ($, on) => {
  const world = setUp(on)
  two(world)
  await say($, 'one')
  await write($, `${ROOT}/a.txt`, 'a1')
  await write($, `${ROOT}/b.txt`, 'b1')
  world.write(`${ROOT}/a.txt`, 'mine')
  expect(await type($, 'back 1')).toContain('a.txt - changed since')
  world.isPlaced = true
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: `back:${world.points()[0]!.split('/').at(-1)}` })
  world.write(`${ROOT}/b.txt`, 'mine too')
  await ui.press({ key: 'yes' })
  expect(await ui.find({ type: 'Text', text: /b\.txt - changed since/ })).toBeDefined()
  expect(world.text(`${ROOT}/b.txt`)).toBe('mine too')
  await ui.press({ key: 'yes' })
  expect(world.files(ROOT)).toEqual(GIVEN_BACK)
})

test('"Clear old copies" leaves a folder another chat has used since the question', async ($, on) => {
  const world = setUp(on)
  world.isPlaced = true
  const idle = `${SAFETY}/other (abc123)`
  world.write(`${idle}/about this folder.txt`, 'about')
  world.write(`${idle}/Latest copy/x.txt`, 'x')
  world.time += 31 * 24 * 60 * 60 * 1000
  await type($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'clear' })
  world.write(`${idle}/about this folder.txt`, 'about')
  await ui.press({ key: 'clear-yes' })
  expect(world.text(`${idle}/Latest copy/x.txt`)).toBe('x')
})

test('with a file it could not copy, the panel does not say there is nothing', async ($, on) => {
  const world = setUp(on)
  two(world)
  world.locked.add(`${ROOT}/a.txt`)
  await say($, 'one')
  await run($, world, 'ls', () => {})
  const listed = await type($)
  expect(listed).toContain('some files have no copy')
  expect(listed).not.toContain('Nothing to put back yet')
})

test('after another chat has changed "Latest copy", this chat reads it again', async ($, on) => {
  const world = setUp(on)
  world.write(`${ROOT}/a.txt`, 'v0')
  await say($, 'one')
  await run($, world, 'ls', () => {})
  // A second look: from here this chat remembers what "Latest copy" holds.
  await run($, world, 'ls', () => {})
  // The other chat puts another version there and says so.
  world.write(`${world.project()}/Latest copy/a.txt`, 'theirs')
  world.write(`${world.project()}/latest stamp.txt`, 'the other chat')
  await run($, world, 'change', () => world.write(`${ROOT}/a.txt`, 'v2-longer'))
  expect(await type($)).not.toContain('with no copy')
  await type($, 'back 1')
  expect(world.text(`${ROOT}/a.txt`)).toBe('v0')
})

test('a folder called "Cancelled orders" does not hide that no copy is being made', async ($, on) => {
  const world = setUp(on)
  world.root = 'C:/Cancelled orders'
  world.mkdir(world.root)
  world.write(`${world.root}/a.txt`, 'v0')
  world.trouble = path => {
    if (path.startsWith(`${SAFETY}/Cancelled`)) throw new Error(`EIO: i/o error, write '${path}'`)
  }
  await run($, world, 'rm', () => world.rm(`${world.root}/a.txt`))
  expect(await type($)).toContain('No copy is being made')
})

test('the reason a copy failed is not read from the name of a folder', async ($, on) => {
  const world = setUp(on)
  world.root = 'C:/ENOSPC reports'
  world.mkdir(world.root)
  world.write(`${world.root}/a.txt`, 'v0')
  world.fault = () => {
    // The words the app really uses: the path first, the code last.
    throw new Error(`put-it-back: $.fs.copy(${world.root}/a.txt) failed: EBUSY`)
  }
  await say($, 'one')
  await write($, `${world.root}/a.txt`, 'v1')
  expect(world.toasts.join(' ')).toContain('another program holds the file')
  expect(world.toasts.join(' ')).not.toContain('the disk is full')
})
