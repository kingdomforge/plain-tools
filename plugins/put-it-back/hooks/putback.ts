// "Put it back": work out what would change, keep the present version, then restore.
import type { EngineInterface } from 'claude-code'

import type { Version } from '../types'
import { copy, copyOver, free, held, LINKED, list, makeFolder, MOMENT, move, resolved, same, statOf, there, versionOf, why, type Listings } from './disk'
import { nameOf, parent, under } from './paths'
import { LIMITS } from './scan'
import { beforeOf, changingMirror, locate, markUsed, newPoint, noteFolders, points, refreshMirror, save, type Entry, type Place, type Point } from './store'
import { keepUpWith } from './watch'

export type Item = {
  path: string
  target: Version // how it was before
  source?: string // the copy to restore from
  now: Version
  byYou: boolean // changed by somebody else after Claude did
  cut: boolean // a command or an edit that never reported back
  otherChat: boolean
  under?: string // what sits there now is spelled otherwise: to this computer one file
  moved?: true // ...and another item moves it away first
  blocked?: string // not to be touched, and why
}
export type Plan = { items: Item[]; cannot: { path: string; why: string }[]; newDirs: string[]; goneDirs: string[] }

// Everything changed from one message on. `only` narrows it to one file.
export async function plan($: EngineInterface, p: Place, all: Point[], from: number, only?: string, seen: Listings = new Map()): Promise<Plan> {
  const set = all.slice(from)
  const chat = set[0]?.note.session
  const files = new Map<string, { first: Entry; dir: string; last: Entry; isChanged: boolean; byYou: boolean; cut: boolean; otherChat: boolean }>()
  for (const { dir, note } of set) {
    for (const [path, one] of Object.entries(note.files)) {
      let file = files.get(path)
      if (!file) files.set(path, (file = { first: one, dir, last: one, isChanged: false, byYou: false, cut: false, otherChat: false }))
      else {
        // Between two changes of Claude's, somebody else changed the file.
        if (!same(file.last.after, one.before)) file.byYou = true
        file.last = one
      }
      // One that never reported back may have changed the file: the disk will tell.
      if (!same(one.before, one.after) || one.open) {
        file.isChanged = true
        if (note.session !== chat) file.otherChat = true
      }
      if (one.byYou || one.late) file.byYou = true
      if (one.cut || one.open) file.cut = true
    }
  }
  const out: Plan = { items: [], cannot: [], newDirs: [], goneDirs: [] }
  type Doubts = Pick<Item, 'byYou' | 'cut' | 'otherChat'>
  const doubt = (file: { byYou: boolean; cut: boolean; otherChat: boolean; last: Entry }, now: Version): Doubts =>
    ({ byYou: file.byYou || !same(now, file.last.after), cut: file.cut, otherChat: file.otherChat })
  const either = (one: Doubts, two: Doubts): Doubts =>
    ({ byYou: one.byYou || two.byYou, cut: one.cut || two.cut, otherChat: one.otherChat || two.otherChat })
  const taken = new Set<string>() // files on the disk that an earlier item already gives back
  for (const [path, file] of files) {
    if (!file.isChanged || (only !== undefined && path !== only)) continue
    const target = file.first.before
    const here = await there($, p.root, path, p.windows, seen)
    // A folder spelled otherwise is no other file, unless a step of Claude's knows it by that spelling.
    // A folder there is not this file: it is left to the folders' own turn.
    const under = !here.isFolder && here.as !== undefined && (files.has(here.as) || nameOf(here.as) !== nameOf(path)) ? here.as : undefined
    if (target.kind === 'none') {
      // With something there under another spelling, nothing is there under this one.
      if (under !== undefined || here.version.kind === 'none') continue
    } else {
      if (taken.has(under ?? path)) continue
      if (under === undefined && !here.blocked && same(here.version, target)) continue
    }
    if (target.kind === 'uncopied') {
      out.cannot.push({ path, why: target.why })
      continue
    }
    const source = file.first.copy === undefined ? undefined : `${file.dir}/${file.first.copy}`
    const item: Item = { path, target, ...(source ? { source } : {}), now: here.version, ...doubt(file, here.version), ...(here.blocked ? { blocked: here.blocked } : {}) }
    if (under !== undefined) {
      const twin = files.get(under)
      // Claude's own renaming by capitals: the new name is moved away as its own item.
      const isMoved = only === undefined && twin !== undefined && twin.isChanged && twin.first.before.kind === 'none'
      // Asked about unless Claude left exactly this there.
      const left = twin ? doubt(twin, here.version) : { byYou: true, cut: false, otherChat: false }
      Object.assign(item, { under, ...(isMoved ? { moved: true } : {}) }, either({ byYou: file.byYou, cut: file.cut, otherChat: file.otherChat }, left))
      taken.add(under)
    }
    if (target.kind === 'file') taken.add(path)
    out.items.push(item)
  }
  // The two halves of one renaming are asked about together, or one could be left without the other.
  for (const item of out.items.filter(one => one.moved)) {
    const twin = out.items.find(one => one.path === item.under)
    if (!twin) continue
    const both = either(item, twin)
    Object.assign(item, both)
    Object.assign(twin, both)
  }
  // For each folder the first thing that happened tells how it was before.
  const folders = new Map<string, boolean>()
  for (const { note } of set) {
    for (const folder of note.newDirs) if (!folders.has(folder)) folders.set(folder, false)
    for (const folder of note.goneDirs) if (!folders.has(folder)) folders.set(folder, true)
  }
  for (const [folder, wasThere] of folders) {
    if (only !== undefined && !only.startsWith(`${folder}/`)) continue
    ;(wasThere ? out.goneDirs : out.newDirs).push(folder)
  }
  return out
}

export type Done = { done: number; failed: string[] }

const NONE: Version = { kind: 'none' }

// Has a link come onto the way to this folder?
async function isDetour($: EngineInterface, p: Place, folder: string): Promise<boolean> {
  return (await resolved($, p.root, folder, p.windows)) !== folder
}

// The disk is looked at again right before each file: is it still what the plan saw?
// By `stat`, never by listing: in the app one list of 1,000 files took 0.3 s, a stat 3 ms.
async function stillSo($: EngineInterface, p: Place, path: string, expected: Version): Promise<void> {
  const stat = await statOf($, path)
  if (stat?.isLink || (await isDetour($, p, parent(path)))) throw new Error(LINKED)
  if (stat?.kind === 'dir') throw new Error('a folder is in the way')
  if (!same(stat ? { kind: 'file', size: stat.size, mtime: stat.mtimeMs } : NONE, expected)) throw new Error(MOMENT)
}

// `words` are the message's first words; `folder` names the folder of copies.
export async function putBack($: EngineInterface, p: Place, what: Plan, words: string, folder: string): Promise<Done> {
  const now = await $.clock.now()
  const at = { id: `putback-${now}`, time: now, text: words }
  await markUsed($, p)
  // The present versions go into a folder of their own, so this can be undone.
  const point = await newPoint($, p, at, 'putback', folder)
  const done = new Set<string>()
  const touched: string[] = []
  const failed: string[] = []
  const fail = (path: string, error: unknown) => failed.push(`${nameOf(path)}: ${why(error)}`)
  // What the disk holds afterwards is what counts, also after a failure half way.
  const lookAgain = async (path: string, entry: Entry) => {
    entry.after = await versionOf($, path).catch(() => entry.after)
  }

  const forget = async (...paths: string[]) => {
    for (const path of paths) delete point.note.files[path]
    await save($, point)
  }

  // First the files Claude made new are moved out of the way. They are not deleted.
  for (const item of what.items.filter(one => one.target.kind === 'none')) {
    try {
      if (item.blocked) throw new Error(item.blocked)
      const to = await free($, beforeOf(p, point, item.path))
      const entry: Entry = { before: item.now, after: NONE, copy: to.slice(point.dir.length + 1) }
      point.note.files[item.path] = entry
      await save($, point)
      await stillSo($, p, item.path, item.now).catch(async error => {
        await forget(item.path)
        throw error
      })
      try {
        await move($, item.path, to)
      } finally {
        await lookAgain(item.path, entry)
      }
      done.add(item.path)
      touched.push(item.path)
    } catch (error) {
      fail(item.path, error)
    }
  }
  await save($, point)

  // Folders Claude made go away once they are empty; folders it removed come back.
  const seen: Listings = new Map() // only names are read from it, and they stay
  for (const folder of [...what.newDirs].sort((one, two) => two.length - one.length)) {
    const here = await there($, p.root, folder, p.windows, seen)
    // Under other capitals it is somebody else's folder; a link is left where it is.
    const isOurs = here.isFolder && !here.blocked && (here.as === undefined || nameOf(here.as) === nameOf(folder))
    if (isOurs && (await list($, folder)).length === 0) {
      await $.fs.remove(folder).then(() => noteFolders(point.note, [], [folder])).catch(error => fail(folder, error))
    }
  }
  for (const folder of [...what.goneDirs].sort((one, two) => one.length - two.length)) {
    if (await statOf($, folder)) continue
    if (await isDetour($, p, parent(folder))) fail(folder, LINKED)
    else await makeFolder($, folder).then(() => noteFolders(point.note, [folder], [])).catch(error => fail(folder, error))
  }

  for (const item of what.items.filter(one => one.target.kind === 'file')) {
    try {
      if (item.blocked) throw new Error(item.blocked)
      if (item.moved && !done.has(item.under!)) throw new Error(`${nameOf(item.under!)} is still in its place`)
      // Without the copy, nothing is touched.
      let source = item.source && same((await held($, item.source)).version, item.target) ? item.source : undefined
      source ??= await locate($, p, item.path, item.target)
      if (!source) throw new Error('the copy is missing')
      // What sits there under another spelling is moved away whole, so that the old name comes back.
      const aside = item.moved ? undefined : item.under
      const expected = item.moved ? NONE : item.now
      await stillSo($, p, item.path, expected)
      const spare = beforeOf(p, point, aside ?? item.path)
      const keep = expected.kind === 'file' ? await free($, spare) : undefined
      // A copy that fails because the file was just saved is said as that.
      if (keep && !aside) await copy($, item.path, keep).catch(async error => {
        await stillSo($, p, item.path, expected)
        throw error
      })
      const entry: Entry = { before: aside ? NONE : expected, after: item.target }
      const mine = aside ? [aside, item.path] : [item.path]
      const moved: Entry = { before: expected, after: NONE }
      if (keep) (aside ? moved : entry).copy = keep.slice(point.dir.length + 1)
      // Written down before the file is touched: stopped here, it can still be undone.
      if (aside) point.note.files[aside] = moved
      point.note.files[item.path] = entry
      await save($, point)
      // Saved while it was being copied: then nothing is written.
      await stillSo($, p, item.path, expected).catch(async error => {
        await forget(...mine)
        throw error
      })
      try {
        if (aside) await move($, aside, keep!)
        await copyOver($, source, item.path, spare).catch(async error => {
          if (aside && !(await statOf($, item.path))) await move($, keep!, aside)
          throw error
        })
      } finally {
        await lookAgain(item.path, entry)
        if (aside) await lookAgain(aside, moved)
      }
      done.add(item.path)
      touched.push(...mine)
    } catch (error) {
      fail(item.path, error)
    }
  }
  await save($, point)

  // The files are back by now: bringing "Latest copy" along must not undo that news.
  if (touched.length > 0) await changingMirror($, p, async () => {
    for (const path of touched) {
    const version = point.note.files[path]!.after
    if (under(p.root, path, p.windows) === undefined) continue
    const isSmall = version.kind === 'file' && version.size <= LIMITS.fileBytes
    await refreshMirror($, p, point, path, isSmall || version.kind === 'none' ? version : { kind: 'none' }).catch(() => undefined)
    await keepUpWith($, p, path, version).catch(() => undefined)
    }
  })
  return { done: done.size, failed }
}

export async function findPoint($: EngineInterface, p: Place, id: string): Promise<{ all: Point[]; from: number }> {
  const all = await points($, p)
  return { all, from: all.findIndex(one => nameOf(one.dir) === id) }
}

export const shownPath = (p: Place, path: string): string => under(p.root, path, p.windows) || path
