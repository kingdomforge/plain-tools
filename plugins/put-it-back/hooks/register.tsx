// THE START. The app allows one listener for each kind of event, so they are all
// here and each passes on to the part that does the work:
//   paths.ts    paths and names             scan.ts     what gets a copy, and the limits
//   disk.ts     touching files              store.ts    the folder of copies
//   watch.ts    before and after a change   putback.ts  restoring
//   clear.ts    old copies                  view.ts     the numbers to show
//   panel.tsx   the panel                   actions.ts  what the buttons do
import { type EngineInterface, type PromptOrigin, type Register } from 'claude-code'

import { answer, freshSpace, lookNow, PANE, press } from './actions'
import type { Kept, Notes, ViewPoint } from '../types'
import { why } from './disk'
import { join } from './paths'
import { cutLine, drawPanel, emptyLine, KEPT_TITLE, keptLines, notCovered } from './panel'
import { getNotes, getPanel, getView, setAt, setNotes } from './state'
import { place, type Place } from './store'
import { alsoUndoes, counted, refresh } from './view'
import {
  addNotes, afterCommand, afterFile, beforeCommand, beforeFile, inTurn, live, settle, waiting, type Command, type Write,
} from './watch'

const NOT_THE_PERSON = ['task-notification', 'scheduled-trigger', 'peer', 'peer-send-message', 'projects-relay', 'coordinator', 'observer', 'observer-activity']
const isFromPerson = (origin: PromptOrigin | undefined): boolean =>
  !origin || (origin.kind === 'plugin' ? origin.asUser === true : !NOT_THE_PERSON.includes(origin.kind))

// Add-on tools whose names say they write something.
const WRITES = /write|edit|creat|move|renam|delet|remov|save|copy|export|download|upload|execut|run|shell|command|updat|append|patch|generat|render|convert/i

// A step that was stopped takes the mod's own calls with it: that is no trouble of
// the mod's, and what was changed is picked up at the next look.
// Only the signal says so: an error's text can hold any folder's name.
const isStopped = (signal?: AbortSignal): boolean => signal?.aborted === true

// An older Claude Code has no $.fs.copy, rename or remove. Without them no copy
// can be made: the mod says so once and then does nothing else.
export const TOO_OLD = 'Put it back needs a newer Claude Code (it was tested with 2.1.354). This one cannot copy files for it: NO copies are being made, and nothing can be put back. Update Claude Code.'
let age: Promise<boolean> | undefined

// Nothing is at these paths, so a call that is there just fails; a missing one says so.
async function lacksCalls($: EngineInterface): Promise<boolean> {
  const none = join((await place($)).safety, 'nothing here/none')
  const calls = [() => $.fs.copy(none, `${none} 2`), () => $.fs.rename(none, `${none} 2`), () => $.fs.remove(none)]
  for (const call of calls) {
    try {
      await call()
    } catch (error) {
      if (/not a function/.test(String(error))) return true
    }
  }
  return false
}

function isTooOld($: EngineInterface): Promise<boolean> {
  return (age ??= lacksCalls($).then(
    isOld => {
      if (isOld) {
        $.ui.toast(TOO_OLD)
        $.ui.status('Put it back makes NO copies: it needs a newer Claude Code')
      }
      return isOld
    },
    // Not even the folder of copies could be named: that is said elsewhere, and asked again.
    () => {
      age = undefined
      return false
    },
  ))
}

// The mod's own trouble never stops Claude's work. It is said in the panel.
async function broke($: EngineInterface, error: unknown, signal?: AbortSignal): Promise<void> {
  if (isStopped(signal)) return
  const reason = why(error)
  const notes = await getNotes($)
  if (notes.broken === '') $.ui.toast(`No copy is being made (${reason}).`)
  await setNotes($, { ...notes, broken: reason })
}

async function working($: EngineInterface): Promise<void> {
  const notes = await getNotes($)
  if (notes.broken !== '') await setNotes($, { ...notes, broken: '' })
}

// Whether a tool has run since the panel last added up the size of the copies.
let hasGrown = false

// Pick up what a command left unreported, outside of a tool call.
async function settleNow($: EngineInterface): Promise<void> {
  const p = await place($)
  if ((await waiting($, p)).length === 0) return
  await inTurn(async () => {
    if (await settle($, p)) await refresh($, p)
  })
}

type Next = { signal?: AbortSignal }

// Copy before, let the tool run, then see what changed. `note` names what was
// written down about a running command.
async function around<Held extends object | undefined, Result>(
  $: EngineInterface, next: Next, before: (p: Place) => Promise<Held>, run: () => Promise<Result>,
  after: (p: Place, held: Held, ran: Result) => Promise<unknown>, note: (held: Held) => string | undefined = () => undefined,
): Promise<Result> {
  hasGrown = true
  let held: { p: Place; value: Held } | undefined
  try {
    held = await inTurn(async () => {
      const p = await place($)
      return { p, value: await before(p) }
    })
    await working($)
  } catch (error) {
    await broke($, error, next.signal).catch(() => undefined)
  }
  try {
    const ran = await run()
    // Stopped: nothing can be read now. What was written down is compared later.
    if (held && !next.signal?.aborted) {
      const { p, value } = held
      try {
        await inTurn(async () => {
          // `false` says that nothing changed, so the numbers stand.
          if ((await after(p, value, ran)) !== false) await refresh($, p)
        })
      } catch (error) {
        await broke($, error, next.signal).catch(() => undefined)
      }
    }
    return ran
  } finally {
    const path = held && note(held.value)
    if (path) live.delete(path)
  }
}

function writingOne<Result>($: EngineInterface, next: Next, path: string, run: () => Promise<Result>): Promise<Result> {
  return around($, next, p => beforeFile($, p, path), run, async (p, write) => (write ? afterFile($, p, write) : undefined))
}

// The app moves a command to the background by itself too, at its time limit.
const goesOn = (ran: unknown): boolean => (ran as { result?: { backgroundTaskId?: string } } | undefined)?.result?.backgroundTaskId !== undefined

async function running<Result>($: EngineInterface, next: Next, command: string, isLeftRunning: boolean, run: () => Promise<Result>) {
  return around(
    $,
    next,
    p => beforeCommand($, p, command),
    run,
    async (p, held: Command, ran) => {
      const isOpen = isLeftRunning || goesOn(ran)
      if (isOpen) await setNotes($, { ...(await getNotes($)), late: true })
      return afterCommand($, p, held, isOpen)
    },
    held => held.note,
  )
}

// Full paths named anywhere in an add-on tool's input.
function pathsIn(value: unknown, depth = 0): string[] {
  if (typeof value === 'string') return value.length < 400 && /^([A-Za-z]:[\\/]|\/[^/])[^\n]*$/.test(value) ? [value] : []
  if (depth > 2 || value === null || typeof value !== 'object') return []
  return Object.values(value).flatMap(one => pathsIn(one, depth + 1))
}

function textAnswer(points: ViewPoint[], notes: Notes, kept: Kept[], rest: string[]): string {
  const list = points.map((point, at) => {
    const without = point.files.filter(file => file.what === 'nocopy').map(file => file.shown)
    const more = alsoUndoes(point)
    return `${at + 1}. ${point.title}: ${counted(point)}${without.length ? ` (no copy of ${without.slice(0, 8).join(', ')})` : ''}${more ? `. ${more}` : ''}`
  })
  return [
    ...(notes.cut ? [cutLine(list.length)] : []),
    ...(list.length ? ['What can be put back:', ...list, 'To put things back, type: /put-it-back back 1 (or another number).'] : emptyLine(notes) ? [emptyLine(notes)] : []),
    ...(keptLines(kept).length ? [`${KEPT_TITLE}:`, ...keptLines(kept)] : []),
    'Not covered:',
    ...rest,
  ].join('\n')
}

// "/put-it-back" opens the panel; where nothing can be drawn it answers in text.
async function command($: EngineInterface, args: string): Promise<string> {
  const p = await place($)
  const [word, number, yes] = args.trim().split(/\s+/)
  await inTurn(() => lookNow($, p))
  const view = await getView($)

  if (word === 'back') {
    const point = view.points[Number(number) - 1]
    if (!point) return 'There is no such number. Type /put-it-back to see the list.'
    // The same path as the button, with the same questions.
    if (yes === 'yes') {
      await press($, point.id)
      const { ask } = await getPanel($)
      if (ask?.kind === 'putback') await answer($, 'all')
    } else await press($, point.id)
    const { ask, said } = await getPanel($)
    if (ask?.kind === 'putback') {
      return ['Look first:', ...ask.listed, `To put back all ${ask.files} anyway, type: /put-it-back back ${number} yes`].join('\n')
    }
    return said
  }

  const { isPlaced } = await $.ui.open({ id: PANE, title: 'Put it back' })
  if (isPlaced) return 'The panel is open.'
  const notes = await getNotes($)
  const panel = await getPanel($)
  const broken = notes.broken ? [`No copy is being made right now: ${notes.broken}.`] : []
  return [...broken, textAnswer(view.points, notes, view.kept, [...notCovered(notes, false, view.kept), `Copies take ${panel.space}, in: ${panel.copies}`])].join('\n')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'put-it-back', description: 'Put your files back the way they were before Claude changed them' })
    if (await isTooOld($)) return next(e)
    await place($).then(p => refresh($, p)).catch(() => undefined)
    // After a restart: a command may have been cut off when the app closed.
    await settleNow($).catch(() => undefined)
    return next(e)
  })

  // /clear, /resume and /branch empty what the chat remembers: look again.
  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    if (await isTooOld($)) return next(e)
    await place($).then(p => refresh($, p)).catch(() => undefined)
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (await isTooOld($)) return next(e)
    await settleNow($).catch(() => undefined)
    if (!e.isMeta && isFromPerson(e.origin) && !e.text.startsWith('/put-it-back')) {
      const now = await $.clock.now()
      await setAt($, { id: `${now}`, time: now, text: e.text.slice(0, 200) }).catch(() => undefined)
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const run = () => next(e)
    if (await isTooOld($)) return run()
    const tool = String(e.tool)
    if (e.tool === 'Write' || e.tool === 'Edit') return writingOne($, next, e.file_path, run)
    if (e.tool === 'NotebookEdit') return writingOne($, next, e.notebook_path, run)
    if (e.tool === 'Bash' || e.tool === 'PowerShell') return running($, next, e.command, e.run_in_background === true, run)
    if (e.tool === 'Monitor') return e.command === undefined ? run() : running($, next, e.command, true, run)
    if (tool.startsWith('mcp__') && WRITES.test(tool.split('__').slice(2).join('__'))) {
      const { tool: _tool, tool_use_id: _id, agentId: _agent, ...input } = e as Record<string, unknown>
      const paths = [...new Set(pathsIn(input))].slice(0, 10)
      return around(
        $,
        next,
        async p => {
          const writes: Write[] = []
          for (const path of paths) {
            const write = await beforeFile($, p, path).catch(() => undefined)
            if (write) writes.push(write)
          }
          return { writes, folder: await beforeCommand($, p, '') }
        },
        run,
        async (p, held, ran) => {
          for (const write of held.writes) await afterFile($, p, write)
          return (await afterCommand($, p, held.folder, goesOn(ran))) || held.writes.length > 0
        },
        held => held.folder.note,
      )
    }
    return run()
  })

  on('turn.complete', async ($, e, next) => {
    if (await isTooOld($)) return next(e)
    await inTurn(async () => {
      const p = await place($)
      if (await settle($, p)) await refresh($, p)
      const isLate = (await getNotes($)).late
      // Adding up takes time with many copies: only after a turn that may have added some.
      if (hasGrown || isLate) await freshSpace($, p)
      hasGrown = false
    }).catch(error => (isStopped(next.signal) ? undefined : addNotes($, 'failed', [`the last look at the folder (${why(error)})`])))
    return next(e)
  })

  on('command.run', { command: 'put-it-back' }, async ($, e) => {
    try {
      if (await isTooOld($)) return { text: TOO_OLD }
      return { text: await command($, e.args) }
    } catch (error) {
      return { text: `Put it back could not read its copies: ${why(error)}.` }
    }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e) => drawPanel($, e))

  // A small button, only while there is something to put back.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const top = (await getView($)).points.find(point => point.fresh && point.changed + point.deleted + point.made > 0)
    if (!top) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={2} justifyContent="flex-end">
        <Text dimColor>{top.isUndo ? 'Files were put back. This can be undone.' : counted(top)}</Text>
        <Button
          key="put-it-back"
          onPress={async () => {
            await place($).then(p => inTurn(() => lookNow($, p))).catch(() => undefined)
            await $.ui.open({ id: PANE, title: 'Put it back' })
          }}
        >
          Put it back
        </Button>
      </Box>
    )
  })
}
