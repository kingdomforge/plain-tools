// Before Claude changes something: make sure there is a copy. After: see what changed.
// A command may never report back: it can be stopped, moved to the background or
// lose its app. So what the folder held is written down before it runs, and the
// disk is compared with that note until the command is known to be over.
import type { EngineInterface } from 'claude-code'

import type { At, Notes, Version } from '../types'
import { copy, each, free, held, list, makeRoom, readJson, resolved, same, saveJson, spelled, statOf, there, versionOf, why, type Listings } from './disk'
import { absolute, join, nameOf, parent, under } from './paths'
import { LIMITS, notLooked, OVER, scan, TOO_BIG, type Found, type Scan } from './scan'
import {
  beforeOf, changingMirror, intoLatest, keepBetween, locate, markUsed, mirrorOf, noteFolders, pointOf, readMirror, readNote, record, refreshMirror, retire, save, uncopied,
  type How, type Mirror, type Note, type Place, type Point,
} from './store'
import { getAt, getNotes, setAt, setNotes } from './state'

// Kept only while the mod is loaded. Nothing here says what is on the disk.
export const memory: { used: string; told: string; failed: Map<string, string> } = { used: '', told: '', failed: new Map() }

// One piece of copying at a time, so that two tool calls don't mix.
let queue: Promise<unknown> = Promise.resolve()
export function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job)
  queue = run.catch(() => undefined)
  return run
}

export async function currentMessage($: EngineInterface): Promise<At> {
  const at = await getAt($)
  if (at) return { ...at }
  const made: At = { id: `${await $.clock.now()}`, time: await $.clock.now(), text: '' }
  await setAt($, made)
  return { ...made }
}

// Remember which folder a message got, unless a newer message came meanwhile.
export async function keepPoint($: EngineInterface, at: At): Promise<void> {
  const now = await getAt($)
  if (at.point && now?.id === at.id) await setAt($, at)
}

export function lookAtFolder($: EngineInterface, p: Place): Promise<Scan> {
  return scan($, p.root, p.safety, p.home, p.windows)
}

const asVersion = (file: Found): Version =>
  file.why ? { kind: 'uncopied', size: file.size, mtime: file.mtime, why: file.why } : { kind: 'file', size: file.size, mtime: file.mtime }

// Give every covered file an up-to-date copy. Only what changed is copied. `mirror`
// is what "Latest copy" holds, read from the disk for this look.
async function bringUpToDate($: EngineInterface, p: Place, at: At, found: Scan, mirror: Mirror): Promise<void> {
  const stale = Object.entries(found.files).filter(([rel, file]) => !same(mirror.get(mirrorOf(p, rel)), asVersion(file)))
  if (stale.length === 0) return
  // The first copy of a folder can take a while: then a line says why, and goes again.
  let isSaid = false
  const later = mirror.size > 0 ? undefined : $.clock.after(1000, () => {
    isSaid = true
    $.ui.status(`Making safety copies of ${stale.length.toLocaleString('en-US')} files, only this first time`)
  })
  let point: Promise<Point> | undefined
  const seen: Listings = new Map()
  try {
    await changingMirror($, p, () => each(stale, async ([rel, file]) => {
      const target = mirrorOf(p, rel)
      try {
        const known = mirror.get(target)
        // Nothing under this exact name may still be a copy under other capitals.
        const old = known ? { path: target, version: known } : await held($, target, seen)
        if (same(old.version, asVersion(file))) return
        if (old.version.kind === 'file') await retire($, p, await (point ??= pointOf($, p, at)), old.path, join(p.root, rel))
        // No second look: copy() rejects when it fails, and 1,000 looks take seconds.
        await $.fs.copy(join(p.root, rel), target).catch(async () => {
          await makeRoom($, join(p.project, 'Latest copy'), target)
          await intoLatest($, p, join(p.root, rel), target)
        })
        memory.failed.delete(join(p.root, rel))
      } catch (error) {
        memory.failed.set(join(p.root, rel), why(error))
        delete found.files[rel]
        found.more[rel] = { ...file, why: `the copy failed: ${why(error)}` }
      }
    }))
  } finally {
    later?.cancel()
    if (isSaid) $.ui.status(undefined)
  }
}

// Compare the folder with how it was, and write down what changed.
export async function writeChanges(
  $: EngineInterface, p: Place, at: At, was: Scan, is: Scan, how: How, owner = p.session,
): Promise<boolean> {
  const before = { ...was.more, ...was.files }
  const after = { ...is.more, ...is.files }
  const looked = new Set(was.looked)
  const known = new Set(was.known)
  const knownNow = new Set(is.known)
  // New, and not only reached for the first time because the folder is very full.
  const isNew = (rel: string): boolean => {
    let folder = parent(rel)
    while (!looked.has(folder)) {
      if (known.has(folder)) return false
      folder = parent(folder)
    }
    return true
  }
  const seen: Listings = new Map()
  // Only a folder that can be read may say that something is not in it. A file
  // whose name is now a folder is gone, and the other way round. So is one that a
  // link took the place of, or whose folder is spelled otherwise now.
  const isGone = (rel: string, kind: 'file' | 'dir') =>
    there($, p.root, join(p.root, rel), p.windows, seen).then(
      here => here.blocked !== undefined || here.as !== undefined || (kind === 'dir' ? !here.isFolder : here.version.kind === 'none'),
      () => false,
    )
  const gone: string[] = []
  const changed: string[] = []
  for (const [rel, file] of Object.entries(before)) {
    const now = after[rel]
    if (!now) {
      if (await isGone(rel, 'file')) gone.push(rel)
    } else if (!same(asVersion(file), asVersion(now))) changed.push(rel)
  }
  const added = Object.keys(after).filter(rel => !before[rel] && isNew(rel))
  const newDirs = is.known.filter(rel => !known.has(rel) && isNew(rel))
  const goneDirs: string[] = []
  for (const rel of was.known) {
    if (!knownNow.has(rel) && (await isGone(rel, 'dir'))) goneDirs.push(rel)
  }
  if (gone.length + changed.length + added.length + newDirs.length + goneDirs.length === 0) return false

  const point = await pointOf($, p, at, owner)
  const loaded = JSON.stringify(point.note.files)
  const failed: string[] = []
  // Gone first: on Windows a new name may differ only in capital letters.
  await changingMirror($, p, async () => {
    for (const group of [gone, changed, added]) await each(group, async rel => {
      const path = join(p.root, rel)
      const old: Version = before[rel] ? asVersion(before[rel]) : { kind: 'none' }
      const now: Version = after[rel] ? asVersion(after[rel]) : { kind: 'none' }
      await record($, p, point, path, old, now.kind === 'uncopied' ? { kind: 'file', size: now.size, mtime: now.mtime } : now, how)
      if (is.files[rel] || !after[rel]) {
        await refreshMirror($, p, point, path, now).catch(error => failed.push(`${rel} (${why(error)})`))
      }
    }, 16)
  })
  noteFolders(point.note, newDirs.map(rel => join(p.root, rel)), goneDirs.map(rel => join(p.root, rel)))
  // Another chat's folder of copies: it may have written there meanwhile.
  if (owner !== p.session) {
    const before = JSON.parse(loaded) as Note['files']
    for (const [path, one] of Object.entries((await readNote($, point.dir))?.files ?? {})) {
      if (JSON.stringify(before[path]) !== JSON.stringify(one)) point.note.files[path] = one
    }
  }
  await save($, point)
  if (failed.length > 0) await addNotes($, 'failed', failed)
  return true
}

export async function addNotes($: EngineInterface, key: 'failed' | 'outside' | 'big', more: string[]): Promise<void> {
  const notes = await getNotes($)
  await setNotes($, { ...notes, [key]: [...new Set([...notes[key], ...more])].slice(-20) })
}

// Say what has no copy, before something happens to it.
export async function showNotes($: EngineInterface, p: Place, found: Scan, outside: string[], isQuiet = false): Promise<void> {
  const old = await getNotes($)
  const why_ = (test: (reason: string) => boolean) => Object.entries(found.more).filter(([, file]) => test(file.why ?? '')).map(([rel]) => rel).sort()
  const notes: Notes = {
    ...old,
    folder: nameOf(p.root) || p.root,
    big: why_(reason => reason === TOO_BIG),
    over: why_(reason => reason === OVER),
    // A copy that failed stays named until one succeeds, also after a fresh look.
    failed: [...memory.failed.keys()].flatMap(path => {
      const rel = under(p.root, path, p.windows)
      return rel && (found.files[rel] || found.more[rel]) ? [rel] : []
    }).sort(),
    notLooked: notLooked(found),
    leftOut: found.leftOut.sort(),
    links: found.links.sort(),
    outside: [...new Set([...old.outside, ...outside.map(path => `${path} (named by a command)`)])].slice(-20),
    inside: under(p.root, p.safety, p.windows) !== undefined,
  }
  const without = Object.entries(found.more).map(([rel, file]) => `${rel}  (${file.why})`).sort()
  without.push(...notes.notLooked.map(folder => `${folder}/  (not looked into)`))
  notes.list = ''
  if (without.length > 6) {
    const list = join(p.project, 'not covered.txt')
    // Nothing was in the way of a list: if it can't be written, the panel still names them.
    await $.fs.write(list, `Files here with no copy:\n${without.join('\n')}\n`).then(() => (notes.list = list)).catch(() => undefined)
  }
  await setNotes($, notes)
  if (isQuiet) return
  const missing = notes.big.length + notes.over.length + notes.failed.length + notes.notLooked.length
  const told = `${p.project}|${missing}`
  if (missing > 0 && memory.told !== told) {
    memory.told = told
    $.ui.toast('Some files here have no copy. Type /put-it-back to see which.')
  }
}

// ---- Files outside the chat's folder that a command names ----

export function namedOutside(command: string, p: Place): string[] {
  const found = new Set<string>()
  for (const part of command.split(/&&|\|\||[;|\n]/)) {
    const words = [...part.matchAll(/"([^"]*)"|'([^']*)'|([^\s"'<>]+)/g)].map(one => one[1] ?? one[2] ?? one[3] ?? '')
    // The first word is the program itself.
    for (const word of words.slice(1)) {
      let path = word.replace(/^--?[\w-]+=/, '')
      if (!/^([A-Za-z]:[\\/]|~|\$HOME\b|\$\{HOME\}|\$env:USERPROFILE\b|%USERPROFILE%|\.\.([\\/]|$)|\/)/i.test(path)) continue
      path = path.replace(/^(~|\$HOME|\$\{HOME\}|\$env:USERPROFILE|%USERPROFILE%)/i, p.home)
      path = path.replace(/[\\/][^\\/]*[*?].*$/, '')
      const full = absolute(path, p.root, p.windows)
      if (/^([A-Za-z]:)?\/(dev|proc)\b/.test(full)) continue
      if (under(p.root, full, p.windows) === undefined && under(p.safety, full, p.windows) === undefined) found.add(full)
    }
  }
  return [...found].slice(0, 20)
}

async function sign($: EngineInterface, path: string): Promise<string | undefined> {
  const stat = await statOf($, path)
  if (!stat) return undefined
  if (stat.kind !== 'dir') return `${stat.size} ${stat.mtimeMs}`
  return (await list($, path)).map(one => `${one.name} ${one.size} ${one.mtimeMs}`).sort().join('\n')
}

// ---- Commands that have not reported back ----

const DAY = 24 * 60 * 60 * 1000
// Longer than a command in the foreground may run.
const LONGEST = 15 * 60 * 1000

export type Pending = {
  at: At
  session: string
  started: number
  since: number // when `found` was looked at
  isOpen: boolean // left running: it may still change things
  found: Scan // the folder as last written down
  outside: [string, string][]
}

export const runningDir = (p: Place): string => join(p.project, 'running')
// The notes of commands that this very process is waiting for.
export const live = new Set<string>()

export async function waiting($: EngineInterface, p: Place): Promise<string[]> {
  return (await list($, runningDir(p)))
    .filter(one => one.kind === 'file' && one.name.endsWith('.json'))
    .map(one => join(runningDir(p), one.name))
    .filter(path => !live.has(path))
    .sort()
}

async function changedOutside($: EngineInterface, outside: [string, string][]): Promise<boolean> {
  const touched: string[] = []
  for (const [path, was] of outside) {
    if ((await sign($, path)) !== was) touched.push(`${path} was changed by a command: there is no copy`)
  }
  if (touched.length > 0) await addNotes($, 'outside', touched)
  return touched.length > 0
}

// Compare the disk with every note nobody is waiting for, and write what changed
// under the message that ran the command. A command left running is looked at
// too, before anything else touches the folder: what it has done so far is its own.
export async function settle($: EngineInterface, p: Place, look: { found?: Scan } = {}): Promise<boolean> {
  let is = look.found
  let isChanged = false
  let isElsewhere = false
  for (const path of await waiting($, p)) {
    const note = await readJson<Pending>($, path)
    if (!note) continue
    is ??= await lookAtFolder($, p)
    const now = await $.clock.now()
    const isMine = note.session === p.session
    const how: How = note.isOpen ? { since: note.since, late: true } : { since: note.since, cut: true }
    // Also what another chat ran goes into that message's own folder of copies.
    const isFound = await writeChanges($, p, note.at, note.found, is, how, note.session)
    const isTouched = await changedOutside($, note.outside)
    if (isFound || isTouched) isChanged = true
    if (!note.isOpen) {
      // Another chat's command may simply still be running: only a change, or more
      // time than a command may take, makes it one that was cut off.
      if (isMine || isFound || isTouched || now - note.started > LONGEST) await setNotes($, { ...(await getNotes($)), cut: true })
      else isElsewhere = true
    }
    const isOver = note.isOpen ? now - note.started > DAY : isMine || now - note.started > LONGEST
    // A command that has reported back meanwhile has taken its note away itself.
    if (!(await statOf($, path))) continue
    if (isOver) await $.fs.remove(path)
    else await saveJson($, path, { ...note, found: is, since: now })
  }
  const notes = await getNotes($)
  if (notes.open !== isElsewhere) await setNotes($, { ...notes, open: isElsewhere })
  return isChanged
}

// What this chat has just written down as a change is not one of the command that
// was left running.
async function rebase($: EngineInterface, p: Place, change: (found: Scan) => Scan): Promise<void> {
  for (const path of await waiting($, p)) {
    const note = await readJson<Pending>($, path)
    if (note?.isOpen) await saveJson($, path, { ...note, found: change(note.found), since: await $.clock.now() })
  }
}

function knowNow(p: Place, path: string, now: Version): (found: Scan) => Scan {
  return found => {
    const rel = under(p.root, path, p.windows)
    if (!rel || !found.looked.includes(parent(rel))) return found
    const files = { ...found.files }
    if (now.kind === 'file') files[rel] = { size: now.size, mtime: now.mtime }
    else delete files[rel]
    return { ...found, files }
  }
}

export async function keepUpWith($: EngineInterface, p: Place, path: string, now: Version): Promise<void> {
  await rebase($, p, knowNow(p, path, now))
}

// ---- Commands ----

export type Command = { at: At; found: Scan; since: number; outside: [string, string][]; note: string }

let commands = 0

export async function beforeCommand($: EngineInterface, p: Place, command: string): Promise<Command> {
  const at = await currentMessage($)
  const since = await $.clock.now()
  const isUnsettled = (await waiting($, p)).length > 0
  if (memory.used !== `${p.project}|${at.id}`) {
    await markUsed($, p)
    memory.used = `${p.project}|${at.id}`
  }
  // Both are read from the disk at once, unless something has to be settled first.
  const early = isUnsettled ? undefined : readMirror($, p)
  const found = await lookAtFolder($, p)
  if (isUnsettled) await settle($, p, { found })
  await bringUpToDate($, p, at, found, await (early ?? readMirror($, p)))
  const outside: [string, string][] = []
  for (const path of namedOutside(command, p)) {
    const now = await sign($, path)
    if (now !== undefined) outside.push([path, now])
  }
  await showNotes($, p, found, outside.map(([path]) => path))
  if (outside.length > 0) $.ui.toast(`No copy is made of files outside your folder. This command names ${outside.map(([path]) => nameOf(path) || path).join(', ')}.`)
  await keepPoint($, at)
  const note = join(runningDir(p), `${since} ${p.session.slice(0, 4)} ${++commands}.json`)
  const pending: Pending = { at, session: p.session, started: since, since, isOpen: false, found, outside }
  // Without the note the command still runs; only its being cut off could be missed.
  // Waited for from here on. A step stopped before this is settled like any other.
  await saveJson($, note, pending).then(
    () => void live.add(note),
    error => addNotes($, 'failed', [`the note of a running command (${why(error)})`]),
  )
  return { at, found, since, outside, note }
}

export async function afterCommand($: EngineInterface, p: Place, run: Command, isOpen: boolean): Promise<boolean> {
  const since = await $.clock.now()
  const is = await lookAtFolder($, p)
  const isChanged = await writeChanges($, p, run.at, run.found, is, { since: run.since })
  const isTouched = await changedOutside($, run.outside)
  await keepPoint($, run.at)
  // Another command left running has these changes behind it now.
  await rebase($, p, () => is)
  if (isOpen) await saveJson($, run.note, { at: run.at, session: p.session, started: run.since, since, isOpen, found: is, outside: run.outside } satisfies Pending)
  else await $.fs.remove(run.note).catch(() => undefined)
  return isChanged || isTouched
}

// ---- Files that Claude writes or edits ----

export type Write = { at: At; dir: string; path: string }

export async function beforeFile($: EngineInterface, p: Place, asked: string): Promise<Write | undefined> {
  let path = absolute(asked, p.root, p.windows)
  if (under(p.safety, path, p.windows) !== undefined) return undefined
  await settle($, p)
  // Through a link, the file it points at is the one that changes: every link on the way counts.
  path = await spelled($, await resolved($, p.root, path, p.windows))
  if ((await statOf($, path))?.kind === 'dir') return undefined

  const at = await currentMessage($)
  const newDirs: string[] = []
  for (let folder = parent(path); folder !== '' && folder !== parent(folder) && !(await statOf($, folder)); folder = parent(folder)) newDirs.push(folder)
  const now = await versionOf($, path)
  const point = await pointOf($, p, at)
  let known = point.note.files[path]
  const between = known?.between
  // Nothing came of the last try, and the person changed the file since.
  if (known && !known.open && same(known.before, known.after) && !same(known.before, now)) known = undefined
  if (known) {
    if (!same(known.after, now)) {
      // A last try that never reported back may be what changed it.
      if (known.open) known.cut = true
      else known.byYou = true
      // Maybe the person's own work between two of Claude's changes: it gets a copy too.
      if (!same(known.before, now)) {
        await keepBetween($, p, point, path, known, now)
        const lost = known.between?.at(-1)?.why
        if (lost) $.ui.toast(`No copy of your version of ${nameOf(path)}: ${lost}.`)
      }
    }
    known.after = now
  } else {
    known = { before: now, after: now, since: await $.clock.now(), ...(between ? { between } : {}) }
    if (now.kind === 'file') {
      try {
        if (now.size > LIMITS.fileBytes) throw new Error(TOO_BIG)
        const to = await free($, beforeOf(p, point, path))
        await copy($, path, to)
        known.copy = to.slice(point.dir.length + 1)
      } catch (error) {
        // "Latest copy" may hold it already: then there is a copy after all.
        if (now.size > LIMITS.fileBytes || !(await locate($, p, path, now))) {
          const reason = now.size > LIMITS.fileBytes ? TOO_BIG : `the copy failed: ${why(error)}`
          known.before = known.after = uncopied(now, reason)
          await addNotes($, now.size > LIMITS.fileBytes ? 'big' : 'failed', [`${path} (${reason})`])
          $.ui.toast(`No copy of ${nameOf(path)}: ${reason}.`)
        }
      }
    }
    point.note.files[path] = known
  }
  known.open = true
  noteFolders(point.note, newDirs, [])
  await save($, point)
  await keepPoint($, at)
  return { at, dir: point.dir, path }
}

export async function afterFile($: EngineInterface, p: Place, write: Write): Promise<void> {
  const note = await readNote($, write.dir)
  const known = note?.files[write.path]
  if (!note || !known) return
  const now = await versionOf($, write.path)
  known.after = now
  delete known.open
  const point = { dir: write.dir, note }
  await save($, point)
  const rel = under(p.root, write.path, p.windows)
  if (!rel) return
  if ((await held($, mirrorOf(p, rel))).version.kind === 'file') {
    await changingMirror($, p, () => refreshMirror($, p, point, write.path, now)).catch(error => addNotes($, 'failed', [`${rel} (${why(error)})`]))
  }
  // So that a command left running is not given Claude's own write.
  await keepUpWith($, p, write.path, now)
}
