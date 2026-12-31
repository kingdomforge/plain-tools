// The folder of copies: ordinary files a person can open without the mod.
//
//   Put It Back Copies/
//     <folder name> (<code>)/
//       Latest copy/                each file as it was last seen
//       <date time first words>/    one for each message that changed something
//         note.json                 what was changed
//         before/                   the files as they were before
//         also kept/                other versions met on the way
//       running/                    a note of each command that has not reported back
import type { EngineInterface } from 'claude-code'

import type { At, Version } from '../types'
import { copy, free, held, list, makeRoom, readJson, saveJson, statOf, same, versionOf, walk, why, type Listings } from './disk'
import { cleanName, fitting, hash, isWindows, join, nameOf, stamp, storeName, tidy, under } from './paths'
import { LIMITS, TOO_BIG } from './scan'

export type Entry = {
  before: Version
  after: Version
  copy?: string // under the message's folder; without one, the copy is looked for when needed
  since?: number // when "before" was looked at
  open?: true // a file tool that has not reported back
  byYou?: true
  late?: true // found after a command that was left running
  cut?: true // found after a command that never reported back
  // Versions met between two of Claude's changes. Somebody else may have made
  // them, so each has a copy of its own, or says why not.
  between?: { tag: string; copy?: string; why?: string }[]
}
// What one look found: when the state before it was seen, and how it came to be known.
export type How = { since: number; late?: true; cut?: true }
export type Note = {
  id: string
  kind: 'message' | 'putback'
  time: number // when the message was sent
  created: number // when the first change came
  text: string
  session: string
  root: string
  files: Record<string, Entry>
  newDirs: string[]
  goneDirs: string[]
}
export type Point = { dir: string; note: Note }
export type Place = { root: string; windows: boolean; home: string; safety: string; project: string; session: string }

export const SAFETY = 'Put It Back Copies'
export const POINT_NAME = /^\d{4}-\d\d-\d\d \d\d-\d\d-\d\d /
export const ABOUT = 'about this folder.txt'

const README = `These are copies of files, made before Claude Code changed them (by the mod "put-it-back").

Each folder inside stands for one folder Claude worked in. In it:
  - folders named with a date, a time and the first words of your message.
    Their "before" folder holds the files as they were before that message's changes.
  - "Latest copy": each file as it was when last looked at, also files since removed.
  - "also kept": other versions met on the way, such as yours between two of Claude's changes.

To get a file back by hand, copy it from here to where it was.
Nothing here is deleted unless you ask for it.
`

export async function place($: EngineInterface): Promise<Place> {
  const rootAsIs = await $.session.root()
  const windows = isWindows(rootAsIs)
  const homeAsIs = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
  if (!homeAsIs) throw new Error('your home folder was not found')
  const root = tidy(rootAsIs, windows)
  const home = tidy(homeAsIs, windows)
  const safety = join(home, SAFETY)
  const project = join(safety, `${cleanName(nameOf(root) || 'drive')} (${hash(windows ? root.toLowerCase() : root).slice(0, 6)})`)
  return { root, windows, home, safety, project, session: await $.session.id() }
}

export async function readNote($: EngineInterface, dir: string): Promise<Note | undefined> {
  return readJson<Note>($, join(dir, 'note.json'))
}

export async function save($: EngineInterface, point: Point): Promise<void> {
  await saveJson($, join(point.dir, 'note.json'), point.note)
}

export async function pointNames($: EngineInterface, p: Place): Promise<string[]> {
  return (await list($, p.project)).filter(one => one.kind === 'dir' && POINT_NAME.test(one.name)).map(one => join(p.project, one.name)).sort()
}

export async function points($: EngineInterface, p: Place, newest = Infinity): Promise<Point[]> {
  const all: Point[] = []
  const names = await pointNames($, p)
  for (const dir of names.slice(Math.max(0, names.length - newest))) {
    const note = await readNote($, dir)
    if (note) all.push({ dir, note })
  }
  return all.sort((one, two) => one.note.created - two.note.created || (one.dir < two.dir ? -1 : 1))
}

export async function markUsed($: EngineInterface, p: Place): Promise<void> {
  const readme = join(p.safety, 'README.txt')
  if (!(await statOf($, readme))) await $.fs.write(readme, README)
  await $.fs.write(join(p.project, ABOUT), `Copies of files from this folder:\n${p.root}\n`)
}

// `owner` is the chat the message belongs to; it is another one when this chat
// picks up what that one left.
export async function newPoint($: EngineInterface, p: Place, at: At, kind: Note['kind'], words: string, owner = p.session): Promise<Point> {
  await markUsed($, p)
  const wanted = join(p.project, `${stamp(at.time)} ${cleanName(words)} [${owner.slice(0, 4)}]`)
  let dir = wanted
  for (let number = 2; await statOf($, dir); number++) {
    const note = await readNote($, dir)
    if (note?.id === at.id && note.session === owner) return { dir, note }
    dir = `${wanted} ${number}`
  }
  const point: Point = {
    dir,
    note: { id: at.id, kind, time: at.time, created: await $.clock.now(), text: at.text, session: owner, root: p.root, files: {}, newDirs: [], goneDirs: [] },
  }
  await save($, point)
  return point
}

// The folder of this message, made when the first copy is needed.
export async function pointOf($: EngineInterface, p: Place, at: At, owner = p.session): Promise<Point> {
  if (at.point?.startsWith(`${p.project}/`)) {
    const note = await readNote($, at.point)
    if (note?.id === at.id && note.session === owner) return { dir: at.point, note }
  }
  const words = at.text.trim().split(/\s+/).slice(0, 7).join(' ')
  const point = await newPoint($, p, at, 'message', words, owner)
  at.point = point.dir
  return point
}

export const mirrorOf = (p: Place, rel: string): string => fitting(join(p.project, 'Latest copy'), rel)
export const beforeOf = (p: Place, point: Point, path: string): string =>
  fitting(join(point.dir, 'before'), storeName(p.root, path, p.windows))

const tag = (version: Version) => (version.kind === 'none' ? '' : `${Math.round(version.mtime)}-${version.size}`)

// Keep an older version before a newer one takes its place. Nothing in the folder
// of copies is moved or taken away: another chat may be reading it.
// The name says what is in it, so it is read from the disk, not remembered: another
// chat may have put a newer version there.
export async function retire($: EngineInterface, p: Place, point: Point, from: string, path: string, seen?: Listings): Promise<void> {
  const actual = await held($, from, seen)
  if (actual.version.kind !== 'file') return
  const to = fitting(join(point.dir, `also kept/${tag(actual.version)}`), storeName(p.root, path, p.windows))
  await copy($, actual.path, await free($, to))
}

// A version that "before" does not hold, made between two of Claude's changes.
export async function keepBetween($: EngineInterface, p: Place, point: Point, path: string, entry: Entry, version: Version): Promise<void> {
  if (version.kind === 'none' || entry.between?.some(one => one.tag === tag(version))) return
  const one: NonNullable<Entry['between']>[number] = { tag: tag(version) }
  try {
    if (version.size > LIMITS.fileBytes) throw new Error(TOO_BIG)
    // The file itself, or an earlier copy of it: a command may have changed it already.
    const from = same(await versionOf($, path), version) ? path : await locate($, p, path, version)
    if (!from) throw new Error('no copy was found')
    const to = await free($, fitting(join(point.dir, `also kept/${tag(version)}`), storeName(p.root, path, p.windows)))
    await copy($, from, to)
    one.copy = to.slice(point.dir.length + 1)
  } catch (error) {
    one.why = version.size > LIMITS.fileBytes ? TOO_BIG : `the copy failed: ${why(error)}`
  }
  entry.between = [...(entry.between ?? []), one]
}

// Where the copy of exactly this version of a file is kept.
export async function locate($: EngineInterface, p: Place, path: string, version: Version): Promise<string | undefined> {
  const rel = under(p.root, path, p.windows)
  if (rel) {
    const latest = await held($, mirrorOf(p, rel))
    if (same(latest.version, version)) return latest.path
  }
  for (const dir of (await pointNames($, p)).reverse()) {
    const sub = storeName(p.root, path, p.windows)
    for (const at of [fitting(join(dir, 'before'), sub), fitting(join(dir, `also kept/${tag(version)}`), sub)]) {
      const found = await held($, at)
      if (same(found.version, version)) return found.path
    }
  }
  return undefined
}

// What "Latest copy" holds: path of each copy and its size and time.
export type Mirror = Map<string, Version>

// A chat writes a new word of its own here before and after it changes "Latest
// copy". While the word stays the same, what was last read of it still holds, and
// a command that changes nothing need not wait for it to be read again.
export const STAMP = 'latest stamp.txt'
let cached: { project: string; stamp: string; mirror: Mirror } | undefined
let stamps = 0

async function markChange($: EngineInterface, p: Place): Promise<void> {
  cached = undefined
  const path = join(p.project, STAMP)
  // A word that can't be written is taken away: then every chat reads for itself.
  await $.fs.write(path, `${await $.clock.now()} ${p.session} ${++stamps}`)
    .catch(() => $.fs.remove(path).catch(() => undefined))
}

export async function changingMirror<T>($: EngineInterface, p: Place, work: () => Promise<T>): Promise<T> {
  await markChange($, p)
  try {
    return await work()
  } finally {
    await markChange($, p)
  }
}

export async function readMirror($: EngineInterface, p: Place): Promise<Mirror> {
  const latest = join(p.project, 'Latest copy')
  // Read before the folder is, so that a change made meanwhile is seen next time.
  const word = await $.fs.read(join(p.project, STAMP)).then(String, () => undefined)
  if (word !== undefined && cached?.project === p.project && cached.stamp === word && (await statOf($, latest))) return cached.mirror
  const found = await walk($, latest)
  const mirror: Mirror = new Map(found.files.map(one => [one.path, { kind: 'file', size: one.size, mtime: one.mtime }]))
  cached = word === undefined ? undefined : { project: p.project, stamp: word, mirror }
  return mirror
}

export const uncopied = (version: Version, reason: string): Version =>
  version.kind === 'none' ? version : { kind: 'uncopied', size: version.size, mtime: version.mtime, why: reason }

// A folder was made or removed. Made and then removed again is no change.
export function noteFolders(note: Note, made: string[], removed: string[]): void {
  for (const folder of made) {
    if (note.goneDirs.includes(folder)) note.goneDirs = note.goneDirs.filter(one => one !== folder)
    else if (!note.newDirs.includes(folder)) note.newDirs.push(folder)
  }
  for (const folder of removed) {
    if (note.newDirs.includes(folder)) note.newDirs = note.newDirs.filter(one => one !== folder)
    else if (!note.goneDirs.includes(folder)) note.goneDirs.push(folder)
  }
}

// Put the copy of "before" into the message's folder.
async function keepBefore($: EngineInterface, p: Place, point: Point, path: string, entry: Entry): Promise<Entry> {
  let trouble: unknown
  let isThere = false
  // Another chat may be writing the copy just now: then it is looked for again.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const from = await locate($, p, path, entry.before)
      if (!from) throw new Error('no copy was found')
      isThere = true
      const to = await free($, beforeOf(p, point, path))
      await copy($, from, to)
      return { ...entry, copy: to.slice(point.dir.length + 1) }
    } catch (error) {
      trouble = error
      await $.clock.sleep(50)
    }
  }
  // There is a copy, only not a second one here: it is found again when needed.
  if (isThere) return entry
  const lost = uncopied(entry.before, `the copy failed: ${why(trouble)}`)
  return { ...entry, before: lost, after: lost }
}

// Write one change into a message's note, and put the copy of "before" with it.
export async function record(
  $: EngineInterface, p: Place, point: Point, path: string, before: Version, after: Version, how: How, seen?: Listings,
): Promise<void> {
  let entry = point.note.files[path]
  if (entry && how.since < (entry.since ?? 0) && !same(entry.before, before)) {
    // Two commands at once: the one that looked first has seen the older state,
    // and that is the one to go back to.
    const { copy: _, ...rest } = entry
    const older: Entry = { ...rest, before, since: how.since }
    entry = before.kind === 'file' ? await keepBefore($, p, point, path, older) : older
    if (!how.cut && !how.late) delete entry.cut
  } else if (entry) {
    // The same change may be seen twice: by the file tool and by a look at the folder.
    if (!entry.open && !same(entry.after, before) && !same(entry.after, after) && !same(entry.before, before)) {
      entry.byYou = true
      await keepBetween($, p, point, path, entry, before)
    }
    // The command reported back after all: another chat had looked while it ran.
    if (!how.cut && !how.late && how.since === entry.since) delete entry.cut
  } else {
    entry = { before, after: before, since: how.since }
    if (before.kind === 'file') entry = await keepBefore($, p, point, path, entry)
  }
  point.note.files[path] = entry
  entry.after = after
  if (how.late) entry.late = true
  if (how.cut) entry.cut = true
}

// Bring "Latest copy" of one file up to date.
export async function refreshMirror($: EngineInterface, p: Place, point: Point, path: string, after: Version): Promise<void> {
  const rel = under(p.root, path, p.windows)
  if (!rel) return
  const target = mirrorOf(p, rel)
  const old = await held($, target)
  if (after.kind === 'file' && same(old.version, after)) return
  // A version is never written over before another copy of it is there.
  const entry = point.note.files[path]
  const isKept = entry?.copy !== undefined && entry.before.kind === 'file' && same(entry.before, old.version) ||
    old.version.kind === 'file' && entry?.between?.some(one => one.copy !== undefined && one.tag === tag(old.version)) === true
  if (old.version.kind === 'file' && !isKept) await retire($, p, point, old.path, path)
  if (after.kind === 'file') await intoLatest($, p, path, target)
}

export async function intoLatest($: EngineInterface, p: Place, from: string, target: string): Promise<void> {
  try {
    await copy($, from, target)
  } catch (error) {
    await makeRoom($, join(p.project, 'Latest copy'), target)
    await copy($, from, target)
  }
}
