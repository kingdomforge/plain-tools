// Every touch of the disk. No other program is used.
import type { EngineInterface, FsEntry } from 'claude-code'

import type { Version } from '../types'
import { join, nameOf, parent, tidy, under } from './paths'

export const why = (error: unknown): string => {
  const text = error instanceof Error ? error.message : String(error)
  // The code stands first, or last after the call: a path in between can hold anything.
  const code = /(?:^(?:Error: )?|.*(?:\) failed|\$\.\w+\.\w+): )(E[A-Z]{3,})\b/s.exec(text)?.[1]
  const plain: Record<string, string> = {
    EBUSY: 'another program holds the file', EPERM: 'not allowed', EACCES: 'not allowed',
    ENOSPC: 'the disk is full', ENOENT: 'the file is not there', EEXIST: 'a file is in the way',
    ENOTDIR: 'a file is in the way', EISDIR: 'a folder is in the way',
  }
  return (code && plain[code]) || text.slice(0, 160)
}

// Do the same thing to many files, a few at a time.
export async function each<T>(items: readonly T[], act: (item: T) => Promise<void>, width = 32): Promise<void> {
  let at = 0
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
    while (at < items.length) await act(items[at++]!)
  }))
}

export async function statOf($: EngineInterface, path: string) {
  return $.fs.stat(path).catch(() => undefined)
}

// Empty when there is no such folder. A folder that may not be read throws:
// it must never look like an empty one.
export async function list($: EngineInterface, folder: string): Promise<FsEntry[]> {
  return $.fs.list(folder).catch(async error => {
    if ((await statOf($, folder))?.kind === 'dir') throw error
    return []
  })
}

export type Listings = Map<string, Map<string, FsEntry>>

// The entry with exactly this name. `stat` alone is not enough: on Windows it
// also finds Cake.txt when asked for cake.txt.
export async function entry($: EngineInterface, path: string, seen: Listings = new Map()): Promise<FsEntry | undefined> {
  const folder = parent(path)
  let found = seen.get(folder)
  if (!found) seen.set(folder, (found = new Map((await list($, folder)).map(one => [one.name, one]))))
  return found.get(nameOf(path))
}

// A file as it is now.
export async function versionOf($: EngineInterface, path: string, seen?: Listings): Promise<Version> {
  const found = await entry($, path, seen)
  if (!found || found.kind === 'dir') return { kind: 'none' }
  return { kind: 'file', size: found.size, mtime: found.mtimeMs }
}

export function same(one: Version | undefined, two: Version | undefined): boolean {
  if (!one || !two) return false
  if (one.kind === 'none' || two.kind === 'none') return one.kind === two.kind
  // A copy keeps the file's time, but not to the last millionth of a second.
  return one.size === two.size && Math.abs(one.mtime - two.mtime) < 0.01
}

// Every link on the way followed: where a tool's change really lands. The chat's
// folder may itself be reached through a link: that one is no detour.
export async function resolved($: EngineInterface, root: string, path: string, windows: boolean): Promise<string> {
  let at = path
  while (!(await statOf($, at))) {
    const up = parent(at)
    if (up === '' || up === at) return path
    at = up
  }
  const real = async (one: string) =>
    tidy((await $.fs.stat(one, { resolve: true }).catch(() => undefined))?.realPath ?? one, windows)
  let lands = await real(at)
  if (under(root, at, windows) !== undefined) {
    const inside = under(await real(root), lands, windows)
    if (inside !== undefined) lands = join(root, inside)
  }
  if (flat(lands) === flat(at)) return path
  const rest = path.slice(at.length).replace(/^\//, '')
  return rest ? join(lands, rest) : lands
}

// What sits where a path points, whatever capitals the disk has for it.
export type There = {
  version: Version
  as?: string // the disk spells it otherwise: to this computer it is the same file
  blocked?: string // not to be moved or written, and why
  isFolder?: true
}
export const LINKED = 'a shortcut or link is in the way, left as it is'
export const ODD = 'something else answers to this name, left as it is'

// Windows and Mac take report.txt for Report.txt: only asking the disk tells. Below
// the chat's folder every step is looked at; a link there is never gone through.
export async function there($: EngineInterface, root: string, path: string, windows: boolean, seen: Listings = new Map()): Promise<There> {
  const none: There = { version: { kind: 'none' } }
  const rel = under(root, path, windows)
  // Outside it, nothing above the file's folder is listed: a link shows as landing elsewhere.
  const isDetour = !rel && (await resolved($, root, parent(path), windows)) !== parent(path)
  const look = async (): Promise<There> => {
    const parts = rel ? rel.split('/') : [nameOf(path)]
    let at = rel ? root : parent(path)
    for (let step = 0; ; step++) {
      const asked = join(at, parts[step]!)
      let found = await entry($, asked, seen)
      if (!found) {
        const part = parts[step]!
        const other = [...(seen.get(at)?.values() ?? [])].find(one => flat(one.name) === flat(part) || one.name.toUpperCase() === part.toUpperCase())
        // No name like it in the listing: nothing is there, and no second look is needed
        // (deleted files are many). A "~" may be Windows' short name for another file.
        if (!other && !part.includes('~')) return none
        if (!(await statOf($, asked))) return none
        if (!other) return { ...none, blocked: ODD }
        found = other
      }
      at = join(at, found.name)
      const isLast = step === parts.length - 1
      if (found.isLink) {
        const through = await statOf($, path)
        return { version: through ? { kind: 'file', size: through.size, mtime: through.mtimeMs } : { kind: 'none' }, blocked: LINKED }
      }
      if (isLast) {
        const as = at === path ? {} : { as: at }
        if (found.kind === 'dir') return { ...none, isFolder: true, ...as }
        return { version: { kind: 'file', size: found.size, mtime: found.mtimeMs }, ...as }
      }
      if (found.kind !== 'dir') return none
    }
  }
  const here = await look()
  return isDetour ? { ...here, blocked: LINKED } : here
}

// The path as the disk spells it, so that one file has one name.
export async function spelled($: EngineInterface, path: string, seen: Listings = new Map()): Promise<string> {
  const up = parent(path)
  if (up === '' || up === path) return path
  const folder = await spelled($, up, seen)
  const asked = join(folder, nameOf(path))
  if (await entry($, asked, seen)) return asked
  if (!(await statOf($, asked))) return asked
  const other = [...(seen.get(folder)?.values() ?? [])].find(one => flat(one.name) === flat(nameOf(path)))
  return other ? join(folder, other.name) : asked
}

// A name nobody has yet, so that no copy is ever written over.
export async function free($: EngineInterface, path: string): Promise<string> {
  const dot = path.lastIndexOf('.')
  const cut = dot > path.lastIndexOf('/') + 1 ? dot : path.length
  let next = path
  for (let number = 2; await statOf($, next); number++) next = `${path.slice(0, cut)} (${number})${path.slice(cut)}`
  return next
}

const flat = (name: string) => name.normalize('NFC').toLowerCase()
export const MOMENT = 'changed a moment ago, left as it is; press again'

// A copy, and what it holds now. In the folder of copies a file may still have the
// capitals it had before: where the disk finds it either way, so does the mod.
export async function held($: EngineInterface, path: string, seen: Listings = new Map()): Promise<{ path: string; version: Version }> {
  let found = await entry($, path, seen)
  if (!found && (await statOf($, path))) {
    found = [...(seen.get(parent(path))?.values() ?? [])].find(one => flat(one.name) === flat(nameOf(path)))
  }
  if (!found || found.kind === 'dir') return { path, version: { kind: 'none' } }
  return { path: join(parent(path), found.name), version: { kind: 'file', size: found.size, mtime: found.mtimeMs } }
}

// Something else sits where a copy belongs: a file where a folder is needed, or a
// folder where the file is needed. It is renamed there, never removed.
export async function makeRoom($: EngineInterface, top: string, target: string): Promise<void> {
  let at = top
  const parts = target.slice(top.length + 1).split('/')
  for (const part of parts.slice(0, -1)) {
    at = join(at, part)
    const stat = await statOf($, at)
    if (!stat) return
    if (stat.kind !== 'dir') return $.fs.rename(at, await free($, `${at} (was a file)`))
  }
  if ((await statOf($, target))?.kind !== 'dir') return
  const inside = await walk($, target)
  for (const file of inside.files) await $.fs.rename(file.path, await free($, `${target} (was a folder)/${file.path.slice(target.length + 1)}`))
  for (const folder of [...inside.folders.sort((one, two) => two.length - one.length), target]) await $.fs.remove(folder)
}

// Written beside it first, so that a full disk never leaves half a note.
export async function saveJson($: EngineInterface, path: string, value: unknown): Promise<void> {
  await $.fs.write(`${path}.new`, JSON.stringify(value))
  await $.fs.rename(`${path}.new`, path)
}

export async function readJson<T>($: EngineInterface, path: string): Promise<T | undefined> {
  return $.fs.read(path).then(text => JSON.parse(text) as T).catch(() => undefined)
}

// Copy, and make sure the whole file arrived.
export async function copy($: EngineInterface, from: string, to: string): Promise<void> {
  await $.fs.copy(from, to)
  const [one, two] = [await $.fs.stat(from), await $.fs.stat(to)]
  if (one.size !== two.size) throw new Error('the copy is not complete')
}

// Move a file; from one disk to another that is a copy and then a remove. Never
// for a link: the copy would take what it points at, and the remove the link.
export async function move($: EngineInterface, from: string, to: string): Promise<void> {
  try {
    await $.fs.rename(from, to)
  } catch {
    const was = await $.fs.stat(from)
    await copy($, from, to)
    const is = await $.fs.stat(from)
    if (is.size !== was.size || is.mtimeMs !== was.mtimeMs) throw new Error(MOMENT)
    await $.fs.remove(from)
  }
}

// Copy over a file. A read-only one refuses that but can be moved: then it goes to
// `spare` first, and comes back if the copy fails all the same.
export async function copyOver($: EngineInterface, from: string, to: string, spare: string): Promise<void> {
  try {
    await copy($, from, to)
  } catch (error) {
    if (why(error) !== 'not allowed' || (await statOf($, to))?.kind !== 'file') throw error
    const aside = await free($, spare)
    await move($, to, aside)
    try {
      await copy($, from, to)
    } catch (again) {
      await move($, aside, to)
      throw again
    }
  }
}

export async function makeFolder($: EngineInterface, folder: string): Promise<void> {
  const mark = await free($, join(folder, '.put-it-back'))
  await $.fs.write(mark, '')
  await $.fs.remove(mark)
}

// Every file under a folder. Links are listed, never followed.
export async function walk($: EngineInterface, folder: string): Promise<{ files: { path: string; size: number; mtime: number }[]; folders: string[] }> {
  const files: { path: string; size: number; mtime: number }[] = []
  const folders: string[] = []
  let level = [folder]
  while (level.length > 0) {
    const next: string[] = []
    await each(level, async one => {
      for (const found of await list($, one)) {
        const path = join(one, found.name)
        if (found.kind === 'dir' && !found.isLink) next.push(path)
        else files.push({ path, size: found.size, mtime: found.mtimeMs })
      }
    }, 8)
    folders.push(...next)
    level = next
  }
  return { files, folders }
}
