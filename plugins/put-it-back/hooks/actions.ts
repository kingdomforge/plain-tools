// What the buttons and the typed command do.
import type { EngineInterface } from 'claude-code'

import { why } from './disk'
import { day, many, nameOf, size } from './paths'
import { OLD_AFTER, oldCopies, removeCopies, spaceUsed } from './clear'
import { findPoint, plan, putBack, shownPath, type Plan } from './putback'
import { getPanel, setPanel } from './state'
import { place, type Note, type Place } from './store'
import { refresh } from './view'
import { inTurn, lookAtFolder, settle, showNotes } from './watch'

export const PANE = 'put-it-back'

// Every button goes through here: one at a time, and nothing fails silently.
async function act($: EngineInterface, job: (p: Place) => Promise<void>): Promise<void> {
  await inTurn(async () => {
    try {
      const p = await place($)
      await job(p)
      await refresh($, p)
      await freshSpace($, p)
    } catch (error) {
      await setPanel($, { ask: null, said: `That did not work: ${why(error)}.` })
    }
  })
}

async function carryOut($: EngineInterface, p: Place, what: Plan, target: Note): Promise<string> {
  if (what.items.length === 0) {
    return what.cannot.length > 0 ? `Nothing was put back: there is no copy of ${what.cannot.map(one => nameOf(one.path)).join(', ')}.` : 'Everything is already as it was.'
  }
  // The words of the message itself, so that undoing again and again stays readable.
  const words = target.text.trim().split(/\s+/).slice(0, 7).join(' ')
  const { done, failed } = await putBack($, p, what, words, `putting back ${words}`)
  const before = target.kind === 'putback' ? `the way ${done === 1 ? 'it was' : 'they were'} before you put things back` : `as before ${words ? `"${words}"` : "Claude's change"}`
  const parts = [`Put back ${many(done, 'file')}, ${before}.`]
  if (done > 0) parts.push('To undo, press "Put it back" on "Before you put things back".')
  if (failed.length > 0) parts.push(`Not put back: ${failed.slice(0, 5).join('; ')}${failed.length > 5 ? ` and ${failed.length - 5} more` : ''}.`)
  if (what.cannot.length > 0) parts.push(`No copy, so left as they are: ${what.cannot.slice(0, 5).map(one => nameOf(one.path)).join(', ')}.`)
  return parts.join(' ')
}

// The files that need a yes first, in words.
function doubts(p: Place, what: Plan): string[] {
  return what.items
    // One that will be left alone needs no yes.
    .filter(one => !one.blocked && (one.byYou || one.cut || one.otherChat))
    .map(one => {
      const reason = one.cut ? 'a step was cut off, so this may include a change of yours' :
        one.under ? `would replace ${nameOf(one.under)} (one file to this computer), which is not as Claude left it` :
        one.byYou ? 'changed since Claude changed it' : 'changed by another chat'
      return `${shownPath(p, one.path)} - ${reason}`
    })
}

async function start(
  $: EngineInterface, p: Place, id: string, only: string | undefined, answered?: 'all' | 'leave', shown: string[] = [],
): Promise<string> {
  await settle($, p)
  const { all, from } = await findPoint($, p, id)
  if (from < 0) return 'Those copies are not there any more.'
  const what = await plan($, p, all, from, only)
  const listed = doubts(p, what)
  // Also after a yes: a file that joined the list since then has not been asked about.
  if (listed.length > 0 && (!answered || (answered === 'all' && listed.some(line => !shown.includes(line))))) {
    await setPanel($, { ask: { kind: 'putback', from: id, path: only ?? '', files: what.items.length, listed }, said: '' })
    return ''
  }
  if (answered === 'leave') what.items = what.items.filter(one => !one.byYou && !one.cut && !one.otherChat)
  const said = answered === 'leave' && what.items.length === 0 ? 'Nothing was changed.' : await carryOut($, p, what, all[from]!.note)
  await setPanel($, { ask: null, said })
  return said
}

export function press($: EngineInterface, id: string, only?: string): Promise<void> {
  return act($, async p => void (await start($, p, id, only)))
}

export function answer($: EngineInterface, choice: 'all' | 'leave'): Promise<void> {
  return act($, async p => {
    const { ask } = await getPanel($)
    if (ask?.kind === 'putback') await start($, p, ask.from, ask.path || undefined, choice, ask.listed)
  })
}

export function cancel($: EngineInterface): Promise<void> {
  return act($, () => setPanel($, { ask: null, said: 'Nothing was changed.' }))
}

export function toggle($: EngineInterface, key: string): Promise<void> {
  return act($, async () => {
    const { open } = await getPanel($)
    // One message is open at a time, so that the drawing stays small enough.
    const kept = key === 'names' ? open : open.filter(one => one === 'names')
    await setPanel($, { page: 0, open: open.includes(key) ? open.filter(one => one !== key) : [...kept, key] })
  })
}

export function turn($: EngineInterface, page: number): Promise<void> {
  return act($, () => setPanel($, { page }))
}

export function older($: EngineInterface): Promise<void> {
  return act($, async () => setPanel($, { shown: (await getPanel($)).shown + 8 }))
}

export function askClear($: EngineInterface): Promise<void> {
  return act($, async p => {
    const now = await $.clock.now()
    const old = await oldCopies($, p, now)
    if (old.dirs.length === 0) return setPanel($, { ask: null, said: 'There are no copies older than 30 days.' })
    await setPanel($, {
      said: '',
      ask: { kind: 'clear', dirs: old.dirs, messages: old.messages, files: old.files, bytes: old.bytes, before: day(now - OLD_AFTER) },
    })
  })
}

export function clearNow($: EngineInterface): Promise<void> {
  return act($, async p => {
    const { ask } = await getPanel($)
    if (ask?.kind !== 'clear') return
    // Looked at again: another chat may have used a folder since the question.
    const still = new Set((await oldCopies($, p, await $.clock.now())).dirs)
    const failed = await removeCopies($, p, ask.dirs.filter(dir => still.has(dir)))
    await setPanel($, {
      ask: null,
      said: failed > 0 ? `Some old copies could not be removed (${failed} folders).` : `Removed ${size(ask.bytes)} of old copies.`,
    })
  })
}

export async function measureSpace($: EngineInterface, p: Place): Promise<void> {
  await setPanel($, { space: size(await spaceUsed($, p)), copies: p.safety })
}

// Once the panel has been opened in this chat, the size it shows is kept up to date.
export async function freshSpace($: EngineInterface, p: Place): Promise<void> {
  if ((await getPanel($)).space !== '') await measureSpace($, p)
}

// What the panel shows when it opens: the folder as it is now.
export async function lookNow($: EngineInterface, p: Place): Promise<void> {
  const found = await lookAtFolder($, p)
  await settle($, p, { found })
  await showNotes($, p, found, [], true)
  await setPanel($, { said: '', ask: null })
  await refresh($, p)
  await measureSpace($, p)
}
