// How much room the copies take, and removing old ones when the person asks.
// This is the one place where the mod deletes copies, and only inside its own folder.
import type { EngineInterface } from 'claude-code'

import { each, list, statOf, walk } from './disk'
import { join, nameOf, parent } from './paths'
import { ABOUT, POINT_NAME, STAMP, type Place } from './store'

export const OLD_AFTER = 30 * 24 * 60 * 60 * 1000

export async function spaceUsed($: EngineInterface, p: Place): Promise<number> {
  return (await walk($, p.safety)).files.reduce((sum, one) => sum + one.size, 0)
}

// The time in a folder's name, "2026-12-25 10-42-07 words".
export function timeOfName(name: string): number {
  const at = /^(\d{4})-(\d\d)-(\d\d) (\d\d)-(\d\d)-(\d\d) /.exec(name)
  return at ? new Date(+at[1]!, +at[2]! - 1, +at[3]!, +at[4]!, +at[5]!, +at[6]!).getTime() : NaN
}

export type Old = { dirs: string[]; messages: number; files: number; bytes: number }

export async function oldCopies($: EngineInterface, p: Place, now: number): Promise<Old> {
  const limit = now - OLD_AFTER
  const old: Old = { dirs: [], messages: 0, files: 0, bytes: 0 }
  const add = async (dir: string) => {
    const found = (await walk($, dir)).files
    old.dirs.push(dir)
    old.files += found.filter(one => nameOf(one.path) !== 'note.json').length
    old.bytes += found.reduce((sum, one) => sum + one.size, 0)
  }
  for (const project of await list($, p.safety)) {
    if (project.kind !== 'dir' || project.isLink) continue
    const folder = join(p.safety, project.name)
    // Only folders this mod made.
    const about = await statOf($, join(folder, ABOUT))
    if (!about) continue
    let newer = 0
    for (const one of await list($, folder)) {
      if (one.kind !== 'dir' || one.isLink || !POINT_NAME.test(one.name)) continue
      if (timeOfName(one.name) < limit) {
        await add(join(folder, one.name))
        old.messages++
      } else newer++
    }
    const latest = join(folder, 'Latest copy')
    if (newer === 0 && about.mtimeMs < limit && (await statOf($, latest))) await add(latest)
  }
  return old
}

async function removeTree($: EngineInterface, folder: string): Promise<void> {
  const inside = await list($, folder)
  await each(inside, async one => {
    const path = join(folder, one.name)
    if (one.kind === 'dir' && !one.isLink) await removeTree($, path)
    else await $.fs.remove(path)
  }, 8)
  await $.fs.remove(folder)
}

export async function removeCopies($: EngineInterface, p: Place, dirs: string[]): Promise<number> {
  let failed = 0
  for (const dir of dirs) {
    // Exactly two steps below the folder of copies, and nothing else.
    const isOurs = parent(parent(dir)) === p.safety && (POINT_NAME.test(nameOf(dir)) || nameOf(dir) === 'Latest copy')
    if (!isOurs) continue
    // Another chat may remember what was in it.
    if (nameOf(dir) === 'Latest copy') await $.fs.remove(join(parent(dir), STAMP)).catch(() => undefined)
    await removeTree($, dir).catch(() => failed++)
  }
  return failed
}
