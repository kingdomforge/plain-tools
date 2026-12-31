// One grid: the ways a command ends, against what comes next.
import { expect, test } from 'claude-code/testing'
import { cut, pick, ROOT, run, say, setUp, type, write } from './world'

// Every way a command can end, or not end, with every next step.
const WAYS = ['ends well', 'fails', 'is stopped', 'passes its time limit', 'keeps running in the background', 'ends later in the background', 'is cut off by the app closing']
const STEPS = ['a command', 'a Write', 'an Edit', 'an add-on tool', 'a new message', '"Put it back"']

// Forty-two cases one after the other take longer than the kit's five seconds.
test('every way a command ends, with every next step: the first version comes back, under its message', { timeoutMs: 120_000 }, async ($, on) => {
  const world = setUp(on)
  const cases = WAYS.flatMap(way => STEPS.map(step => ({ way, step })))
  const file = (at: number) => `${ROOT}/file ${at}.txt`
  cases.forEach((_, at) => world.write(file(at), `first ${at}`))
  const wrong: string[] = []
  for (const [at, { way, step }] of cases.entries()) {
    const name = `case ${at}.`
    await say($, name)
    const change = () => world.write(file(at), `changed by the command ${at}`)
    const end = () => $.turn.complete({ answer: 'done' } as never)
    if (way === 'ends well') await run($, world, name, change)
    else if (way === 'fails') {
      world.failed = true
      await run($, world, name, change)
      world.failed = false
    } else if (way === 'passes its time limit') {
      world.result = { backgroundTaskId: 'b' }
      await run($, world, name, () => {})
      world.result = {}
      change()
    } else if (way === 'keeps running in the background' || way === 'ends later in the background') {
      await run($, world, name, () => {}, { run_in_background: true })
      // One ends after Claude's answer; the other changes the file while Claude goes on.
      if (way === 'ends later in the background') await end()
      change()
    } else {
      await cut($, world, name, change)
      if (way === 'is cut off by the app closing') {
        // Opened again, the app has a new chat, and the person types first.
        world.sid = `after ${at}`
        await say($, `opened again ${at}`)
      }
    }
    if (step === 'a command') await run($, world, `${name} more`, () => world.write(file(at), `again ${at}`))
    else if (step === 'a Write') await write($, file(at), `by Claude ${at}`)
    else if (step === 'an Edit') await $.tool.call({ tool: 'Edit', file_path: file(at), old_string: 'changed', new_string: 'edited' })
    else if (step === 'an add-on tool') await $.tool.call({ tool: 'mcp__files__write_file', path: file(at), content: `by the add-on ${at}` } as never)
    else if (step === 'a new message') {
      await say($, `after ${at}`)
      await write($, file(at), `by Claude ${at}`)
    }
    const listed = await type($)
    const number = pick(listed, `"${name}"`)
    if (!number) wrong.push(`${way} + ${step}: not under its message`)
    else if ((await type($, `back ${number}`)).endsWith(' yes')) await type($, `back ${number} yes`)
    if (number && world.text(file(at)) !== `first ${at}`) wrong.push(`${way} + ${step}: came back as "${world.text(file(at))}"`)
    // Two days on: what one case left running is let go before the next.
    world.time += 2 * 24 * 60 * 60 * 1000
  }
  expect(wrong).toEqual([])
})
