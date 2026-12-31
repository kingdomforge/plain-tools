// A disk in memory that behaves like Windows (capital letters don't count), and
// the parts of Claude Code the mod talks to. Links and read-only files behave as
// Claude Code 2.1.354 did on a real Windows disk (December 31, 2026).
import type { On } from 'claude-code'
import { expect, type Engine } from 'claude-code/testing'

export const ROOT = 'C:/work'
export const SAFETY = 'C:/home/Put It Back Copies'

type Node = { name: string; dir: boolean; text: string; size: number; mtime: number; link?: string }

export class World {
  nodes = new Map<string, Node>()
  time = new Date(2026, 11, 25, 10, 42, 0).getTime()
  sid = 'aaaa1111'
  root = ROOT
  toasts: string[] = []
  isPlaced = false
  opened: string[] = []
  result: object = {} // what a tool answers with
  stops = false // a file tool writes and then never reports back
  failed = false // the tool reports that it failed
  trouble: ((path: string) => void) | undefined // may break any write
  status: (string | undefined)[] = []
  timer: Promise<void> = new Promise(() => undefined) // when a timer goes off
  copies: string[] = []
  removed: string[] = []
  locked = new Set<string>() // files no one can read
  fault: ((from: string, to: string) => void) | undefined // may break a copy
  isFull = false // nothing can be written into the folder of copies
  sealed = new Set<string>() // folders that can't be listed
  commands: Record<string, () => void> = {}
  exact = false // true: capital letters count, as on Linux
  home = 'C:\\home'
  readonly = new Set<string>() // files that can't be written over; they can be moved and removed
  missing = new Set<string>() // calls an older Claude Code does not have

  key(path: string): string {
    return this.exact ? this.tidy(path) : this.tidy(path).toLowerCase()
  }
  // Where a path leads with every link followed.
  follow(path: string): string {
    let at = ''
    for (const part of this.tidy(path).split('/')) {
      at = at === '' ? part : `${at}/${part}`
      const link = this.nodes.get(this.key(at))?.link
      if (link !== undefined) at = this.tidy(link)
    }
    return at
  }
  // The same, but a link at the very end stays itself.
  own(path: string): string {
    const parts = this.tidy(path).split('/')
    const name = parts.pop()!
    return parts.length === 0 ? name : `${this.follow(parts.join('/'))}/${name}`
  }
  link(path: string, target: string): void {
    this.rm(path)
    this.parents(path)
    this.nodes.set(this.key(path), { name: this.tidy(path).split('/').at(-1)!, dir: false, text: '', size: 0, mtime: ++this.time, link: target })
  }

  tidy(path: string): string {
    const out: string[] = []
    // The kit puts the drive in front of "/work" on Windows; a Linux disk has none.
    for (const part of path.replace(/\\/g, '/').replace(this.exact ? /^[A-Za-z]:/ : /^$/, '').split('/')) {
      if (part === '..') out.pop()
      else if (part !== '' && part !== '.') out.push(part)
    }
    return out.join('/')
  }
  at(path: string): Node | undefined {
    return this.nodes.get(this.key(path))
  }
  parents(path: string): void {
    const parts = this.tidy(path).split('/')
    for (let n = 1; n < parts.length; n++) {
      const up = parts.slice(0, n).join('/')
      const node = this.at(up)
      if (node && !node.dir) throw new Error(`ENOTDIR: ${up}`)
      if (!node) this.nodes.set(this.key(up), { name: parts[n - 1]!, dir: true, text: '', size: 0, mtime: 0 })
    }
  }
  write(path: string, text: string, size = text.length, mtime = ++this.time): void {
    this.parents(path)
    const old = this.at(path)
    if (old?.dir) throw new Error(`EISDIR: ${path}`)
    const key = this.key(path)
    this.nodes.set(key, { name: old?.name ?? this.tidy(path).split('/').at(-1)!, dir: false, text, size, mtime })
  }
  mkdir(path: string): void {
    this.parents(`${path}/x`)
  }
  inside(path: string): [string, Node][] {
    const lead = `${this.key(path)}/`
    return [...this.nodes].filter(([key]) => key.startsWith(lead))
  }
  rm(path: string): void {
    for (const [key] of this.inside(path)) this.nodes.delete(key)
    this.nodes.delete(this.key(path))
  }
  mv(from: string, to: string): void {
    const node = this.at(from)!
    const moved = this.inside(from).map(([, one]) => one)
    const paths = this.inside(from).map(([key]) => this.path(key).slice(this.tidy(from).length))
    this.rm(from)
    this.parents(to)
    this.nodes.set(this.key(to), { ...node, name: this.tidy(to).split('/').at(-1)! })
    paths.forEach((rest, n) => this.nodes.set(this.key(`${this.tidy(to)}${rest}`), moved[n]!))
  }
  path(key: string): string {
    const parts = key.split('/')
    return parts.map((_, n) => this.nodes.get(parts.slice(0, n + 1).join('/'))!.name).join('/')
  }
  text(path: string): string | undefined {
    const node = this.at(path)
    // Only the exact name counts.
    return node && !node.dir && node.link === undefined && this.path(this.key(path)) === this.tidy(path) ? node.text : undefined
  }
  // Every file under a folder, with its text.
  files(folder: string): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [key, node] of this.inside(folder)) {
      if (!node.dir) out[this.path(key).slice(this.tidy(folder).length + 1)] = node.text
    }
    return Object.fromEntries(Object.entries(out).sort())
  }
  folders(folder: string): string[] {
    return this.inside(folder).filter(([, node]) => node.dir).map(([key]) => this.path(key).slice(this.tidy(folder).length + 1)).sort()
  }
  project(): string {
    return this.inside(SAFETY).filter(([key, node]) => node.dir && key.split('/').length === this.tidy(SAFETY).split('/').length + 1).map(([key]) => this.path(key))[0]!
  }
  points(): string[] {
    const depth = this.project().split('/').length + 1
    return this.inside(this.project()).map(([key]) => this.path(key)).filter(path => path.split('/').length === depth && /^\d{4}-/.test(path.split('/').at(-1)!)).sort()
  }
}

const missing = (path: string) => new Error(`ENOENT: no such file or directory, ${path}`)

export function setUp(on: On, world = new World()): World {
  const gone = (name: string) => {
    if (world.missing.has(name)) throw new Error(`$.fs.${name} is not a function`)
  }
  const unwritable = (path: string) => {
    if (world.readonly.has(world.tidy(path))) throw new Error(`EPERM: operation not permitted, ${path}`)
    if (world.at(path)?.link !== undefined) throw new Error(`refused: it writes a file other than the one it reads, ${path}`)
  }
  world.mkdir(world.root)
  world.mkdir('C:/home')
  const guard = (path: string) => {
    if (world.isFull && world.tidy(path).startsWith(SAFETY)) throw new Error('ENOSPC: no space left on device')
    world.trouble?.(world.tidy(path))
  }
  type Call = { path: string; text: string; from: string; to: string }
  const refusing = (answer: (_: unknown, e: Call) => unknown) => ((_: unknown, e: Call) => {
    try {
      return answer(_, e)
    } catch (error) {
      return { deny: (error as Error).message }
    }
  }) as never
  const stat = (node: Node) => ({ kind: node.dir ? 'dir' : 'file', size: node.size, mtimeMs: node.mtime, isLink: false } as const)
  on('fs.stat', refusing((_, e) => {
    const own = world.at(world.own(e.path))
    if (!own) throw missing(e.path)
    const lands = world.follow(e.path)
    const node = world.at(lands) ?? own
    const lead = world.exact ? '/' : ''
    const resolve = (e as unknown as { resolve?: boolean }).resolve
    return { value: { ...stat(node), isLink: own.link !== undefined, ...(resolve ? { realPath: `${lead}${world.path(world.key(lands))}` } : {}) } }
  }))
  on('fs.list', refusing((_, e) => {
    const folder = world.follow(e.path)
    if (!world.at(folder)?.dir) throw missing(e.path)
    if (world.sealed.has(world.tidy(e.path))) throw new Error(`EPERM: operation not permitted, ${e.path}`)
    const depth = folder.split('/').length + 1
    return {
      value: world.inside(folder).filter(([key]) => key.split('/').length === depth).map(([, one]) =>
        one.link === undefined
          ? { name: one.name, kind: stat(one).kind, size: one.size, mtimeMs: one.mtime, isLink: false }
          : { name: one.name, kind: 'other', size: 0, mtimeMs: 0, isLink: true }),
    }
  }))
  on('fs.exists', refusing((_, e) => ({ value: world.at(world.follow(e.path)) !== undefined })))
  on('fs.read', refusing((_, e) => {
    const node = world.at(world.follow(e.path))
    if (!node || node.dir) throw missing(e.path)
    return { value: node.text }
  }))
  on('fs.write', refusing((_, e) => {
    guard(e.path)
    const to = world.own(e.path)
    unwritable(to)
    world.write(to, e.text)
    return { value: undefined }
  }))
  on('fs.copy', refusing((_, e) => {
    gone('copy')
    const node = world.at(world.follow(e.from))
    if (!node || node.dir) throw missing(e.from)
    if (world.locked.has(world.tidy(e.from))) throw new Error(`EBUSY: resource busy, ${e.from}`)
    guard(e.to)
    world.fault?.(world.tidy(e.from), world.tidy(e.to))
    const to = world.own(e.to)
    unwritable(to)
    world.copies.push(world.tidy(e.to))
    world.write(to, node.text, node.size, node.mtime)
    return { value: undefined }
  }))
  on('fs.rename', refusing((_, e) => {
    gone('rename')
    const from = world.own(e.from)
    const node = world.at(from)
    if (!node) throw missing(e.from)
    if (node.dir || node.link !== undefined) throw new Error(`refused: it takes a regular file, ${e.from}`)
    guard(e.to)
    // The read-only mark goes along with the file.
    const isMarked = world.readonly.delete(world.tidy(from))
    world.mv(from, world.own(e.to))
    if (isMarked) world.readonly.add(world.tidy(e.to))
    return { value: undefined }
  }))
  on('fs.remove', refusing((_, e) => {
    gone('remove')
    const path = world.own(e.path)
    const node = world.at(path)
    if (!node) throw missing(e.path)
    if (node.dir && world.inside(path).length > 0) throw new Error(`ENOTEMPTY: ${e.path}`)
    world.removed.push(world.tidy(path))
    world.readonly.delete(world.tidy(path))
    world.rm(path)
    return { value: undefined }
  }))
  on('session.root', () => ({ value: world.root }))
  on('session.id', () => ({ value: world.sid }))
  on('env.get', (_, e) => ({ value: e.name === 'USERPROFILE' ? world.home : undefined }))
  on('clock.now', () => ({ value: (world.time += 1000) }))
  on('clock.sleep', () => ({ value: undefined }))
  // A timer goes off only when a test says the time has passed.
  on('clock.after', async () => {
    await world.timer
    return { value: undefined }
  })
  on('ui.status', (_, e) => {
    world.status.push(e.text)
    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    world.toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.open', (_, e) => {
    world.opened.push(e.id)
    return { value: world.isPlaced ? { isPlaced: true } : { isPlaced: false, reason: 'no screen' } }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }) as never)
  on('command.register', () => ({ value: { command: 'put-it-back' } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', async (_, e) => {
    const call = e as unknown as { tool: string; file_path?: string; notebook_path?: string; content?: string; old_string?: string; new_string?: string; command?: string; path?: string }
    if (call.tool === 'Write') world.write(world.follow(call.file_path!), call.content!)
    else if (call.tool === 'Edit') world.write(world.follow(call.file_path!), world.at(world.follow(call.file_path!))!.text.replace(call.old_string!, call.new_string!))
    else if (call.tool === 'NotebookEdit') world.write(world.follow(call.notebook_path!), 'notebook changed')
    else if (call.tool.startsWith('mcp__')) world.write(world.follow(call.path!), call.content!)
    else await (world.commands[call.command!] as (() => unknown) | undefined)?.()
    if (world.stops) throw new Error('the tool was stopped')
    return world.failed ? { result: world.result, isError: true } : { result: world.result }
  })
  return world
}

type Kit = Engine

export const say = async ($: Kit, text: string) => void (await $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false }))
export const write = async ($: Kit, path: string, content: string) => void (await $.tool.call({ tool: 'Write', file_path: path, content }))
export const run = async ($: Kit, world: World, command: string, effect: () => void, more: { run_in_background?: boolean } = {}) => {
  world.commands[command] = effect
  await $.tool.call({ tool: 'Bash', command, ...more })
}
// The number the list gives a message.
export const pick = (listed: string, words: string): number =>
  Number(listed.split('\n').find(line => /^\d+\. /.test(line) && line.includes(words))?.split('.')[0])
// "/put-it-back" in a place that draws nothing: the answer is text.
export const type = async ($: Kit, args = ''): Promise<string> => {
  const answer = await $.command.run({ command: 'put-it-back', args, origin: { kind: 'composer' }, presentation: 'transcript' } as never)
  return (answer as { text?: string }).text ?? ''
}
export const PANE = {
  plugin: 'put-it-back',
  component: 'Pane',
  requestId: 'put-it-back',
  props: { title: 'Put it back', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

// A command that does its work and never reports back: stopped, or the app closed.
export const cut = async ($: Kit, world: World, command: string, effect: () => void) => {
  await expect(run($, world, command, () => {
    effect()
    throw new Error('the command was stopped')
  })).rejects.toThrow()
}
