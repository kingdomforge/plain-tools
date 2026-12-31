// Paths and names. Nothing here touches the disk.

export const isWindows = (path: string): boolean => /^[A-Za-z]:[\\/]|^\\\\/.test(path) || /^[A-Za-z]:\//.test(path)

// One spelling for a path: forward slashes on Windows, no "." or "..".
export function tidy(path: string, windows: boolean): string {
  const slashed = windows ? path.replace(/\\/g, '/') : path
  const lead = slashed.startsWith('//') ? '//' : slashed.startsWith('/') ? '/' : ''
  const parts: string[] = []
  for (const part of slashed.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..' && parts.length > 0 && !(windows && parts.length === 1 && parts[0]!.endsWith(':'))) parts.pop()
    else parts.push(part)
  }
  if (windows && lead === '' && /^[a-z]:$/.test(parts[0] ?? '')) parts[0] = parts[0]!.toUpperCase()
  const joined = lead + parts.join('/')
  return /^[A-Za-z]:$/.test(joined) ? `${joined}/` : joined || '.'
}

export const join = (folder: string, name: string): string => (name === '' ? folder : `${folder.replace(/\/$/, '')}/${name}`)
export const parent = (path: string): string => {
  const cut = path.lastIndexOf('/')
  if (cut < 0) return ''
  const up = path.slice(0, cut)
  return up === '' ? '/' : /^[A-Za-z]:$/.test(up) ? `${up}/` : up
}
export const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

// A path as Claude or a command wrote it, made absolute.
export function absolute(path: string, base: string, windows: boolean): string {
  // Git Bash writes C:\ as /c/
  const bash = windows ? /^\/([A-Za-z])(\/.*)?$/.exec(path) : null
  if (bash) return tidy(`${bash[1]!.toUpperCase()}:${bash[2] ?? '/'}`, windows)
  const isFull = windows ? /^([A-Za-z]:|[\\/])/.test(path) : path.startsWith('/')
  return tidy(isFull ? path : `${base}/${path}`, windows)
}

// The part of `path` under `folder`, or undefined when it is somewhere else.
export function under(folder: string, path: string, windows: boolean): string | undefined {
  const flat = (text: string) => (windows ? text.toLowerCase() : text)
  const top = folder.replace(/\/$/, '')
  if (flat(path) === flat(top)) return ''
  return flat(path).startsWith(`${flat(top)}/`) ? path.slice(top.length + 1) : undefined
}

// Where a file's copy goes, inside a folder of copies.
export function storeName(root: string, path: string, windows: boolean): string {
  const inside = under(root, path, windows)
  if (inside !== undefined && inside !== '') return inside
  return `outside the folder/${path.replace(/^\/\//, 'network/').replace(/^\//, '').replace(/^([A-Za-z]):/, '$1')}`
}

export function hash(text: string): string {
  let sum = 0x811c9dc5
  for (let at = 0; at < text.length; at++) sum = Math.imul(sum ^ text.charCodeAt(at), 0x01000193) >>> 0
  return sum.toString(36).padStart(7, '0')
}

// Windows' own programs struggle past 260 letters, so a deep copy gets a short name.
export const LONGEST = 250
export function fitting(folder: string, sub: string): string {
  if (join(folder, sub).length <= LONGEST) return join(folder, sub)
  const name = nameOf(sub)
  const named = join(folder, `long names/${hash(sub)}/${name}`)
  if (named.length <= LONGEST) return named
  const dot = name.lastIndexOf('.')
  const ending = dot > 0 ? name.slice(dot).slice(0, 12) : ''
  return join(folder, `long names/${hash(sub)}${ending}`)
}

// Words that can be a folder name on Windows, Mac and Linux.
export function cleanName(words: string, most = 40): string {
  const plain = words.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  const short = Array.from(plain).slice(0, most).join('').replace(/[. ]+$/, '')
  if (short === '') return 'message'
  return /^(con|prn|aux|nul|com\d|lpt\d)($|\.)/i.test(short) ? `_${short}` : short
}

const two = (value: number) => String(value).padStart(2, '0')
export function stamp(time: number): string {
  const when = new Date(time)
  return `${when.getFullYear()}-${two(when.getMonth() + 1)}-${two(when.getDate())} ${two(when.getHours())}-${two(when.getMinutes())}-${two(when.getSeconds())}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const day = (time: number): string => `${new Date(time).getDate()} ${MONTHS[new Date(time).getMonth()]}`
export function clockTime(time: number, now: number): string {
  const when = new Date(time)
  const hour = `${two(when.getHours())}:${two(when.getMinutes())}`
  return when.toDateString() === new Date(now).toDateString() ? hour : `${day(time)} ${hour}`
}

export function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(bytes < 10 * 1024 ** 2 ? 1 : 0)} MB`
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}

export const many = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`
