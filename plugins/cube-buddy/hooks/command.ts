// WHICH PICTURE FOR A COMMAND. Only a command that is certain gets its own:
//   test  runs tests or checks     film  makes or reads a video or a picture
//   save  keeps the work in Git    command  everything else, also every doubt
// It looks at the programs a command starts, never at words inside a quoted text.
// The command is not kept: only the name of the picture leaves this file.
export type CommandScene = 'command' | 'test' | 'film' | 'save'

// The commands of a line, each as its words, with the quotes taken off.
function partsOf(text: string, isPs: boolean): string[][] {
  const parts: string[][] = []
  let words: string[] = []
  let word = ''
  let isWord = false
  // The word after ">" or "<" is a file's name.
  let isFile = false
  // Texts for a program that begin after this line: they are not commands.
  let docs: { end: string; isTabbed: boolean }[] = []
  const escape = isPs ? '`' : '\\'
  const endWord = (): void => {
    if (!isWord) return
    if (!isFile) words.push(word)
    isFile = false
    isWord = false
    word = ''
  }
  const endPart = (): void => {
    endWord()
    if (words.length > 0) parts.push(words)
    words = []
    isFile = false
  }
  const add = (more: string): void => {
    word += more
    isWord = true
  }
  let i = 0

  while (i < text.length) {
    const c = text[i]!
    const next = text[i + 1] ?? ''

    if (isPs && c === '@' && (next === "'" || next === '"') && /^\r?\n/.test(text.slice(i + 2, i + 4))) {
      // A PowerShell text over several lines.
      const end = text.indexOf(`\n${next}@`, i + 2)
      add('')
      i = end < 0 ? text.length : end + 3
    } else if (c === '\n') {
      endPart()
      i++
      for (const doc of docs) {
        while (i < text.length) {
          const stop = text.indexOf('\n', i)
          const line = text.slice(i, stop < 0 ? text.length : stop).replace(/\r$/, '')
          i = stop < 0 ? text.length : stop + 1
          if ((doc.isTabbed ? line.replace(/^\t+/, '') : line) === doc.end) break
        }
      }
      docs = []
    } else if (c === ' ' || c === '\t' || c === '\r') {
      endWord()
      i++
    } else if (c === escape) {
      // Before a letter in Bash it is most likely a Windows path: keep it.
      if (next === '\n') i += 2
      else if (next === '\r') i += 3
      else {
        add(!isPs && /[\w.~]/.test(next) ? `\\${next}` : next)
        i += 2
      }
    } else if (c === "'") {
      const end = text.indexOf("'", i + 1)
      add(text.slice(i + 1, end < 0 ? text.length : end))
      i = end < 0 ? text.length : end + 1
    } else if (c === '"') {
      add('')
      for (i++; i < text.length && text[i] !== '"'; i++) {
        if (text[i] === escape && /["$`\\]/.test(text[i + 1] ?? '')) i++
        add(text[i]!)
      }
      i++
    } else if (c === '#' && !isWord) {
      const end = text.indexOf('\n', i)
      i = end < 0 ? text.length : end
    } else if (c === '<' && next === '<' && !isPs && text[i + 2] !== '<') {
      endWord()
      const doc = /^<<(-?)[ \t]*\\?(['"]?)([\w.-]+)\2/.exec(text.slice(i, i + 200))
      if (doc !== null) docs.push({ end: doc[3]!, isTabbed: doc[1] === '-' })
      i += doc?.[0].length ?? 2
    } else if (c === '>' || c === '<') {
      // "2>": the number belongs to the sign.
      if (/^\d+$/.test(word)) {
        word = ''
        isWord = false
      }
      endWord()
      i++
      while (text[i] === '>' || text[i] === '<') i++
      if (text[i] === '&') {
        i++
        while (/[\d-]/.test(text[i] ?? '')) i++
      } else {
        isFile = true
      }
    } else if (c === '$' && next === '{') {
      const end = text.indexOf('}', i)
      add(text.slice(i, end < 0 ? text.length : end + 1))
      i = end < 0 ? text.length : end + 1
    } else if (c === '&' && isPs && !isWord && words.length === 0) {
      // PowerShell's sign in front of a program.
      i++
    } else if (c === ';' || c === '&' || c === '|' || c === '(' || c === ')' || c === '{' || c === '}') {
      endPart()
      i++
    } else {
      add(c)
      i++
    }
  }
  endPart()

  return parts
}

const LEAD = new Set(['do', 'then', 'else', 'elif', 'if', 'while', 'until', '!', 'time', 'nohup', 'env', 'command', 'exec', 'call', 'xargs', '&'])
const SET = /^(\w+)\+?=(.*)$/s
const nameOf = (path: string): string => path.split(/[\\/]/).pop()!.toLowerCase().replace(/\.(exe|cmd|bat)$/, '')

// A variable that was set earlier in the same command, or the app's own program.
// Only so much is filled into one word: "a=$a$a" again and again has no end.
const FILL = 1_000
function filled(word: string, names: Map<string, string>): string {
  let room = FILL

  return word.replace(/\$(?:env:)?\{?(\w+)\}?/g, (whole, name: string) => {
    const value = /^CLAUDE_(CODE_EXECPATH|EXE)$/.test(name) ? 'claude' : names.get(name) ?? whole

    if (value.length > room) return whole
    room -= value.length

    return value
  })
}

// The program a part starts, and what it is given. '' when there is none.
function programOf(words: string[], names: Map<string, string>): { program: string; args: string[] } {
  let rest = words
  for (;;) {
    const first = rest[0]
    if (first === undefined) return { program: '', args: [] }
    // PowerShell: "$x = value" or "$out = program".
    if (/^\$\w+$/.test(first) && rest[1] === '=') {
      if (rest.length === 3) names.set(first.slice(1), filled(rest[2]!, names))
      rest = rest.slice(2)
      if (rest.length === 1) return { program: '', args: [] }
      continue
    }
    const set = SET.exec(first)
    if (set !== null) {
      names.set(set[1]!, filled(set[2]!, names))
      rest = rest.slice(1)
    } else if (LEAD.has(first)) {
      rest = rest.slice(1)
    } else if (first === 'timeout') {
      let at = 1
      while (rest[at]?.startsWith('-')) at++
      rest = rest.slice(at + 1)
    } else {
      return { program: nameOf(filled(first, names)), args: rest.slice(1) }
    }
  }
}

// A script whose own name says it tests or checks: check.mjs, check-links.mjs,
// x.test.ts, test_a.py. "mk-test" makes a test and runs none, so it doesn't count.
const SCRIPT = /\.([cm]?[jt]sx?|py)$/i
const CHECKING = /^(tests?|checks?)\d*([._-]|$)|[._](test|spec|check)$|(_test|_spec|-checks?)$/i
const isCheck = (path: string): boolean => SCRIPT.test(path) && CHECKING.test(nameOf(path).replace(SCRIPT, ''))
const RUNNERS = /^(vitest|jest|pytest|mocha|eslint|mypy)$/
// Words that only ask a video or picture program about itself.
const ABOUT = /^--?(version|h|help|encoders|decoders|filters|formats|codecs|hwaccels|devices|protocols|pix_fmts|L|\?)$/

function kindOfPart(program: string, args: string[]): CommandScene {
  const has = (...words: string[]): boolean => args.some(one => words.includes(one))
  // The first words that are not options.
  const plain = args.filter(one => !one.startsWith('-'))
  const [first = '', second = ''] = plain

  // Asking a program what it is does none of the work below.
  if (has('--version', '--help') || (args.length === 1 && ABOUT.test(args[0]!))) return 'command'
  if (program === 'claude') return first === 'plugin' && /^(test|validate|eval)$/.test(second) ? 'test' : 'command'
  if (RUNNERS.test(program)) return 'test'
  if (program === 'tsc') return has('--noEmit') ? 'test' : 'command'
  if (program === 'ruff') return first === 'check' ? 'test' : 'command'
  if (/^(npm|pnpm|yarn|bun)$/.test(program)) {
    return /^(test|t|tsc|lint|typecheck)$/.test(first) || (first === 'run' && /^(test|check|lint|typecheck)(:|$)/.test(second)) ? 'test' : 'command'
  }
  if (program === 'npx') {
    const at = args.findIndex(one => !one.startsWith('-'))

    return at < 0 ? 'command' : kindOfPart(nameOf(args[at]!), args.slice(at + 1))
  }
  if (program === 'cargo') return /^(test|clippy|check)$/.test(first) ? 'test' : 'command'
  if (program === 'go') return /^(test|vet)$/.test(first) ? 'test' : 'command'
  if (program === 'dotnet' || program === 'mvn' || program === 'gradle' || program === 'make') return /^(test|check)$/.test(first) ? 'test' : 'command'
  if (program === 'node') {
    const at = args.findIndex(one => !one.startsWith('-'))
    const own = at < 0 ? args : args.slice(0, at)

    // A text given with -e or -p is a small program of its own: unknown.
    if (own.some(one => /^(-e|-p|--eval|--print)$/.test(one))) return 'command'

    return own.some(one => /^--(test|check)$/.test(one)) || isCheck(args[at] ?? '') ? 'test' : 'command'
  }
  if (/^(python3?|py)$/.test(program)) {
    const at = args.indexOf('-m')
    if (at >= 0) return /^(pytest|unittest|py_compile|mypy)$/.test(args[at + 1] ?? '') ? 'test' : 'command'
    if (has('-c')) return 'command'

    return isCheck(plain[0] ?? '') ? 'test' : 'command'
  }
  if (program === 'ffmpeg' || program === 'ffprobe') return args.length > 0 && !args.every(one => ABOUT.test(one) || one === '-hide_banner') ? 'film' : 'command'
  if (program === 'blender') return has('-b', '--background', '-P', '--python', '--python-expr', '-a', '-f', '--render-anim', '--render-frame') ? 'film' : 'command'
  if (program === 'magick') return args.length > 0 && !has('-version', '-help') ? 'film' : 'command'
  if (/^(msedge|chrome|chromium|chromium-browser|google-chrome)$/.test(program)) return args.some(one => /^--(screenshot|print-to-pdf)(=|$)/.test(one)) ? 'film' : 'command'
  if (program === 'playwright') return first === 'test' ? 'test' : first === 'screenshot' || first === 'pdf' ? 'film' : 'command'
  if (program === 'git') {
    let at = 0
    while (at < args.length && args[at]!.startsWith('-')) at += /^-[Cc]$/.test(args[at]!) ? 2 : 1

    return /^(commit|push)$/.test(args[at] ?? '') && !has('--dry-run', '-h') ? 'save' : 'command'
  }

  return 'command'
}

// One command can do several of these: the slower work wins, then the other.
const FIRST: readonly CommandScene[] = ['test', 'film', 'save']
const MOST = 100_000

export function commandScene(command: string, isPs: boolean): CommandScene {
  const names = new Map<string, string>()
  const found = new Set<CommandScene>()

  for (const words of partsOf(command.slice(0, MOST), isPs)) {
    const { program, args } = programOf(words, names)

    if (program !== '') found.add(kindOfPart(program, args))
  }

  return FIRST.find(one => found.has(one)) ?? 'command'
}
