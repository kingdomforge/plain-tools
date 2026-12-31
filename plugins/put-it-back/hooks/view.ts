// What the panel and the text answer say. The numbers come from the same plan
// that "Put it back" follows.
import type { EngineInterface } from 'claude-code'

import type { Kept, View, ViewFile, ViewPoint } from '../types'
import { same, type Listings } from './disk'
import { clockTime, many, nameOf } from './paths'
import { plan, shownPath, type Plan } from './putback'
import { getPanel, setView } from './state'
import { pointNames, points, type Note, type Place, type Point } from './store'

export const FILES_KEPT = 400

export function title(note: Note, now: number, session: string): string {
  const when = clockTime(note.time, now)
  const words = note.text.length > 60 ? `${note.text.slice(0, 57)}...` : note.text
  const other = note.session === session ? '' : ' - another chat'
  if (note.kind === 'putback') return `Before you put things back (${when})${other}`
  return words ? `Before your message "${words.replace(/\s+/g, ' ')}" (${when})${other}` : `Before Claude's change (${when})${other}`
}

export function alsoUndoes(point: { later: number; isUndo: boolean }): string {
  if (point.later === 0) return ''
  return `Goes back to before ${point.isUndo ? 'you put things back' : 'this message'}, also undoing ${many(point.later, 'later message')}`
}

export function counted(one: { changed: number; deleted: number; made: number; nocopy: number }): string {
  const parts = []
  if (one.changed) parts.push(`${many(one.changed, 'file')} changed`)
  if (one.deleted) parts.push(`${one.deleted} deleted`)
  if (one.made) parts.push(`${one.made} new`)
  if (one.nocopy) parts.push(`${one.nocopy} with no copy`)
  return parts.join(', ')
}

function filesOf(p: Place, what: Plan): ViewFile[] {
  const files: ViewFile[] = what.items.map(item => ({
    path: item.path,
    shown: shownPath(p, item.path),
    what: item.target.kind === 'none' ? 'new' : item.now.kind === 'none' || item.under !== undefined ? 'deleted' : 'changed',
  }))
  files.push(...what.cannot.map(one => ({ path: one.path, shown: shownPath(p, one.path), what: 'nocopy' as const, why: one.why })))
  return files.sort((one, two) => (one.shown < two.shown ? -1 : 1))
}

const hasOwnChange = (note: Note): boolean =>
  note.newDirs.length + note.goneDirs.length > 0 || Object.values(note.files).some(one => one.open || !same(one.before, one.after))

// Versions met between two of Claude's changes, newest first: where each one is.
// Listed also when there is nothing left to put back.
function keptBetween(p: Place, all: Point[], now: number): Kept[] {
  return all.flatMap(({ dir, note }) => Object.entries(note.files).flatMap(([path, one]) => (one.between ?? []).map(version => ({
    shown: shownPath(p, path),
    when: clockTime(note.time, now),
    ...(version.copy ? { at: `${dir}/${version.copy}` } : { why: version.why ?? 'no copy was made' }),
  })))).reverse()
}

export async function refresh($: EngineInterface, p: Place): Promise<View> {
  const { shown } = await getPanel($)
  const all = await points($, p, shown + 20)
  const unread = (await pointNames($, p)).length - all.length
  const now = await $.clock.now()
  const seen: Listings = new Map()
  const out: ViewPoint[] = []
  let at = all.length - 1
  for (; at >= 0 && out.length < shown; at--) {
    // A message that changed nothing has a folder when older copies were set aside
    // there: it is no row of its own.
    if (!hasOwnChange(all[at]!.note)) continue
    const what = await plan($, p, all, at, undefined, seen)
    const files = filesOf(p, what)
    if (files.length === 0) continue
    const count = (kind: ViewFile['what']) => files.filter(one => one.what === kind).length
    out.push({
      id: nameOf(all[at]!.dir),
      title: title(all[at]!.note, now, p.session),
      // Putting this one back takes the messages after it along.
      later: out.filter(one => !one.isUndo).length,
      fresh: all[at]!.note.session === p.session || now - all[at]!.note.created < 24 * 60 * 60 * 1000,
      changed: count('changed'),
      deleted: count('deleted'),
      made: count('new'),
      nocopy: count('nocopy'),
      files: files.slice(0, FILES_KEPT),
      more: Math.max(0, files.length - FILES_KEPT),
      isUndo: all[at]!.note.kind === 'putback',
    })
  }
  const view: View = { points: out, older: at + 1 + unread, kept: keptBetween(p, all, now) }
  await setView($, view)
  return view
}
