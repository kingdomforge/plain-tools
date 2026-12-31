// What is in the chat's folder, and which of it gets a copy.
import type { EngineInterface } from 'claude-code'

import { each, list } from './disk'
import { join, under } from './paths'

const MB = 1024 * 1024
// Measured on December 25, 2026 in Claude Code 2.1.354 on Windows, one command,
// added wait: 1,000 small files, first 5 to 11 s, later 0.3 s; 5,000 files, first
// 27 to 48 s, later 1 to 2 s; five files of 199 MB, 0.1 s on this fast disk. So the
// number of files is what costs time, and 5,000 is about the most that does not
// get in the way. The size limits are there so the copies don't fill the disk.
export const LIMITS = { fileBytes: 200 * MB, files: 5000, totalBytes: 1024 * MB, entries: 8000 }
export const LEFT_OUT = ['node_modules', '.git', '.venv', 'venv', '__pycache__', '.cache', '$RECYCLE.BIN', 'System Volume Information']

export type Found = { size: number; mtime: number; why?: string }
export type Scan = {
  files: Record<string, Found> // these get a copy
  more: Record<string, Found> // these do not, `why` says why
  looked: string[] // folders looked into, '' is the chat's folder
  known: string[] // every folder met
  leftOut: string[]
  links: string[]
}

export const TOO_BIG = 'too big to copy'
export const OVER = 'over the limit'

export async function scan($: EngineInterface, root: string, safety: string, home: string, windows: boolean): Promise<Scan> {
  const found: Scan = { files: {}, more: {}, looked: [], known: [''], leftOut: [], links: [] }
  const all: [string, Found][] = []
  const skipped = new Set(LEFT_OUT.map(name => name.toLowerCase()))
  // In the home folder these hold the programs' own data.
  if (under(root, home, windows) === '' && under(home, root, windows) === '') skipped.add('appdata').add('library')

  let level = ['']
  let entries = 0
  while (level.length > 0 && entries < LIMITS.entries) {
    const next: string[] = []
    const listed = new Map<string, Awaited<ReturnType<typeof list>>>()
    await each(level, async folder => {
      // One that cannot be read is not "looked into", and so is named.
      await list($, join(root, folder)).then(all => listed.set(folder, all)).catch(() => undefined)
    }, 8)
    for (const folder of level) {
      if (entries >= LIMITS.entries) break
      const inside = listed.get(folder)
      if (!inside) continue
      found.looked.push(folder)
      for (const one of inside) {
        entries++
        const name = folder === '' ? one.name : `${folder}/${one.name}`
        if (under(safety, join(root, name), windows) !== undefined) continue
        if (one.isLink) found.links.push(name)
        else if (one.kind === 'dir') {
          if (skipped.has(one.name.toLowerCase())) found.leftOut.push(name)
          else {
            next.push(name)
            found.known.push(name)
          }
        } else if (one.kind === 'file') all.push([name, { size: one.size, mtime: one.mtimeMs }])
      }
    }
    level = next
  }

  // The newest files come first: they are the ones being worked on.
  all.sort((one, two) => two[1].mtime - one[1].mtime || (one[0] < two[0] ? -1 : 1))
  let count = 0
  let total = 0
  for (const [name, file] of all) {
    if (file.size > LIMITS.fileBytes) found.more[name] = { ...file, why: TOO_BIG }
    else if (count >= LIMITS.files || total + file.size > LIMITS.totalBytes) found.more[name] = { ...file, why: OVER }
    else {
      found.files[name] = file
      count++
      total += file.size
    }
  }
  return found
}

// Folders that were met but not looked into: too much was in the way.
export const notLooked = (seen: Scan): string[] => {
  const looked = new Set(seen.looked)
  return seen.known.filter(folder => !looked.has(folder))
}
