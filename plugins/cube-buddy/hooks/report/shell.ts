// READING A COMMAND from its first word to its last. A test run counts as the
// whole test only when every part of its command has one of the shapes this
// file knows. Anything else is "part only": there is no list of bad forms here,
// only the short list of harmless ones.

export type Shell = 'Bash' | 'PowerShell'

// What the rules make of a command's parts, for the ones that matter: where it
// moves, and each test or check, with the sign that follows it.
export type Part = { cd?: string; check?: string; after: string }
// `why` says which part wasn't on the list; '' means the whole command was read.
export type Reading = { why: string; parts: Part[] }

type Piece = { lit: string } | { name: string; quoted: boolean } | { sub: Token[]; text: string; quoted: boolean }
type Token = { op: string; isToFile?: boolean; runs?: boolean } | { raw: string; pieces: Piece[] }
// `isToFile`: a redirect that can fail. `runs`: a redirect's file name runs a command.
type Segment = { words: { raw: string; pieces: Piece[] }[]; group?: Token[]; isRedirected?: boolean; isToFile?: boolean; runs?: boolean }
// Stands where a redirect stood: a file that can't be opened stops the command.
const REDIRECT = '>'

// THE PATH FORMS THE CUBE LOOKS AT. It works with the tidied path (norm in
// rules.ts). For these forms only, that is certain to be the folder the shell
// reaches, when it reaches one at all. Every other form reads "can't tell".
//   - some leading "..", then plain names: ../a, a/b, ./a
//   - a whole path as that shell writes it, without "..": C:\Users\YourName\a or C:/Users/YourName/a, in Git
//     Bash also /c/Users/YourName/a, and /a where the start folder is such a path (Linux, Mac)
// `raw`: the word as written. `to`: the same with quotes and variables taken out.
export function isCertainPath(raw: string, to: string, from: string, isPs: boolean): boolean {
  const isQuoted = /^("[^"]*"|'[^']*')$/.test(raw)
  // Signs that a shell or a program may read as something else.
  if (/[\x00-\x1f*?"<>|$`%()]/.test(to)) return false
  if (isPs) {
    // Only a name as written, bare or in one pair of quotes: "a"b is two words
    // there, "," makes a list, [ ] is a pattern, and curly quotes and long
    // dashes are quotes and dashes too.
    if (!/^("[^"$]*"|'[^']*'|[^"'$]*)$/.test(raw) || /[[\]\u2013-\u2015\u2018-\u201f]/.test(raw) || (!isQuoted && raw.includes(','))) return false
  } else {
    // Without quotes { } can spell another name, and a variable is split at spaces.
    if (!isQuoted && (/[{}]/.test(raw) || (raw.includes('$') && /\s/.test(to)))) return false
    // Bash eats a "\": only one inside quotes, with no variable, is kept.
    if (to.includes('\\') && !/^("[^"$]*"|'[^']*')$/.test(raw)) return false
  }
  // The start folder says which kind of path this PC writes ('' : it isn't said).
  const hasDrive = /^([A-Za-z]:|[\\/][A-Za-z]([\\/]|$))/.test(from)
  const isPosix = !hasDrive && /^\/(?!\/)/.test(from)
  let rest = to
  let isWhole = true
  if (/^[A-Za-z]:[\\/]/.test(to)) {
    if (isPosix) return false
    rest = to.slice(3)
  } else if (!isPs && /^\/[A-Za-z](\/|$)/.test(to)) {
    if (isPosix) return false
    rest = to.slice(3)
  } else if (/^\/(?![\\/])/.test(to)) {
    // "/a" is the drive's top in PowerShell and Git's own folder in Git Bash.
    if (!isPosix || /^\/[A-Za-z](\/|$)/.test(to)) return false
    rest = to.slice(1)
  } else if (/^([\\/~+-]|$)/.test(to)) {
    return false
  } else {
    isWhole = false
  }
  let isNamed = false

  return rest.split(/[\\/]/).every(part => {
    if (part === '' || part === '.') return true
    if (part === '..') return !isWhole && !isNamed
    isNamed = true

    // Another drive's sign, and a name that Windows would cut short.
    return !part.includes(':') && !/[. ]$/.test(part)
  })
}

class Unread extends Error {}
const no = (why: string): never => {
  throw new Unread(why)
}

// Programs that run on their own: they can't move the shell that called them or
// change its settings. No shell is here, and nothing that runs words as commands.
const HELPERS = new Set(('echo printf cat head tail grep rg sed awk sort uniq cut tr wc ls pwd date sleep stat du file which find diff cmp cp mv rm mkdir rmdir touch tee '
  + 'git node python python3 py npm npx ffmpeg ffprobe tar zip unzip sha1sum sha256sum md5sum curl chmod ln basename dirname realpath jq cygpath mktemp '
  + 'true false test [ : wait kill claude').split(' '))
const PS_HELPERS = new Set(('echo write-output write-host select-object select-string out-string out-null out-host get-content cat ls dir pwd get-location get-date '
  + 'git node python npm npx ffmpeg claude').split(' '))
const SWITCH = /^([-+][euxo]+|pipefail|errexit|nounset|xtrace)$/
// Programs a test or check is started by.
const RUNNERS = /^(vitest|jest|pytest|mocha|eslint|playwright|npm|pnpm|yarn|bun|cargo|go|node|python3?|tsc)$/
const APP = /(^|[\\/])claude(\.exe)?$/i
// Programs that leave every folder where it is: after any other one, a folder
// that was there before the command may be gone when a "cd" comes to it.
const KEEPS = new Set(('echo printf cat head tail grep rg sort uniq cut tr wc ls pwd date sleep stat du which file diff cmp basename dirname realpath '
  + 'jq sha1sum sha256sum md5sum cygpath mktemp touch tee mkdir true false test [ : write-output write-host select-object select-string out-string '
  + 'out-null out-host get-content dir get-location get-date').split(' '))
// Git's commands that only read.
const GIT_READS = /^(status|log|diff|show|rev-parse)$/
// Where a redirect can't fail: nowhere, or the two outputs every command has.
const SAFE_TARGET = /^(\/dev\/null|&[12-])$/
// Set for every command by the app: its own program.
const APP_VARIABLES = /^(CLAUDE_EXE|CLAUDE_CODE_EXECPATH)$/

// ------------------------------------------------------------------ signs -----

function lex(text: string, at: number, isPs: boolean, closes: boolean): { tokens: Token[]; end: number } {
  const tokens: Token[] = []
  const heredocs: { word: string; isTabbed: boolean; isQuoted: boolean }[] = []
  let pieces: Piece[] = []
  let started = -1
  let depth = 0
  let i = at
  // The next word is a file's name or a text for a program, not a word of the command.
  let isTarget = false

  const lit = (s: string): void => {
    const last = pieces.at(-1)
    if (last !== undefined && 'lit' in last) last.lit += s
    else pieces.push({ lit: s })
  }
  const begin = (): void => {
    if (started < 0) started = i
  }
  const end = (): void => {
    if (started < 0) return
    if (isTarget) {
      isTarget = false
      // The redirect before this file name: what kind of place it writes to.
      const sign = tokens.at(-1) as { op: string; isToFile?: boolean; runs?: boolean }
      sign.isToFile = !SAFE_TARGET.test(text.slice(started, i))
      sign.runs = pieces.some(p => 'sub' in p)
    } else tokens.push({ raw: text.slice(started, i), pieces })
    pieces = []
    started = -1
  }
  const op = (sign: string, length = sign.length): void => {
    end()
    tokens.push({ op: sign })
    i += length
  }
  const dollar = (quoted: boolean): void => {
    const next = text[i + 1] ?? ''
    // PowerShell's own forms: only a plain variable inside quotes passes.
    if (isPs && (!quoted || next === '(' || next === '{')) no('a PowerShell variable or expression')
    if (next === '(') {
      const inner = lex(text, i + 2, isPs, true)
      pieces.push({ sub: inner.tokens, text: text.slice(i + 2, inner.end - 1), quoted })
      i = inner.end
      return
    }
    const braced = next === '{' ? text.indexOf('}', i + 2) : -1
    if (next === '{') {
      if (braced < 0) no('an open ${')
      // ${X:=word} sets X while it is read.
      if (/^\w+:?=/.test(text.slice(i + 2, braced))) no('a setting inside ${ }')
      pieces.push({ name: text.slice(i + 2, braced), quoted })
      i = braced + 1
      return
    }
    const name = text.slice(i + 1).match(/^([A-Za-z_]\w*|[?$!#@*0-9-])/)?.[0]
    if (name === undefined) {
      lit('$')
      i++
      return
    }
    pieces.push({ name, quoted })
    i += 1 + name.length
  }

  while (i < text.length) {
    const c = text[i]!
    const next = text[i + 1] ?? ''

    if (c === ' ' || c === '\t' || c === '\r') {
      end()
      i++
    } else if (c === '\\' && !isPs) {
      if (next === '\n' || (next === '\r' && text[i + 2] === '\n')) {
        i += next === '\n' ? 2 : 3
        continue
      }
      begin()
      // Before a letter it is most likely a Windows path: keep it.
      lit(/[\w.~]/.test(next) ? `\\${next}` : next)
      i += 2
    } else if (c === '`') {
      no('a backtick')
    } else if (c === "'") {
      begin()
      let close = text.indexOf("'", i + 1)
      while (isPs && close >= 0 && text[close + 1] === "'") close = text.indexOf("'", close + 2)
      if (close < 0) no('an open quote')
      lit(text.slice(i + 1, close))
      i = close + 1
    } else if (c === '"') {
      begin()
      lit('')
      i++
      for (;;) {
        const q = text[i]
        if (q === undefined) no('an open quote')
        if (q === '"') {
          if (isPs && text[i + 1] === '"') {
            lit('"')
            i += 2
            continue
          }
          i++
          break
        }
        if (q === '`') no('a backtick')
        if (q === '\\' && !isPs && /["$`\\\n]/.test(text[i + 1] ?? '')) {
          if (text[i + 1] !== '\n') lit(text[i + 1]!)
          i += 2
        } else if (q === '$') {
          dollar(true)
        } else {
          lit(q!)
          i++
        }
      }
    } else if (c === '$') {
      begin()
      dollar(false)
    } else if (c === '#' && started < 0) {
      const line = text.indexOf('\n', i)
      i = line < 0 ? text.length : line
    } else if (c === '\n') {
      op('\n')
      // The lines up to the closing word are a text for a program.
      for (const doc of heredocs.splice(0)) {
        // Without quotes a "\" at a line's end joins it to the next one.
        let isJoined = false
        for (;;) {
          if (i >= text.length) no('an open <<')
          const start = i
          const stop = text.indexOf('\n', i)
          const line = text.slice(i, stop < 0 ? text.length : stop)
          i = stop < 0 ? text.length : stop + 1
          // As Bash compares it: the whole line, after "<<-" without its tabs.
          const bare = doc.isTabbed ? line.replace(/^\t+/, '') : line
          if (!isJoined && bare === doc.word) break
          // Inside $( ) the closing sign may share the last line.
          if (!isJoined && closes && bare.startsWith(`${doc.word})`)) {
            i = start + line.length - bare.length + doc.word.length
            break
          }
          isJoined = !doc.isQuoted && line.match(/\\*$/)![0].length % 2 === 1
        }
      }
    } else if (c === ';') {
      if (next === ';') no('a case')
      op(';')
    } else if (c === '&') {
      if (next === '&') op('&&')
      else if (next === '>') {
        op(REDIRECT, text[i + 2] === '>' ? 3 : 2)
        isTarget = true
      } else if (isPs) {
        // The call sign in front of a program.
        const last = tokens.at(-1)
        if (started >= 0 || !(last === undefined || ('op' in last && last.op !== REDIRECT))) no('a PowerShell background job')
        i++
      } else op('&')
    } else if (c === '|') {
      if (next === '|') op('||')
      else op('|', next === '&' ? 2 : 1)
    } else if (c === '>' || c === '<') {
      // "2>": the number belongs to the sign.
      if (started >= 0 && /^\d+$/.test(text.slice(started, i))) {
        pieces = []
        started = -1
      }
      end()
      if (next === '(') no('a process as a file')
      if (c === '<' && next === '<' && text[i + 2] !== '<') {
        if (isPs) no('a PowerShell <<')
        // The word must end there: <<E"x" ends at "Ex", not at "E".
        const word = text.slice(i).match(/^<<(-?)[ \t]*(\\?)(['"]?)([\w.-]+)\3(?=[\s;&|<>()]|$)/)
        if (word === null) no('a << without a plain word')
        heredocs.push({ word: word![4]!, isTabbed: word![1] === '-', isQuoted: word![2] !== '' || word![3] !== '' })
        i += word![0].length
        continue
      }
      const sign = text.slice(i).match(/^(<<<|>>|>&\d|>&-|<&\d|>\||[<>]&?)/)![0]
      op(REDIRECT, sign.length)
      // ">&9" fails when 9 is not open.
      if (/^[<>]&[03-9]$/.test(sign)) (tokens.at(-1) as { isToFile?: boolean }).isToFile = true
      isTarget = !/&\d|&-/.test(sign)
    } else if (c === '(' || c === ')') {
      if (isPs) no('a PowerShell ( )')
      // (( )) is not a group: it counts, and can set a name right here.
      if (c === '(' && next === '(') no('a (( ))')
      end()
      if (c === ')' && closes && depth === 0) {
        if (heredocs.length > 0) no('an open <<')
        return { tokens, end: i + 1 }
      }
      depth += c === '(' ? 1 : -1
      if (depth < 0) no('a ) too many')
      op(c)
    } else if (isPs && /[{}@[\]]/.test(c)) {
      no('a PowerShell block')
    } else {
      begin()
      lit(c)
      i++
    }
  }
  end()
  if (closes) no('an open $(')
  if (depth !== 0) no('an open (')
  if (heredocs.length > 0) no('an open <<')

  return { tokens, end: i }
}

// Commands with the sign after each; a group "( )" is one command.
function segments(tokens: readonly Token[]): { segment: Segment; after: string }[] {
  const list: { segment: Segment; after: string }[] = []
  let segment: Segment = { words: [] }
  const close = (after: string): void => {
    if (segment.words.length > 0 || segment.group !== undefined) list.push({ segment, after })
    // A new line, after a sign or a comment, joins nothing.
    else if (after !== '\n' && after !== '') no(`nothing before ${after}`)
    segment = { words: [] }
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!

    if (!('op' in token)) {
      if (segment.group !== undefined) no('words after ( )')
      segment.words.push(token)
    } else if (token.op === REDIRECT) {
      segment.isRedirected = true
      if (token.isToFile === true) segment.isToFile = true
      if (token.runs === true) segment.runs = true
    } else if (token.op === '(') {
      if (segment.words.length > 0 || segment.group !== undefined) no('a name before ( )')
      let depth = 1
      let j = i + 1
      for (; j < tokens.length; j++) {
        const inner = tokens[j]!
        if ('op' in inner && inner.op === '(') depth++
        if ('op' in inner && inner.op === ')' && --depth === 0) break
      }
      segment.group = tokens.slice(i + 1, j)
      i = j
    } else {
      close(token.op)
    }
  }
  close('')

  return list
}

// ------------------------------------------------------------------ parts -----

export type Rules = {
  // Does this text start a test or check?
  isCheck: (text: string) => boolean
  isHarmlessSetting: (name: string, value: string) => boolean
  // Does "cd to" lead to the folder the command starts in?
  isStart: (to: string, from: string) => boolean
  // The folder "cd to" leads to from another; '' can't be told.
  resolve: (from: string, to: string) => string
  // Was this folder seen before the command ran? Without it, none was.
  isThere?: (folder: string) => boolean
}

// `unsure`: names whose value the real shell may not have.
// `world`, shared with every ( ) and $( ): has something run that may have
// removed, moved or replaced a folder?
type Read = { names: Map<string, string>; unsure: Set<string>; rules: Rules; isPs: boolean; from: string; moved: boolean; world: { isChanged: boolean } }
// A copy for a ( ) or $( ): what it sets stays inside.
const inner = (read: Read): Read => ({ ...read, names: new Map(read.names), unsure: new Set(read.unsure) })

// A word with its variables filled in; undefined when one can't be told.
function filled(pieces: readonly Piece[], read: Read): string | undefined {
  let out = ''

  for (const piece of pieces) {
    if ('lit' in piece) out += piece.lit
    else if ('name' in piece) {
      const value = read.unsure.has(piece.name) ? undefined : read.names.get(piece.name) ?? (APP_VARIABLES.test(piece.name) ? 'claude' : undefined)
      if (value === undefined) return undefined
      out += value
    } else if (/^\s*pwd(\s+-W)?\s*$/.test(piece.text)) {
      // After a cd it is another folder than the one the command began in.
      if (read.moved) return undefined
      out += read.from === '' ? '.' : read.from
    } else {
      const converted = piece.text.match(/^\s*cygpath\s+-\w+\s+"?([^"]*)"?\s*$/)?.[1]
      const value = converted?.replace(/\$\{?(\w+)\}?/g, (whole, name: string) => (read.unsure.has(name) ? whole : read.names.get(name) ?? whole))
      if (value === undefined || value.includes('$')) return undefined
      out += value
    }
  }

  return out
}

// The test or check words as one text, with what can be filled in. A value
// with a space stays as written: in two words it would read as something else.
function textOfCheck(words: Segment['words'], read: Read): string {
  return words.map(word => {
    if (word.pieces.every(p => 'lit' in p)) return word.raw
    const value = filled(word.pieces, read)

    return value === undefined || /[\s"]/.test(value) ? word.raw : `"${value}"`
  }).join(' ')
}

const ASSIGNS = /^([A-Za-z_]\w*)(\+?)=/
const nameOf = (word: Segment['words'][number]): string | undefined => ('lit' in (word.pieces[0] ?? {}) ? (word.pieces[0] as { lit: string }).lit.match(ASSIGNS)?.[1] : undefined)
// The value of NAME=value, filled in when it can be.
function valueOf(word: Segment['words'][number], read: Read): string | undefined {
  const [first, ...rest] = word.pieces as [{ lit: string }, ...Piece[]]

  return filled([{ lit: first.lit.replace(ASSIGNS, '') }, ...rest], read)
}

// A name that was set. `isUnknown`: what it holds now can't be told.
type Set_ = { name: string; isUnknown: boolean }

// S2 and S3.
function setting(word: Segment['words'][number], isExport: boolean, read: Read): Set_[] {
  const name = nameOf(word)
  if (name === undefined) {
    // "export X" hands on a variable the command has.
    const bare = filled(word.pieces, read) ?? ''
    if (!isExport || !(/^[A-Za-z][A-Za-z0-9]?$/.test(bare) || read.rules.isHarmlessSetting(bare, ''))) no(`setting ${bare}`)
    return []
  }
  const value = valueOf(word, read)
  const isOwn = /^[A-Za-z][A-Za-z0-9]?$/.test(name)
  if (!(isOwn || read.rules.isHarmlessSetting(name, value ?? '?') || APP.test(value ?? ''))) no(`setting ${name}`)
  // "+=" adds to what is there, and a name made of an unsure one is unsure.
  const isUnknown = /^\w+\+=/.test(word.raw) || word.pieces.some(p => 'name' in p && read.unsure.has(p.name))
  if (value === undefined) read.names.delete(name)
  else read.names.set(name, value)

  return [{ name, isUnknown }]
}

// Every $( ) in the words must itself hold only harmless things, and no test.
function substitutions(words: Segment['words'], read: Read): void {
  for (const word of words) {
    for (const piece of word.pieces) {
      // $(( )) only counts, unless it has a "=", "++" or "--".
      if (!('sub' in piece)) continue
      // "$((D=0))" sets D in the shell itself.
      if (/^\(.*\)$/s.test(piece.text) && /(?<![=!<>])=(?!=)|<<=|>>=|\+\+|--/.test(piece.text)) no('a setting inside $(( ))')
      if (!/^\s*\((\s|\d|\$\{?\w+\}?|[-+*/%()<>=!&|])*\)\s*$/.test(piece.text)) list(piece.sub, inner(read), true)
    }
  }
}

// `isFailing`: an exit that ends the command as failed.
type Kind = { cd?: string; canLook?: boolean; check?: string; isHelper?: boolean; sets?: Set_[]; isExit?: boolean; isFailing?: boolean; isRedirected?: boolean }

// The words behind "cd" that name the folder. In Bash a first "--" names none.
const cdArgs = (words: Segment['words'], read: Read): Segment['words'] => words.slice(1).filter((w, i) => !(!read.isPs && i === 0 && w.raw === '--'))

// May the cd's folder be looked for beforehand, and does its being there mean
// the cd works? Only "cd folder" (or "cd -- folder"), with a name the shell takes
// as the cube reads it (isCertainPath has passed it already).
function isPlain(words: Segment['words'], segment: Segment, read: Read): boolean {
  const args = cdArgs(words, read)
  const word = args[0]

  if (args.length !== 1 || word === undefined || segment.isToFile === true) return false
  // Without quotes a value is split at spaces, and the app's own names are a guess.
  if (!word.pieces.every(p => 'lit' in p || (p.quoted && (!('name' in p) || read.names.has(p.name))))) return false
  // A pattern.
  return !/[[\]{}]/.test(filled(word.pieces, read) ?? '')
}

function classify(segment: Segment, read: Read, isNested: boolean): Kind {
  if (segment.runs === true) read.world.isChanged = true
  if (segment.group !== undefined) {
    list(segment.group, inner(read), true) // S7

    return { isHelper: true }
  }
  let words = segment.words
  substitutions(words, read)
  let lead = 0
  while (lead < words.length && nameOf(words[lead]!) !== undefined) lead++
  if (lead === words.length) {
    return { sets: words.flatMap(word => setting(word, false, read)) }
  }
  const settings = words.slice(0, lead)
  words = words.slice(lead)
  const word = (i: number): string | undefined => (words[i] === undefined ? undefined : filled(words[i]!.pieces, read))
  let timed = false
  if (word(0) === 'timeout' && !read.isPs) {
    let n = 1
    while ((word(n) ?? '').startsWith('-')) n++
    words = words.slice(n + 1)
    timed = true
  } else if (word(0) === 'time' && !read.isPs) {
    words = words.slice(1)
    timed = true
  }
  if (words.length === 0) no('nothing to run')
  const program = word(0)
  const short = (program ?? '').split(/[\\/]/).at(-1)!.replace(/\.(exe|cmd)$/i, '')
  const name = read.isPs ? short.toLowerCase() : short

  if (program === 'cd' || (!read.isPs && program === 'pushd')) {
    if (timed || settings.length > 0) no('words in front of cd')
    const args = cdArgs(words, read)
    const to = args.length === 1 ? filled(args[0]!.pieces, read) : undefined
    // Without quotes "[...]" is a pattern too: "othe[r]" is the folder "other".
    const isPattern = !read.isPs && (/(^|[^\\])[*?]/.test(to ?? '') || ((to ?? '').includes('[') && !/^("[^"]*"|'[^']*')$/.test(args[0]!.raw)))
    if (to === undefined || isPattern || !isCertainPath(args[0]!.raw, to, read.from, read.isPs)) no('a folder that can’t be told')

    read.moved = true

    return { cd: to!, canLook: isPlain(words, segment, read) }
  }
  if (!read.isPs && program === 'export') {
    if (timed || settings.length > 0 || words.length < 2) no('an export')
    const sets = words.slice(1).flatMap(one => setting(one, true, read))

    return { sets: segment.isRedirected === true ? sets.map(one => ({ ...one, isUnknown: true })) : sets }
  }
  if (!read.isPs && program === 'set') {
    if (!words.slice(1).every(one => SWITCH.test(word(words.indexOf(one)) ?? ''))) no('set')

    return { isHelper: true }
  }
  if (!read.isPs && program === 'exit') return { isExit: true, isFailing: words.length === 1 || /^[1-9]\d?$/.test(word(1) ?? ''), isRedirected: segment.isRedirected === true }

  // S4: a test or check, started by a program that is known to start it.
  const text = textOfCheck([...settings, ...words], read)
  const isHelper = program !== undefined && ((read.isPs ? PS_HELPERS : HELPERS).has(name) || APP.test(program))
  // A helper that only mentions a test ("grep 'plugin test'") runs none.
  if (read.rules.isCheck(text) && !(isHelper && name !== 'npx' && !RUNNERS.test(name) && !APP.test(program!))) {
    let at = 0
    if (name === 'npx') {
      at = 1
      while (/^--(yes|no-install)$/.test(word(at) ?? '')) at++
    }
    const runner = (word(at) ?? '').split(/[\\/]/).at(-1)!.replace(/\.(exe|cmd)$/i, '')
    const isPlugin = word(at + 1) === 'plugin' && /^(test|validate)$/.test(word(at + 2) ?? '') &&
      (runner === 'claude' || (words[at]!.pieces.length > 0 && words[at]!.pieces.every(p => ('name' in p && !read.unsure.has(p.name)) || ('lit' in p && p.lit === ''))))
    if (!isPlugin && !RUNNERS.test(runner)) no(`a check started by ${runner || 'a variable'}`)
    // A test is a program of its own: it can change anything.
    read.world.isChanged = true
    for (const one of words.slice(at + 1)) {
      // Without quotes a variable can be several words, among them options.
      if (filled(one.pieces, read) === undefined && one.pieces.some(p => !('lit' in p) && !p.quoted)) no('words that can’t be told')
    }

    return { check: text }
  }
  if (program === undefined) no('a program that can’t be told')
  // "printf -v" and "wait -p" set a name right here.
  if (/^(printf|wait)$/.test(name) && words.some((_, i) => /^-[a-z]*[vp]/.test(word(i) ?? ''))) no(`a name set by ${name}`)
  const git = name === 'git' ? word(word(1) === '-C' ? 3 : 1) ?? '' : ''
  if (!(KEEPS.has(name) || GIT_READS.test(git))) read.world.isChanged = true
  if (isHelper) return { isHelper: true }

  return no(`program ${name}`)
}

// The commands of one list, in order. Inside ( ) and $( ) nothing moves the
// shell outside, and no test may stand there.
function list(tokens: readonly Token[], read: Read, isNested: boolean): Part[] {
  const all = segments(tokens)
  const parts: Part[] = []
  let before = ''
  // Of the chain of commands that is under way: "a && b || c".
  let isAfterOr = false
  let ors = 0
  let hasCheck = false
  // A cd to another folder in it, and whether the shell may go on although that
  // cd failed or never ran.
  let hasMoved = false
  let isUnproven = false
  // The names it set, and those it set only if something worked.
  const set = new Set<string>()
  const setIf = new Set<string>()
  // The folders its cds move to, whether each of those cds can be vouched for by
  // the folder being there, and whether nothing but cds stands so far.
  let pending: string[] = []
  let isVouchable = true
  let isOnlyCds = true
  // The folder the shell is in, and where it was when the chain began.
  let here = read.from
  let began = here
  // Of the chains that are over: why nobody can be sure which folder they left.
  let isLost = ''
  // The command has left the folder it began in.
  let isAway = false

  for (const [at, { segment, after }] of all.entries()) {
    const kind = classify(segment, read, isNested)

    for (const one of kind.sets ?? []) {
      // After "||" or in a pipe nobody can tell whether the shell has it.
      if (one.isUnknown || before === '||' || before === '|' || after === '|') read.unsure.add(one.name)
      else {
        read.unsure.delete(one.name)
        if (before === '&&') setIf.add(one.name)
      }
      set.add(one.name)
    }
    if (kind.check !== undefined) {
      if (isNested) no('a test inside ( ) or $( )')
      if (before === '|') no('a test fed by a pipe')
      if (isAfterOr) no('a test after ||')
      if (isLost !== '') no(isLost)
      hasCheck = true
      parts.push({ check: kind.check, after })
    } else if (kind.cd !== undefined) {
      if (before === '|' || after === '|') no('a cd in a pipe')
      if (isAfterOr) no('a cd after ||')
      here = read.rules.resolve(here, kind.cd)
      // Back to where the command began: it can't matter whether that worked.
      // After "&&" it stays unproven all the same, as it always was.
      if (isAway || !read.rules.isStart(kind.cd, read.from)) {
        isAway = true
        hasMoved = true
        isUnproven = true
        // A cd runs for certain when only cds stand before it in its chain.
        if (isOnlyCds && kind.canLook === true && !read.world.isChanged && here !== '') pending.push(here)
        else isVouchable = false
      } else if (before === '&&') isUnproven = true
      // A cd that can fail holds up the ones behind it.
      if (kind.canLook !== true) isOnlyCds = false
      parts.push({ cd: kind.cd, after })
    } else {
      if (before === '|' && !kind.isHelper) no('a pipe into something else')
      // "cd x || exit 1": what follows runs only if the first part worked. An
      // exit in a pipe or on the side ends only its own copy of the shell, and
      // one whose redirect fails never runs.
      if (kind.isExit && kind.isFailing && !kind.isRedirected && before === '||' && ors === 1 && after !== '|' && after !== '&') isUnproven = false
      if (kind.isExit && !(before === '||' && kind.isFailing) && all.slice(at + 1).some(one => one.segment.words.length > 0 && read.rules.isCheck(textOfCheck(one.segment.words, read)))) no('exit before a test')
      parts.push({ after })
    }
    if (kind.cd === undefined) isOnlyCds = false
    if (after === '||') {
      isAfterOr = true
      ors++
    }
    if (after === '&' && hasCheck) no('a test sent to the background')
    if (after === ';' || after === '\n' || after === '&') {
      // Before "&" the whole chain runs on the side: nothing it did stays.
      const isAside = after === '&'
      if (isAside) {
        if (hasMoved) isLost = isLost || 'a cd sent to the background'
        here = began
      } else if (isUnproven && isLost === '') {
        // Folders that were there before the command: their cds worked. A chain
        // with "||" stays as it was.
        if (!isVouchable || ors > 0 || pending.length === 0) isLost = 'a cd that nothing shows to have worked'
        else if (!pending.every(to => read.rules.isThere?.(to) === true)) isLost = 'a cd into a folder that was not seen'
      }
      for (const name of isAside ? set : setIf) read.unsure.add(name)
      set.clear()
      setIf.clear()
      isAfterOr = false
      ors = 0
      hasCheck = false
      hasMoved = false
      isUnproven = false
      pending = []
      isVouchable = true
      isOnlyCds = true
      began = here
    }
    before = after
  }

  return parts
}

export function readCommand(command: string, shell: Shell, from: string, rules: Rules): Reading {
  const isPs = shell === 'PowerShell'

  try {
    const { tokens } = lex(command.replace(/\r\n/g, '\n'), 0, isPs, false)

    // The text after "<<word", unquoted, runs what stands in its $( ).
    const isChanged = /<<-?[ \t]*[A-Za-z_]/.test(command) && /\$\(|`/.test(command)

    return { why: '', parts: list(tokens, { names: new Map(), unsure: new Set(), rules, isPs, from, moved: false, world: { isChanged } }, false) }
  } catch (error) {
    if (error instanceof Unread) return { why: error.message || 'unread', parts: [] }

    return { why: 'unread', parts: [] }
  }
}
