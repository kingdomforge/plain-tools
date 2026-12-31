// WHICH FILES DID A COMMAND CHANGE? Git is asked which files are not saved, and
// which versions are new, before and after the command. It only reads. When the
// folder has no Git versions, or Git is slow or fails, the answer is "can't
// tell", and the card says "may have changed files".
import type { EngineInterface } from 'claude-code'

import { MOST_CHANGED, checksIn, isInside, norm } from './rules'
import type { Shell } from './shell'

// The longest Git may hold up one command, before and after together.
// All the time Git and the file stamps may take for one command, before and
// after together. It leaves room, inside 2 seconds, for what the cube does with
// the answer.
export const MOST_WAIT = 1500
const STAMPS_AT_ONCE = 50
// Past this many unsaved files, looking at each one would take too long.
const MOST_UNSAVED = 1000
// What Git's log calls a project without a first version yet.
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

export type Snapshot = { root: string; head: string; unsaved: Map<string, string>; spent: number }

// The most folders looked at for one command.
export const MOST_FOLDERS = 5

// The answer of `work`, or nothing when it takes longer than `ms`.
function within<T>($: EngineInterface, ms: number, work: Promise<T | undefined>): Promise<T | undefined> {
  return new Promise(resolve => {
    const stop = $.clock.after(ms, () => resolve(undefined)) as unknown
    const end = (value: T | undefined): void => {
      if (typeof stop === 'function') stop()
      resolve(value)
    }
    work.then(end, () => end(undefined))
  })
}

async function git($: EngineInterface, folder: string, args: readonly string[], until: number): Promise<string | undefined> {
  const left = until - (await $.clock.now())

  if (left <= 0) {
    return undefined
  }
  // No locks and no file watcher of the project's: only reading.
  const ran = await $.process.run(['git', '-C', folder, '--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], { timeoutMs: left })

  return ran.exitCode === 0 && ran.isStdoutTruncated !== true ? ran.stdout : undefined
}

// "git status --porcelain=v2 --branch -z": the version the folder stands at, and
// every file that is not saved in a version.
export function readStatus(text: string): { head: string; paths: string[] } {
  const records = text.split('\0')
  const paths: string[] = []
  let head = ''

  for (let at = 0; at < records.length; at++) {
    const record = records[at] ?? ''
    // How many words stand before the path, by the kind of entry.
    const skip = record.startsWith('1 ') ? 8 : record.startsWith('2 ') ? 9 : record.startsWith('u ') ? 10 : record.startsWith('? ') ? 1 : 0

    if (record.startsWith('# branch.oid ')) {
      head = record.slice('# branch.oid '.length).trim()
    } else if (skip > 0) {
      paths.push(record.split(' ').slice(skip).join(' '))
      // A renamed file: its old name comes next.
      if (skip === 9) {
        paths.push(records[++at] ?? '')
      }
    }
  }

  return { head, paths: paths.filter(Boolean) }
}

// Size and time of the last write: enough to see that a file changed again.
// A file that isn't there is "gone". Any other failure means the file can't be
// looked at: then there is no answer at all, never "unchanged".
async function signature($: EngineInterface, root: string, path: string): Promise<string> {
  try {
    const found = await $.fs.stat(`${root}/${path}`)

    return `${found.size}:${found.mtimeMs}`
  } catch (error) {
    if (/ENOENT/.test(String((error as { message?: unknown }).message ?? error))) {
      return 'gone'
    }
    throw error
  }
}

// Asked in small lots, so it stops when the time is used up.
async function signatures($: EngineInterface, root: string, paths: readonly string[], until: number): Promise<Map<string, string> | undefined> {
  const found = new Map<string, string>()

  for (let at = 0; at < paths.length; at += STAMPS_AT_ONCE) {
    if ((await $.clock.now()) >= until) {
      return undefined
    }
    const lot = paths.slice(at, at + STAMPS_AT_ONCE)

    for (const one of await Promise.all(lot.map(async path => [path, await signature($, root, path)] as const))) {
      found.set(...one)
    }
  }

  return found
}

// The top folder of each folder asked about, so Git is asked once: every call
// costs a command about a twentieth of a second.
const tops = new Map<string, string>()

const STATUS = ['status', '--porcelain=v2', '--branch', '-z', '--untracked-files=all']

// Which of the folders a command moves into are there? Asked before it runs,
// from the folder it starts in. Only what the reading of a test or check hangs
// on is looked at. A path the cube can't place, one over the limit and a late
// answer all count as not there.
export async function foldersThere($: EngineInterface, command: string, from: string, shell: Shell): Promise<{ there: Set<string>; spent: number }> {
  const asked = new Set<string>()
  const checks = checksIn(command, from, shell, folder => {
    asked.add(folder)

    return true
  })
  // With a drive letter in the start folder, "/tmp" is a place only Git Bash knows.
  // Under a network address no folder is looked at: nobody tried what a shell reaches there.
  const isPlaced = (folder: string): boolean => /^[a-z]:\//.test(folder) || (folder.startsWith('/') && !folder.startsWith('//') && from.startsWith('/'))
  const wanted = checks.length === 0 ? [] : [...asked].slice(0, MOST_FOLDERS).filter(isPlaced)
  const there = new Set<string>()

  if (wanted.length === 0) {
    return { there, spent: 0 }
  }
  const started = await $.clock.now()
  await within($, MOST_WAIT / 2, Promise.all(wanted.map(async folder => {
    if ((await $.fs.stat(folder).catch(() => undefined))?.kind === 'dir') there.add(folder)
  })))

  // A copy: an answer that comes later changes nothing.
  return { there: new Set(there), spent: (await $.clock.now()) - started }
}

// Before a command. `folder`: where it starts; `others`: the folders it moves
// to. A command that leaves this project can't be followed. `used`: the time
// already taken before it.
export async function snapshot($: EngineInterface, folder: string, others: readonly string[], used = 0): Promise<Snapshot | undefined> {
  const started = await $.clock.now()
  // Half of the time now, the rest for afterwards.
  const left = MOST_WAIT / 2 - used
  const until = started + left

  if (left <= 0) {
    return undefined
  }

  return within($, left, (async () => {
    const top = tops.get(folder) ?? (await git($, folder, ['rev-parse', '--show-toplevel'], until))?.trim()

    if (top === undefined || top === '' || !others.every(one => one !== '' && isInside(one, norm(top)))) {
      return undefined
    }
    const found = await git($, top, STATUS, until)

    if (found === undefined) {
      return undefined
    }
    tops.set(folder, top)
    const { head, paths } = readStatus(found)

    if (paths.length > MOST_UNSAVED) {
      return undefined
    }
    const unsaved = await signatures($, top, paths, until)

    if (unsaved === undefined) {
      return undefined
    }

    return { root: top, head, unsaved, spent: used + (await $.clock.now()) - started }
  })())
}

// After it: the files that changed meanwhile, or nothing when Git can't tell.
export async function changedSince($: EngineInterface, before: Snapshot): Promise<{ path: string; isGone?: boolean }[] | undefined> {
  const left = MOST_WAIT - before.spent
  const until = (await $.clock.now()) + left

  return within($, left, (async () => {
    const found = await git($, before.root, STATUS, until)

    if (found === undefined) {
      return undefined
    }
    const { head, paths } = readStatus(found)
    let saved: string[] = []

    // New versions: what they changed counts too, though it is saved now.
    if (head !== before.head && head !== '(initial)') {
      const from = before.head === '(initial)' ? EMPTY_TREE : before.head
      const names = await git($, before.root, ['diff', '--name-only', '-z', '--no-renames', from, head], until)

      if (names === undefined) {
        return undefined
      }
      saved = names.split('\0').filter(Boolean)
    }
    const all = [...new Set([...before.unsaved.keys(), ...paths, ...saved])]

    if (all.length > MOST_UNSAVED) {
      return undefined
    }
    const now = await signatures($, before.root, all, until)

    if (now === undefined) {
      return undefined
    }
    const changed = all.filter(path => !before.unsaved.has(path) || before.unsaved.get(path) !== now.get(path))

    return changed.length > MOST_CHANGED ? undefined : changed.map(path => ({ path: `${before.root}/${path}`, ...(now.get(path) === 'gone' ? { isGone: true } : {}) }))
  })())
}
