// THE CARD'S RULES, apart from the app: what each step of a job was, and what
// the card "Is it really done?" says about them. Nothing here reads a file, asks
// an AI or sends anything. Taken over from rules that were tried on
// real work; the folder part is new.
import type { Card, CardLine, Check, Outcome, Step } from '../../types'
import { isCertainPath, readCommand, type Part, type Shell } from './shell'

export const MOST_LINES = 4 // lines shown in one list, then "and N more"
export const MOST_NAMES = 3 // names in one line, then "and N more"
// How much of one step is kept.
const COMMAND_KEPT = 300
const NAME_KEPT = 100
export const PATH_KEPT = 260
const MOST_CHECKS = 8
export const MOST_CHANGED = 500
export const MOST_JOB_FILES = 1000 // files named by commands in one job

// ------------------------------------------------------------------ paths -----

const slashes = (path: string): string => path.replace(/\\/g, '/')
export const isAbsolute = (path: string): boolean => /^([\\/]|[A-Za-z]:)/.test(path)

// One spelling for one place: "C:\Users\YourName\b", "/c/Users/YourName/b" and "C:/Users/YourName/./b/" are the same.
// A network address keeps both its first slashes: it is not the same as with one.
export function norm(path: string): string {
  const all = slashes(path).replace(/^\/([A-Za-z])(\/|$)/, '$1:/')
  const lead = /^[A-Za-z]:/.test(all) ? all.slice(0, 2) : /^\/\/(?!\/)/.test(all) ? '/' : all.startsWith('/') ? '' : '.'
  const out: string[] = []

  for (const part of all.slice(lead === '.' ? 0 : lead.length).split('/')) {
    if (part === '' || part === '.') {
      continue
    }
    if (part === '..' && out.length > 0 && out.at(-1) !== '..') {
      out.pop()
    } else {
      out.push(part)
    }
  }
  const whole = lead === '.' ? out.join('/') : `${lead}/${out.join('/')}`

  // Windows doesn't tell big from small letters.
  return /^[A-Za-z]:/.test(whole) ? whole.toLowerCase() : whole
}

// Where "cd to" leads from a folder. '' means: it can't be told.
export function resolveFolder(base: string, to: string): string {
  if (/^"?(\$\(pwd\)|\$PWD|\$\{PWD\})"?$/.test(to)) {
    return base
  }
  if (to === '' || to === '-' || to.startsWith('~') || /[$`*?%()]/.test(to)) {
    return ''
  }
  if (isAbsolute(to)) {
    return norm(to)
  }

  // A start folder of just "/" must not make "//a", which is another thing.
  return base === '' ? '' : norm(`${base.replace(/\/+$/, '')}/${to}`)
}

export function isInside(file: string, folder: string): boolean {
  if (folder === '') {
    return false
  }
  const whole = norm(file)

  return whole === folder || whole.startsWith(folder.endsWith('/') ? folder : `${folder}/`)
}

// A file's whole path, when the step named it from the job's folder.
const whole = (file: string, base: string): string => (isAbsolute(file) || base === '' ? file : `${base.replace(/\/+$/, '')}/${file}`)

const nameOfPath = (path: string): string => slashes(path).split('/').filter(Boolean).at(-1) ?? path

// ---------------------------------------------------------------- commands ----

const COMMAND = /^(Bash|PowerShell)$/
const CHANGES_FILE = /^(Edit|Write|MultiEdit|NotebookEdit)$/
export const isCommandTool = (tool: string): boolean => COMMAND.test(tool)
export const isFileTool = (tool: string): boolean => CHANGES_FILE.test(tool)

// What kind of thing a changed file is. A test run only speaks for code.
export function kindOfFile(file: string, base = ''): 'private' | 'code' | 'seen' | 'doc' {
  const f = slashes(file).toLowerCase()

  if (/\/agent-memory\/|\/\.claude\/projects\//.test(f)) {
    return 'private' // Claude's own notes
  }
  // Scratch files. When the work itself is in such a folder, they can't be told
  // from the work, so they count.
  if (/\/(temp|tmp)\//.test(f) && !/\/(temp|tmp)(\/|$)/i.test(slashes(base))) {
    return 'private'
  }
  if (/\.(m?[jt]sx?|cjs|py|rb|go|rs|java|kt|cs|c|cpp|h|php|swift|sh|ps1|sql)$/.test(f)) {
    return 'code'
  }
  if (/\.(html?|css|svg|png|jpe?g|gif|webp|mp4|wav|mp3)$/.test(f)) {
    return 'seen' // a person has to look or listen
  }

  return 'doc'
}

// The text between <<EOF and EOF is a file's content, not commands.
const withoutHeredocs = (command: string): string => command.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|$)/g, '$3')

type Options = { bare: Set<string>; valued: Set<string>; narrow: Set<string>; switches: Set<string>; more: Set<string>; other: Set<string> }

// The options each tool is known to have. `bare` and `valued` are harmless: how
// it prints, how many at once, how long it may take. `narrow` and `switches`
// leave something out. `more` checks more, or more strictly. `other` takes other
// settings or another root, which can leave tests out. Any other option is
// unknown, and counts as "part only".
const words = (text: string): Set<string> => new Set(text.split(' ').filter(Boolean))
const PRINTS = '--verbose --silent --quiet --color --no-color --colors --no-colors'
const tool = ({ bare = '', valued = '', narrow = '', switches = '', more = '', other = '' }): Options =>
  ({ bare: words(`${PRINTS} ${bare}`), valued: words(valued), narrow: words(narrow), switches: words(switches), more: words(more), other: words(other) })
const OPTIONS: Record<string, Options> = {
  plugin: tool({ bare: '--debug --json', more: '--strict --profile' }),
  tsc: tool({ bare: '--noEmit --pretty --skipLibCheck --incremental --listFiles --listEmittedFiles --diagnostics --extendedDiagnostics --noErrorTruncation --preserveWatchOutput --explainFiles --traceResolution', valued: '--tsBuildInfoFile', more: '--strict' }),
  vitest: tool({ bare: '--run --coverage --no-coverage --no-watch --clearScreen --isolate --no-isolate --threads --no-threads --fileParallelism --no-file-parallelism --logHeapUsage --bail --sequence.shuffle', valued: '--reporter --pool --maxWorkers --minWorkers --outputFile --retry --testTimeout --hookTimeout --slowTestThreshold --maxConcurrency', narrow: '-t --testNamePattern --exclude --project --shard', switches: '--changed', other: '--config -c' }),
  jest: tool({ bare: '--ci --coverage --no-coverage --runInBand -i --bail -b --detectOpenHandles --forceExit --json --no-cache --cache --logHeapUsage --useStderr --noStackTrace --notify --expand --errorOnDeprecated --showSeed --watchman --no-watchman --randomize --workerThreads --injectGlobals --no-watch --no-watchAll', valued: '--maxWorkers -w --reporters --outputFile --testTimeout --maxConcurrency --openHandlesTimeout --coverageDirectory --seed', narrow: '-t --testNamePattern --testPathPattern --testPathPatterns --testPathIgnorePatterns --selectProjects --shard --changedSince', switches: '-o --onlyChanged --onlyFailures', other: '--config -c' }),
  pytest: tool({ bare: '-v -vv -vvv -q -s -l -x --exitfirst --no-header --no-summary --disable-warnings --strict-markers --strict-config --full-trace --setup-show --cache-clear --showlocals --no-showlocals --runxfail --trace-config --force-short-summary', valued: '--tb -n --numprocesses --durations --durations-min --junitxml -W --capture --log-level --timeout --maxfail --cov-report --show-capture --code-highlight --log-cli-level --log-format --log-date-format --log-file --basetemp --junit-prefix --xfail-tb --verbosity --import-mode', narrow: '-k -m --ignore --deselect', switches: '--lf --last-failed --sw --stepwise', other: '-c --rootdir -p' }),
  unittest: tool({ bare: '-v -q -f -b --failfast --buffer --locals -c --catch', valued: '--durations', narrow: '-k -p -s' }),
  mocha: tool({ bare: '--parallel -p --exit --full-trace --bail -b -c --diff --inline-diffs --check-leaks --allow-uncaught --async-only', valued: '--reporter -R --timeout -t --jobs -j --slow -s --require -r --ui -u --retries --reporter-option', narrow: '-g --grep -f --fgrep --exclude --spec', switches: '-i --invert', more: '--recursive', other: '--config' }),
  eslint: tool({ bare: '--cache --fix --stats --no-warn-ignored --exit-on-fatal-error', valued: '--format -f --max-warnings --cache-location --cache-strategy --concurrency --output-file', narrow: '--ignore-pattern --rule', more: '--report-unused-disable-directives --no-inline-config --report-unused-inline-configs', other: '--config -c' }),
  playwright: tool({ bare: '--headed -x --fully-parallel', valued: '--reporter --workers -j --retries --timeout --global-timeout --repeat-each --trace --output --max-failures', narrow: '-g --grep --grep-invert --project --shard', switches: '--only-changed --last-failed', more: '--forbid-only', other: '--config -c' }),
  npm: tool({ bare: '-s --ci --coverage --no-coverage --no-watch --run --if-silent --runInBand --bail --detectOpenHandles --forceExit --no-cache', valued: '--reporter --reporters --loglevel --timeout --maxWorkers --testTimeout', narrow: '-t -w --workspace --filter' }),
  cargo: tool({ bare: '--release -v -vv -q --locked --offline --frozen --no-fail-fast --nocapture --show-output --keep-going --timings', valued: '-j --jobs --color --message-format --test-threads --target-dir --profile', narrow: '-p --package --exclude --bin --test --skip', switches: '--lib --doc --ignored', more: '--workspace --all --all-features --all-targets --features', other: '--config' }),
  go: tool({ bare: '-v -json -failfast -x -cover -benchmem -fullpath -trimpath -work', valued: '-count -parallel -timeout -coverprofile -covermode -coverpkg -cpu -trace -vet -mod -p -outputdir -blockprofile -cpuprofile -memprofile -mutexprofile -shuffle', narrow: '-run -skip', switches: '-short', more: '-race' }),
  node: tool({ bare: '--no-warnings --enable-source-maps --experimental-test-coverage --test-force-exit --trace-warnings --no-deprecation --trace-deprecation --experimental-vm-modules', valued: '--test-reporter --test-reporter-destination --test-concurrency --test-timeout --import --require -r --loader --stack-trace-limit --max-old-space-size --test-global-setup --unhandled-rejections --test-isolation --test-coverage-exclude', narrow: '--test-name-pattern --test-skip-pattern --test-shard', switches: '--test-only', more: '--test-coverage-lines' }),
  syntax: tool({}),
  script: { bare: words(''), valued: words(''), narrow: words(''), switches: words(''), more: words(''), other: words('') },
}
const HARMLESS_SETTINGS = /^(CI|NODE_ENV|FORCE_COLOR|NO_COLOR|TERM|TZ|LANG|LC_ALL|COLUMNS|MSYS_NO_PATHCONV|MSYS2_ARG_CONV_EXCL|CLAUDE_EXE|CLAUDE_CONFIG_DIR|HOME|USERPROFILE|PYTHONIOENCODING|PYTHONUTF8|NODE_NO_WARNINGS|DEBUG)$/
// NODE_OPTIONS is read: some of what it can hold leaves tests out.
const HARMLESS_NODE = /^(\s*(--max-old-space-size=\d+|--max-semi-space-size=\d+|--stack-trace-limit=\d+|--experimental-vm-modules|--enable-source-maps|--no-warnings|--trace-warnings|--no-deprecation|--trace-deprecation))*\s*$/
const isHarmlessSetting = (name: string, value: string): boolean =>
  HARMLESS_SETTINGS.test(name) || (name === 'NODE_OPTIONS' && HARMLESS_NODE.test(value.replace(/^["']|["']$/g, '')))
const RUNS_NOTHING = /(^|\s)(--version|-V|--help|-h|--listTests|--collect-only|--co|--list|--listFilesOnly|--no-run|--showConfig|--init)(?=\s|=|$)/
// These pick other tests each time, so such a run closes nothing.
const SHIFTS = /^(--changed|--changedSince|--onlyChanged|-o|--onlyFailures|--lf|--last-failed|--only-changed|--sw|--stepwise)$/

const unquoted = (word: string): string => word.replace(/^["']|["']$/g, '')

// "npm --prefix sub test", "go -C sub test", "cargo test --manifest-path
// sub/Cargo.toml": the folder such an option names, and the command without it.
function folderOption(part: string): { part: string; folder: string; raw: string } {
  const flags = /^(npm|pnpm|yarn|bun)\b/.test(part) ? '--prefix|--cwd|--dir|-C' : /^cargo\b/.test(part) ? '--manifest-path|-C' : /^go\b/.test(part) ? '-C' : ''
  const found = flags === '' ? null : part.match(new RegExp(`\\s(${flags})(?:=|\\s+)("[^"]*"|'[^']*'|[^\\s"']+)`))

  if (found === null) {
    return { part, folder: '', raw: '' }
  }
  const value = unquoted(found[2] ?? '')
  const folder = found[1] === '--manifest-path' ? slashes(value).replace(/\/?[^/]*$/, '') || '.' : value

  return { part: part.replace(found[0], ''), folder, raw: found[2] ?? '' }
}

// `folder`: named by an option, as `raw` wrote it.
type Match = { name: string; rest: string; env: string[]; family: string; folder: string; raw: string }

// The check's name, and the words that follow it: what it ran on.
function matchCheck(part: string): Match | null {
  const lead = part.trim().replace(/^[({\s]+/, '').match(/^(\w+=("[^"]*"|'[^']*'|\S+)\s+)*/)?.[0] ?? ''
  const env = [...lead.matchAll(/(\w+)=("[^"]*"|'[^']*'|\S+)\s+/g)].filter(m => !isHarmlessSetting(m[1] ?? '', m[2] ?? '')).map(m => `${m[1]}=${m[2]}`)
  const bare = part.trim().replace(/^[({\s]+/, '').replace(/^(\w+=("[^"]*"|'[^']*'|\S+)\s+)+/, '').replace(/^timeout\s+\S+\s+/, '').replace(/^npx\s+(--(yes|no-install)\s+)*/, '')

  if (/^(cd|grep|rg|ls|cat|echo|sed|find|git|head|tail|wc|cp|mv|rm|mkdir|printf)\b/.test(bare)) {
    return null
  }
  const { part: p, folder, raw } = folderOption(bare)
  let m: RegExpMatchArray | null
  // A run that only prints the version, the help or a list runs nothing.
  const found = (name: string, match: RegExpMatchArray, family = name): Match | null => {
    const rest = p.slice((match.index ?? 0) + match[0].length)

    return RUNS_NOTHING.test(rest) ? null : { name, rest, env, family, folder, raw }
  }

  if ((m = p.match(/plugin\s+(test|validate)\b/))) return found(`plugin ${m[1]}`, m, 'plugin')
  if ((m = p.match(/^node\s+"?[^"]*tsc(\.js)?"?(?=\s|$)|^tsc(\.cmd)?\b|\/bin\/tsc"?(?=\s|$)/))) return found('type check', m, 'tsc')
  if ((m = p.match(/^(vitest|jest|pytest|mocha|eslint|playwright\s+test)\b/))) return found(m[1] ?? '', m, (m[1] ?? '').replace(/\s+test$/, ''))
  if ((m = p.match(/^(npm|pnpm|yarn|bun)\s+(run\s+)?(test|check|lint|build|typecheck)([:-][\w:-]*)?(?![\w])/))) return found(`${m[1]} ${m[3]}${m[4] ?? ''}`, m, 'npm')
  if ((m = p.match(/^(cargo|go)\s+(test|build|check|vet|clippy)\b/))) return found(`${m[1]} ${m[2]}`, m, m[1] ?? '')
  if ((m = p.match(/^node\s+(--check|-c)(?=\s)/))) return found('syntax check', m, 'syntax')
  if ((m = p.match(/^python3?\s+-m\s+(pytest|unittest)\b/))) return found('tests', m, m[1] ?? '')
  if ((m = p.match(/^node\s+(?:--test-[\w-]+(?:=\S+)?\s+)*--test(?![\w-])/))) {
    // Options can stand in front of --test too.
    const before = m[0].replace(/^node\s+/, '').replace(/--test$/, '')

    return { name: 'tests', rest: before + p.slice(m[0].length), env, family: 'node', folder, raw }
  }
  if ((m = p.match(/^(?:node|python3?)\s+"?([^\s"]*(?:test|check)[\w.-]*\.(?:m?js|ts|py))\b/i))) return found(`script ${nameOfPath(m[1] ?? '')}`, m, 'script')

  return null
}

// `isPart`: the command itself names what it leaves to the rest, a file, a folder
// or a filter. Narrow without it: nobody can tell whether that was everything.
type Scope = { on: string[]; only: string[]; need: string[]; isNarrow: boolean; isPart: boolean; isShifting: boolean }

// What a check ran on. `on`: the files and folders its command names. `only`:
// what it leaves out by. `need`: what a later run must have too, to close it.
function scopeOf(family: string, rest: string, env: readonly string[]): Scope {
  const list = (rest.replace(/\$\(cygpath\s+-\w+\s+"?([^")]*)"?\)/g, '$1').replace(/\$\(pwd[^)]*\)/g, '.').replace(/\s#.*$/gm, ' ').replace(/\d?>>?\s*[^\s;|&]+|<\s*[^\s;|&]+/g, ' ').match(/"[^"]*"|'[^']*'|[^\s"']+/g) ?? [])
    .map(w => unquoted(w).replace(/[)}]+$/, ''))
    .filter(w => w !== '' && w !== 'done' && !(w === 'run' && family === 'vitest') && !(w === 'discover' && family === 'unittest'))
  const known = OPTIONS[family] ?? OPTIONS['script']!
  const hasSubject = family === 'plugin' || family === 'tsc' // the folder is what is checked
  const on: string[] = []
  const only = [...env]
  const need = [...env]
  let isNarrow = env.length > 0
  let isPart = false
  let isShifting = false
  let isWhole = false

  for (let i = 0; i < list.length; i++) {
    const word = list[i] ?? ''

    // Stays in the list so that no option takes the word behind it as its value.
    if (word === '--') continue
    if (!word.startsWith('-')) {
      if (family === 'go' ? /^(\.\/\.\.\.|all)$/.test(word) : /^\.\/?$/.test(word)) {
        isWhole = true
        continue
      }
      on.push(word)
      if (!hasSubject || /\.\w+$/.test(word) || word.includes('*')) {
        isNarrow = true
        // A word that still holds a "$" names nothing the cube knows.
        if (!word.includes('$')) isPart = true
      }
      continue
    }
    const stuck = word.match(/^(-[a-zA-Z])(\d+)$/) // -j4
    const [flag = '', joined] = stuck ? stuck.slice(1) : word.split(/=(.*)/s)
    const value = (): string => joined ?? (list[i + 1] !== undefined && !list[i + 1]!.startsWith('-') ? list[++i] ?? '' : '')

    if (family === 'tsc' && /^(-p|--project)$/.test(flag)) {
      on.push(value())
    } else if (known.more.has(flag)) {
      need.push(`${flag}=${flag === '--profile' || flag === '--features' ? value() : joined ?? ''}`)
    } else if (known.narrow.has(flag)) {
      only.push(`${flag}=${value()}`)
      isNarrow = true
      isPart = true
    } else if (known.switches.has(flag)) {
      only.push(flag)
      isNarrow = true
      isPart = true
    } else if (known.other.has(flag)) {
      const word_ = `${flag}=${value()}`
      only.push(word_)
      need.push(word_)
      isNarrow = true
    } else if (known.valued.has(flag)) {
      value()
    } else if (known.bare.has(flag) || (family === 'pytest' && /^(-r[a-zA-Z]+|--cov.*)$/.test(flag))) {
      if (joined === undefined && /^(true|false|\d+)$/.test(list[i + 1] ?? '')) {
        i++
      }
    } else if (flag === '--watch' || flag === '--watchAll') {
      if (value() !== 'false') {
        only.push(word)
        need.push(word)
        isNarrow = true
      }
    } else {
      // Nobody here knows it: a word after it may be its value, not a file.
      const given = joined === undefined ? value() : ''
      const word_ = given === '' ? word : `${flag}=${given}`
      only.push(word_)
      need.push(word_)
      isNarrow = true
    }
    if ((SHIFTS.test(flag) && known.switches.has(flag)) || flag === '--changedSince') {
      isShifting = true
    }
  }
  // Go without "./..." tests one folder only.
  if (family === 'go' && !isWhole && on.length === 0) {
    on.push('(this folder)')
    isNarrow = true
    isPart = true
  }

  return { on, only, need, isNarrow, isPart, isShifting }
}

const NAMES_FOLDER = /^(plugin|tsc)$/
const familyOf = (name: string): string => (name.startsWith('plugin ') ? 'plugin' : name === 'type check' ? 'tsc' : '')
// A cd that leads below, so the run covers less than where it started.
const IS_BELOW = /^([\\/$~]|[A-Za-z]:|\.\.?($|\/))/

// Does "cd to" lead to the folder the command starts in? '' is no folder.
const isStart = (to: string, from: string): boolean => from !== '' && resolveFolder(from, to) !== '' && norm(resolveFolder(from, to)) === norm(from)

// The checks inside one command. `from`: the folder the command starts in, ''
// when the app doesn't say. `isHidden`: a check's own failure would not show,
// because something else decides how the whole command ends.
// A run counts as the whole test only when the whole command was read (shell.ts):
// otherwise every check in it is "part only", in a folder nobody can tell.
export function checksIn(command: string, from = '', shell: Shell = 'Bash', isThere?: (folder: string) => boolean): Check[] {
  const reading = readCommand(command, shell, from, { isCheck: text => matchCheck(text) !== null, isHarmlessSetting, isStart, resolve: resolveFolder, ...(isThere === undefined ? {} : { isThere }) })
  const isRead = reading.why === ''
  const parts: Part[] = isRead ? reading.parts : roughly(command)
  const found: Check[] = []
  let dir = ''
  let folder = from

  for (const [i, part] of parts.entries()) {
    if (part.cd !== undefined) {
      const to = part.cd
      // "cd .." goes on from the folder before it.
      dir = dir !== '' && !isAbsolute(to) && !/^[$~]/.test(to) ? `${dir.replace(/\/$/, '')}/${to}` : to
      folder = resolveFolder(folder, to)
    }
    const match = part.check === undefined ? null : matchCheck(part.check)

    if (match === null) {
      continue
    }
    const { name, rest, env, family } = match
    let isHidden = false

    for (let k = i; k < parts.length; k++) {
      // "&&" keeps the failure. Anything else after it can hide it.
      const sign = parts[k]!.after
      if (sign !== '' && sign !== '&&' && !(sign === '\n' && parts.slice(k + 1).every(one => (one.check ?? '').trim() === '' && one.after === ''))) {
        isHidden = true
      }
    }
    const scope = scopeOf(family, rest, env)
    const own = match.folder
    // A folder named by an option must be a path the cube is sure of, like a cd's.
    const isSure = isRead && (own === '' || isCertainPath(match.raw, own, from, shell === 'PowerShell'))
    const at = !isSure ? '' : own === '' ? folder : resolveFolder(folder, own)
    const moves = !isSure ? '' : own === '' || own === '.' ? dir : own

    // "cd sub" first: a test of one folder of the project. For plugin and tsc
    // the folder is what is checked, so it doesn't count as part only.
    if (moves !== '' && !IS_BELOW.test(moves) && !NAMES_FOLDER.test(family)) {
      scope.isNarrow = true
      scope.isPart = true
    }
    // Not read: only the very same command closes what this run leaves open.
    const unread = isSure ? [] : [`?${mark(command)}`]
    if (unread.length > 0) {
      scope.isNarrow = true
      scope.isPart = false
    }
    if (found.length < MOST_CHECKS) {
      found.push({
        name, isHidden, dir: moves.slice(0, PATH_KEPT), at: at.slice(0, PATH_KEPT), ...scope,
        on: scope.on.slice(0, 20).map(one => one.slice(0, PATH_KEPT)), only: [...unread, ...scope.only.slice(0, 20).map(one => one.slice(0, NAME_KEPT))],
        need: [...unread, ...scope.need.slice(0, 20).map(one => one.slice(0, NAME_KEPT))], outcome: 'running',
      })
    }
  }

  return found
}

// A command nobody could read: its tests are still looked for, so that a failure
// shows, however it was written.
function roughly(command: string): Part[] {
  const cut = withoutHeredocs(command).replace(/\\\n/g, ' ').replace(/\d?>&\d|&>/g, ' ').split(/(&&|\|\||\||;|\n|&)/)

  return Array.from({ length: Math.ceil(cut.length / 2) }, (_, i) => ({ check: cut[2 * i] ?? '', after: cut[2 * i + 1] ?? '' }))
}

// Failure and success counts that test tools print. Only numbers are read.
const SAYS_FAILED = /(^|[^\w.])[1-9]\d*\s+(tests?\s+)?(failed|failing|fail)\b|^\W*(fail|failed)\W+[1-9]\d*\b|^not ok\b|error TS\d+|^\(fail\)|Validation failed/im
const SAYS_PASSED = /\b[1-9]\d*\s+(tests?\s+)?(passed|passing|pass)\b|^\W*pass\W+[1-9]\d*\b|Validation passed/im

// A count inside quotes is text from a file the command also showed, such as a
// line of a test in a list of changes, not the result of a run.
const printed = (output: string): string => output.replace(/(?<=^|[\s([])(['"`])(?:(?!\1)[^\n])*\1/gm, "''")

export type Ran = { output?: string; isError?: boolean }

export function outcomeOf(check: Pick<Check, 'name' | 'isHidden'>, run: Ran): Outcome {
  const output = printed(run.output ?? '')

  if (SAYS_FAILED.test(output)) return 'failed'
  if (run.isError === true && !check.isHidden) return 'failed'
  // A script of Claude's own counts only when it prints how many passed: many
  // such scripts just collect things, and their silence proves nothing.
  if (check.name.startsWith('script ') && !SAYS_PASSED.test(output)) return 'unclear'
  if (!check.isHidden) return 'clean'

  return SAYS_PASSED.test(output) && /(^|\s)0\s+(failed|fail)\b|\bfail\W+0\b|Validation passed/i.test(output) ? 'clean' : 'unclear'
}

const LOOKS_ONLY = /^(cd|ls|cat|grep|rg|head|tail|wc|find|sed -n|echo|pwd|which|date|sleep|stat|du|file|printf|true|sort|uniq|cut|tr|awk|test|\[|git (status|log|diff|show|branch$|rev-parse|ls-files)|git (add|commit|push)|Get-\w+|Select-\w+)(?![\w-])/
// Did this command only look? The app answers this itself for most; this also
// knows the ones it doesn't, such as saving a version with Git.
// `skipChecks`: a command can run a check and change files, both at once.
export function onlyLooks(command: string, skipChecks = false): boolean {
  const plain = withoutHeredocs(command).replace(/\d?>&\d|\d?>\s*\/dev\/null/g, ' ')

  if (/(^|[^<=-])>>?\s*[^\s&=]/.test(plain.replace(/'[^']*'|"[^"]*"/g, '""'))) {
    return false // writes into a file
  }

  return plain.replace(/'[^']*'|"[^"]*"(?!\s+plugin\b)/g, '""').split(/&&|\|\||\||;|\n|&/).map(p => p.trim().replace(/^((do|then|else)\s+|\w+=\S*\s*)+/, ''))
    .filter(p => p !== '' && !/^(done|fi|for \w+ in|while read|if \[)/.test(p))
    .every(p => LOOKS_ONLY.test(p) || (skipChecks && matchCheck(p) !== null))
}

// Does the command change something after its last check? Then that check says
// nothing about what the command left behind.
export function writesAfterCheck(command: string): boolean {
  const parts = withoutHeredocs(command).replace(/\\\n/g, ' ').replace(/\d?>&\d|&>/g, ' ').split(/&&|\|\||\||;|\n|&/).map(one => one.trim()).filter(Boolean)
  const first = parts.findIndex(one => matchCheck(one) !== null)

  return first >= 0 && parts.slice(first + 1).some(one => matchCheck(one) === null && !onlyLooks(one))
}

// The folders a command moves to or points Git at, as written.
export function foldersIn(command: string): string[] {
  return [...withoutHeredocs(command).matchAll(/(?:^|[;&|(\n]\s*)(?:cd|pushd|Set-Location|Push-Location)\s+(?:-Path\s+)?("[^"]*"|'[^']*'|[^\s;&|)]+)|\bgit\s+-C\s+("[^"]*"|'[^']*'|[^\s;&|)]+)/g)]
    .map(m => unquoted(m[1] ?? m[2] ?? ''))
}

// Claude's own sentences that admit a gap. Quoted, and always as "Claude says".
const ADMITS = /\b(not (yet )?(been )?(tested|checked|verified)|(did ?n[’']t|did not|have ?n[’']t|have not|could ?n[’']t|could not|can[’']t|cannot) (yet )?(test|check|verify|run|open|confirm|reach)\w*|untested|unverified|not confirmed|(is|are|was|were|has|have)(n[’']t| not)( been)? (checked|tested|seen|tried)|neither of us has (seen|tried)|still need(s)? to (be )?(check|test)\w*|only been (tried|tested)|not yet seen|not (seen|tried|tested|checked) yet)\b/i
const QUOTE = 110
function short(sentence: string): string {
  if (sentence.length <= QUOTE) return sentence
  const gap = sentence.search(ADMITS)
  const comma = sentence.lastIndexOf(', ', gap)
  const start = gap < QUOTE - 45 ? 0 : comma >= 0 && gap - comma < QUOTE - 45 ? comma + 2 : gap
  const cut = sentence.slice(start)

  return `${start > 0 ? '…' : ''}${cut.length > QUOTE ? `${cut.slice(0, QUOTE - 1).trimEnd()}…` : cut}`
}
export const admissions = (answer: string): string[] => [...new Set(answer.replace(/[*`#>]/g, '').split(/(?<=[.!?])\s+|\n+/).map(s => s.replace(/^[-\d.)\s]+/, '').trim()).filter(s => ADMITS.test(s)))]
  .map(short)

// ------------------------------------------------------------------ steps -----

type Args = Record<string, unknown>
const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

// A short mark for a long text, so two long commands that begin alike stay two.
function mark(text: string): string {
  let sum = 2166136261

  for (let at = 0; at < text.length; at++) {
    sum = Math.imul(sum ^ text.charCodeAt(at), 16777619) >>> 0
  }

  return `${text.length}:${sum.toString(36)}`
}

// What the cube writes down when a step begins. `from`: the folder a command
// starts in, '' when the app doesn't say.
export function startStep(id: string, name: string, args: Args, given_ = '', isHelper = false, isThere?: (folder: string) => boolean): Step {
  const from = given_ === '' ? '' : norm(given_)
  const given = textOf(args['file_path']) || textOf(args['notebook_path'])
  // A path given from the folder the step stands in is made whole.
  const file = given === '' || from === '' || isAbsolute(given) ? given : `${from.replace(/[\\/]+$/, '')}/${given}`
  const step: Step = { id, tool: name.slice(0, NAME_KEPT), key: '', state: 'run', ...(isHelper ? { isHelper } : {}) }

  if (file !== '') {
    step.file = file.slice(0, PATH_KEPT)
  }
  if (COMMAND.test(name)) {
    const command = textOf(args['command'])
    const label = textOf(args['description'])
    const bare = withoutHeredocs(command)
    step.key = `cmd:${mark(label || command)}`
    step.cmd = bare.slice(0, COMMAND_KEPT)
    step.label = label.slice(0, NAME_KEPT)
    const checks = checksIn(command, from, name as Shell, isThere)

    if (checks.length > 0) {
      step.checks = checks
    }
    step.isQuietCommand = onlyLooks(command, true)
    // Which files does it print, and which does it start as a program?
    if (onlyLooks(command) && /(^|[\s;|&])(cat|head|tail|sed -n)\b/.test(command)) {
      step.isShowing = true
    }
    const runs = bare.split(/&&|\|\||\||;|\n/).filter(p => /^\s*(node|python3?|bash|sh)\s(?!\s*(--check|-c)\s)/.test(p)).join(' ; ')

    if (runs !== '') {
      step.runs = runs.slice(0, COMMAND_KEPT)
    }
    if (writesAfterCheck(command)) {
      step.isWrittenAfter = true
    }
  } else {
    const json = JSON.stringify(args, (key, value: unknown) => (key === 'agentId' || key === 'tool_use_id' || key === 'tool' ? undefined : value)) ?? ''
    step.key = CHANGES_FILE.test(name) ? `file:${file.slice(0, PATH_KEPT)}` : `${step.tool}:${mark(json)}`
  }
  if (/^(WebSearch|WebFetch)$|firecrawl_(search|scrape)/.test(name)) {
    step.isWeb = true
  }
  if ((name === 'Read' && /\.(png|jpe?g|webp|gif)$/i.test(file)) || /screenshot/i.test(name) ||
    (/computer|browser_batch/.test(name) && (JSON.stringify(args) ?? '').includes('"screenshot"'))) {
    step.isPicture = true
  }
  if (/^(Agent|Task)$/.test(name) && /\b(judge|review\w*|verify\w*|second check)\b/i.test(`${textOf(args['subagent_type'])} ${textOf(args['description'])}`)) {
    step.checker = textOf(args['description']).slice(0, NAME_KEPT)
  }

  return step
}

// What came of a step. `who`: it was refused, by you or by a safety rule.
export type End = {
  isError?: boolean
  who?: 'you' | 'rule'
  output?: string
  isReadOnly?: boolean
  // The person stopped it, so it never finished.
  isStopped?: boolean
  // It goes on in the background.
  task?: string
  isNew?: boolean
}

export function endStep(was: Step, end: End): Step {
  const step: Step = { ...was, state: end.isError === true || end.who !== undefined ? 'error' : 'ok' }

  if (end.who !== undefined) {
    step.who = end.who
    delete step.checks

    return step
  }
  if (end.isNew === true) {
    step.isNew = true
  }
  if (end.task !== undefined && end.task !== '') {
    step.task = end.task.slice(0, NAME_KEPT)

    return step
  }
  if (step.checks !== undefined) {
    step.checks = step.checks.map(check => (end.isStopped === true ? { ...check, outcome: 'unclear', isCut: true } : { ...check, outcome: outcomeOf(check, end) }))
  }
  if (end.isReadOnly === true) {
    step.isQuietCommand = true
  }
  // A connected tool the app didn't mark "only looked".
  if (step.tool.startsWith('mcp__') && end.isReadOnly !== true) {
    step.outside = (step.tool.split('__').pop() ?? step.tool).replace(/[_-]+/g, ' ').trim().slice(0, NAME_KEPT)
  }

  return step
}

// A background task is over. `end`: its exit code, or 'stopped'.
export function finishStep(was: Step, end: string): Step {
  const step: Step = { ...was, end, ...(end !== '0' && end !== 'stopped' ? { state: 'error' as const } : {}) }

  if (step.checks !== undefined) {
    step.checks = step.checks.map(check => (end === 'stopped' ? { ...check, outcome: 'unclear', isCut: true } : { ...check, outcome: outcomeOf(check, { isError: end !== '0' }) }))
  }

  return step
}

// ------------------------------------------------------------------ the card --

const HOUSEKEEPING = /^(ToolSearch|TodoWrite|Task(Create|Update|List|Get)|mcp__(ccd_turn|ccd_view|cube-buddy)__.+)$/
// Saying no to a question is an answer, not a step left undone.
const QUESTION = /^(AskUserQuestion|ExitPlanMode|EnterPlanMode)$/

export type JobFacts = {
  steps: readonly Step[]
  // How the turn ended: 'answer', 'aborted', or anything else for an error.
  reason: string
  answer: string
  // Background work that still runs, by the app's names, and its ids.
  running: readonly { id?: string; name: string }[]
  openSteps: readonly string[]
  // The folder the job started in.
  base: string
  // The cube didn't see the whole job.
  isPartial?: boolean
  isWorking?: boolean
}

// `at`: where the change stands among the steps (half a step before or after its
// command). `step`: the step that made it.
type Changed = { file: string; name: string; kind: 'code' | 'seen' | 'doc'; at: number; step: number; byCommand: boolean; isGone: boolean }
type Run = Check & { at_: number; place: string }

const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`

// What to say about commands whose changes the cube can't see: their names.
// A command's name is Claude's own words and often sounds like an order ("Make
// the price list"), so it is always said whose it is, in quotation marks.
const calls = (named: readonly string[], names: (list: readonly string[]) => string): string =>
  `Claude calls ${named.length === 1 ? 'it' : 'them'}: ${names(named.map(one => `“${one}”`))}.`

// `isStill`: Git was asked about every one of them and showed no change.
function aboutCommands(steps: readonly Step[], names: (list: readonly string[]) => string, isStill: boolean): string {
  const named = steps.map(one => one.label ?? '').filter(one => one !== '')
  const unnamed = steps.length - named.length
  const who = named.length > 0 ? `${many(unnamed, 'command')} had` : unnamed === 1 ? 'It had' : 'They had'

  return [
    isStill ? 'Your project’s files showed no change, but the cube can’t see everything.' : '',
    named.length > 0 ? `${isStill ? '' : 'The cube can’t see which files. '}${calls([...new Set(named)], names)}` : '',
    unnamed > 0 ? `${who} no name, so ${unnamed === 1 ? 'it' : 'they'} may only have looked. Ask Claude to be sure.` : '',
  ].filter(Boolean).join(' ')
}

// What the card calls a check where the cube made the name up: the others are
// the command as the person knows it, such as "npm test".
const PLAIN: Record<string, string> = { 'type check': 'a check that the code fits together', 'syntax check': 'a check that the computer can read the code' }
const shownName = (name: string): string => PLAIN[name] ?? name.replace(/^script /, '')
const label = (r: Check): string => shownName(r.name) + (!r.isNarrow ? '' : r.only.length === 0 && r.on.length > 0 && r.on.length <= 2 && r.on.every(t => !/[$()<>*]/.test(t)) ? ` on ${r.on.map(t => t.split(/[\\/]/).filter(Boolean).at(-1) ?? t).join(' ')}` : r.isPart === true ? ' (part only)' : ' (maybe only part)')
const labels = (runs: readonly Run[]): string[] => [...new Set(runs.map(label))]
// A note that begins with such a name begins with a capital.
const opening = (text: string): string => text.replace(/^a /, 'A ')

// The folder or file a plugin or type check speaks of.
const target = (r: Check): string => (r.on[0] === undefined ? r.at : resolveFolder(r.at, r.on[0]) || `?${r.on[0]}`)

// Did the later run check everything the earlier one did? It must leave out no
// more, check no less strictly, name no less, and run in the same folder.
function covers(later: Run, earlier: Run): boolean {
  if (later.name !== earlier.name || later.isShifting) return false
  const namesFolder = familyOf(later.name) !== ''

  if (later.place !== earlier.place && !(namesFolder && isAbsolute(later.on[0] ?? ''))) return false
  if (!later.only.every(x => earlier.only.includes(x)) || !earlier.need.every(x => later.need.includes(x))) return false
  // Naming nothing means everything here. For plugin and tsc a folder is another thing.
  if (later.on.length === 0) return !namesFolder || earlier.on.every(t => /\.\w+$/.test(t))

  return earlier.on.length > 0 && earlier.on.every(t => later.on.some(u => t === u || t.startsWith(u.replace(/\/?$/, '/'))))
}

const once = (list: readonly Run[]): Run[] => [...new Map(list.map(r => [JSON.stringify([r.name, r.on, r.only, r.need, r.place]), r])).values()]

const IS_TEST = /^(plugin test|vitest|jest|pytest|mocha|playwright test|tests)$|(^| )test$/
// Names behind which all the tests may stand: a script, "npm check", "test:all".
const MAY_TEST = /^script |^(npm|pnpm|yarn|bun) (check|test[:-])/

// `all`: every line and every name, for Copy and for Claude.
export function cardFor(job: JobFacts, all = false): Card {
  const most = all ? Infinity : MOST_NAMES
  const names = (list: readonly string[], between = ', '): string => list.slice(0, most).join(between) + (list.length > most ? ` and ${list.length - most} more` : '')
  const plain = (runs: readonly Run[]): string => names(labels(runs))
  const base = job.base === '' ? '' : norm(job.base)

  const files = new Map<string, { file: string; at: number; step: number; byCommand: boolean; isNew: boolean; isGone: boolean }>()
  const runs: Run[] = []
  const failed = new Map<string, Step>()
  // Commands that may have changed something the cube can't name, and which of
  // them Git was asked about and showed no change.
  const unseenCommands: number[] = []
  const still = new Set<number>()
  const touched = (path: string, step: number, at: number, byCommand: boolean, isNew: boolean, isGone: boolean): void => {
    const file = whole(path, base)
    const key = norm(file)
    const was = files.get(key)
    files.set(key, { file: was?.file ?? file, at: Math.max(at, was?.at ?? -1), step, byCommand: byCommand || was?.byCommand === true, isNew: isNew || was?.isNew === true, isGone })
  }
  let web = 0
  const outside: string[] = []
  let isMissed = job.isPartial === true

  job.steps.forEach((one, at) => {
    if (HOUSEKEEPING.test(one.tool)) return
    const isCommand = COMMAND.test(one.tool)
    // Still running: the job goes on, or it was cut off before it could end.
    const isCut = one.state === 'run' || one.state === 'cut'

    if (one.isWeb) web++
    if (one.state === 'run' && job.isWorking === true) return
    if (one.who !== undefined) {
      if (!QUESTION.test(one.tool)) failed.set(one.key, one)

      return
    }
    for (const c of one.checks ?? []) runs.push({ ...c, ...(isCut ? { outcome: 'unclear' as const, isCut: true } : {}), at_: at, place: c.at !== '' ? c.at : `?${c.dir}` })
    // Files a command changed, as Git saw them.
    for (const f of one.changed ?? []) touched(f.path, at, one.isWrittenAfter === true ? at + 0.5 : at - 0.5, true, false, f.isGone === true)
    if (isCommand) {
      // A check with a clear result is told in its own list, not as a failed step.
      if ((one.checks ?? []).length === 0 && one.state === 'error') failed.set(one.key, one)
      if (one.state === 'ok') failed.delete(one.key)
      if (one.isQuietCommand !== true) {
        // Git showing nothing is no proof: it skips files, and other places.
        const isSeen = one.git === 'seen' && !isCut && one.task === undefined
        const isNamed = isSeen && ((one.changed ?? []).length > 0 || one.isNamedLater === true)
        if (!isNamed) unseenCommands.push(at)
        if (!isNamed && isSeen) still.add(at)
      }

      return
    }
    if (one.state === 'error') {
      failed.set(one.key, one)

      return
    }
    failed.delete(one.key)
    if (CHANGES_FILE.test(one.tool)) {
      // Cut off in the middle: the file may or may not have changed.
      if (one.file !== undefined) touched(one.file, at, at, false, one.isNew === true, false)

      return
    }
    if (one.outside !== undefined) outside.push(one.outside)
  })

  const real: Changed[] = [...files.values()].flatMap(v => {
    const kind = kindOfFile(v.file, base)

    return kind === 'private' ? [] : [{ file: v.file, name: nameOfPath(v.file), kind, at: v.at, step: v.step, byCommand: v.byCommand, isGone: v.isGone }]
  })
  const twins = new Map<string, number>()
  for (const f of real) twins.set(nameOfPath(f.file), (twins.get(nameOfPath(f.file)) ?? 0) + 1)
  for (const f of real) {
    if ((twins.get(f.name) ?? 0) > 1) f.name = slashes(f.file).split('/').slice(-2).join('/')
  }

  // Steps after the one that made the change. A command doesn't check itself.
  const okAfter = (step: number): Step[] => job.steps.slice(step + 1).filter(one => one.state === 'ok')
  // Two files with one name: the command has to name the folder too.
  const namesIt = (command: string, f: Changed): boolean => command.includes(nameOfPath(f.file)) && (!f.name.includes('/') || command.includes(f.name.split('/')[0] ?? ''))
  const isReopened = (f: Changed): boolean => okAfter(f.step).some(one =>
    (one.tool === 'Read' && one.file !== undefined && norm(whole(one.file, base)) === norm(f.file)) ||
    (one.isShowing === true && namesIt(one.cmd ?? '', f)))
  const isRun = (f: Changed): boolean => f.kind === 'code' && okAfter(f.step).some(one => one.runs !== undefined && one.task === undefined && namesIt(one.runs, f))

  const present = real.filter(f => !f.isGone)
  const code = real.filter(f => f.kind === 'code')
  const lastCode = code.length > 0 ? Math.max(...code.map(f => f.at)) : -1
  // A run stops counting only when a later run that covers it says more: a
  // failure or an unreadable result is closed by a clean run of the same thing,
  // never by a smaller one; an old pass is repeated only by a run after the change.
  const later_ = (r: Run, test: (o: Run) => boolean): boolean => runs.slice(runs.indexOf(r) + 1).some(o => covers(o, r) && test(o))
  const clean = (o: Run): boolean => o.outcome === 'clean'
  const broke = once(runs.filter(r => r.outcome === 'failed' && !later_(r, clean)))
  const hidden = once(runs.filter(r => r.outcome === 'unclear' && !later_(r, o => clean(o) || o.outcome === 'failed')))
  const fresh = once(runs.filter(r => clean(r) && r.at_ > lastCode && !later_(r, o => clean(o) || o.outcome === 'failed')))
  const stale = once(runs.filter(r => clean(r) && r.at_ <= lastCode && !later_(r, o => o.at_ > lastCode || o.outcome === 'failed')))
  const testRunning = runs.filter(r => r.outcome === 'running')
  // A failure with a later full pass of the same test in another folder: often a
  // copy Claude broke on purpose to try the test. The cube can't know.
  const folder = (r: Run): string => `${r.place}|${familyOf(r.name) === 'plugin' ? target(r) : ''}`
  const moved = broke.filter(r => runs.slice(runs.indexOf(r) + 1).some(o => o.name === r.name && clean(o) && !o.isNarrow && folder(o) !== folder(r) && !(r.at !== '' && o.at !== r.at && isInside(o.at, r.at))))
  const stillBroke = broke.filter(r => !moved.includes(r))

  // Does this run's folder hold the file? A test of one folder or package says
  // nothing about a change elsewhere.
  const reaches = (r: Run, f: Changed): boolean => isInside(f.file, familyOf(r.name) === 'plugin' ? target(r) : r.at)
  // A test tool Claude didn't write itself, run on nothing less than everything.
  const isFull = (r: Run): boolean => !r.isNarrow && IS_TEST.test(r.name) && code.every(f => reaches(r, f))
  // A check that only ran somewhere the changed code isn't says where.
  const placed = (list: readonly Run[]): string => names(labels(list).map(one => {
    const same = list.filter(r => label(r) === one)
    const away = same.every(r => r.at !== '' && familyOf(r.name) === '' && !code.every(f => reaches(r, f)))

    return away ? `${one.replace(/ \((maybe only )?part( only)?\)$/, '')} in ${nameOfPath(same[0]!.at)}` : one
  }))

  const reopened = present.filter(isReopened)
  const ran = code.filter(f => !f.isGone && isRun(f))
  const lastChange = Math.max(-1, ...real.map(f => f.at), ...unseenCommands)
  const pictures = lastChange < 0 ? 0 : job.steps.filter((one, at) => at > lastChange && one.state === 'ok' && one.isPicture === true).length
  const checker = job.steps.filter((one, at) => at > lastChange && one.checker !== undefined && one.state === 'ok' && (one.task === undefined || one.end === '0'))

  const checked: CardLine[] = []
  const notChecked: CardLine[] = []
  const notDone: CardLine[] = []
  const look: CardLine[] = []
  const line = (list: CardLine[], text: string, note?: string): void => {
    list.push(note === undefined ? { text } : { text, note })
  }

  // CHECKED: things that really happened after the last change.
  if (fresh.length > 0) line(checked, `${many(labels(fresh).length, 'check')} ran and reported no error`, `${opening(placed(fresh))}. The cube can’t tell what they look at.`)
  if (ran.length > 0) line(checked, `Claude ran ${many(ran.length, 'changed file')}; no error was reported`, names(ran.map(f => f.name)))
  if (reopened.length > 0) line(checked, `Claude opened ${many(reopened.length, 'changed file')} again`, names(reopened.map(f => f.name)))
  if (pictures > 0) line(checked, `Claude looked at ${many(pictures, 'picture')} after the last change`, 'The cube can’t tell what was in them.')
  if (checker.length > 0) line(checked, 'A second helper was asked to check', `Claude says its job was: ${names(checker.map(one => one.checker ?? ''))}.`)

  // NOT CHECKED.
  if (isMissed) line(notChecked, 'The cube didn’t see the whole job', 'So it can’t say that everything was checked.')
  if (moved.length > 0) line(notChecked, 'A check failed, and the pass after it may be from another folder', `${opening(plain(moved))}. Fine if Claude broke a copy on purpose to try the test. Ask.`)
  const unseen = present.filter(f => !reopened.includes(f) && !ran.includes(f) && !(f.kind === 'code' && fresh.some(r => r.at_ > f.at && reaches(r, f))))
  if (stale.length > 0) {
    const later = code.filter(f => f.at > Math.max(...stale.map(r => r.at_))).map(f => f.name)
    if (!runs.some(r => r.at_ > lastCode)) line(notChecked, 'The last check ran before the last change', `${labels(stale).length === 1 ? 'It was' : 'They were'} ${plain(stale)}.${later.length > 0 ? ` Changed after: ${names(later)}.` : ''}`)
    else line(notChecked, `${many(labels(stale).length, 'earlier check')} not run again after the last change`, `${opening(plain(stale))}. Changed after: ${names(later)}.`)
  }
  const cut = hidden.filter(r => r.isCut === true)
  const unread = hidden.filter(r => r.isCut !== true)
  if (cut.length > 0) line(notChecked, 'A check was stopped before it finished', `${opening(plain(cut))}. So it has no result.`)
  if (unread.length > 0) line(notChecked, 'A check ran, but its result can’t be read', `${opening(plain(unread))}. It prints no result, or the way it was run hides a failure.`)
  if (runs.length === 0 && (code.length > 0 || unseenCommands.length > 0)) line(notChecked, 'No test or check ran')
  // Could this run have been a whole test of the change? Not when the command
  // names a part of it, or ran in a folder that doesn't hold the change.
  const mayBeFull = (r: Run): boolean =>
    r.isPart !== true && (IS_TEST.test(r.name) || MAY_TEST.test(r.name)) && (r.at === '' || code.every(f => reaches(r, f)))
  const since = runs.filter(r => r.at_ > lastCode)
  if (code.length > 0 && fresh.length > 0 && !since.some(isFull)) {
    const text = since.some(mayBeFull) ? 'The cube can’t tell if a full test ran after the last change' : 'No full test ran after the last change'
    line(notChecked, text, `Only: ${placed(fresh)}. The cube can’t tell what that covers.`)
  }
  const byCommand = unseen.filter(f => f.byCommand)
  const byEdit = unseen.filter(f => !f.byCommand)
  if (byCommand.length > 0) line(notChecked, `${many(byCommand.length, 'file')} changed while commands ran, not looked at since`, `${names(byCommand.map(f => f.name))}. Someone else may have changed some.`)
  if (byEdit.length > 0) line(notChecked, `${many(byEdit.length, 'changed file')} not looked at again`, names(byEdit.map(f => f.name)))
  const lastFresh = fresh.length > 0 ? Math.max(...fresh.map(r => r.at_)) : -1
  const after = unseenCommands.filter(at => at > lastFresh)
  const about = (list: readonly number[]): string => aboutCommands(list.flatMap(at => job.steps[at] ?? []), names, list.every(at => still.has(at)))
  if (fresh.length > 0 && after.length > 0) line(notChecked, `${many(after.length, 'command')} ran after the last check`, about(after))
  else if (unseenCommands.length > 0) line(notChecked, `${many(unseenCommands.length, 'command')} may have changed files`, about(unseenCommands))
  for (const said of admissions(job.answer).slice(0, 2)) line(notChecked, `Claude says: “${said}”`)

  // NOT DONE.
  if (job.reason === 'aborted') line(notDone, 'You stopped Claude before it finished')
  else if (job.reason !== 'answer') line(notDone, 'Claude ended with an error')
  const waitingFor = new Set(job.steps.filter(one => one.checks !== undefined && one.task !== undefined && one.end === undefined).map(one => one.task))
  const busy = [...job.running.filter(one => one.id === undefined || !waitingFor.has(one.id)).map(one => one.name), ...testRunning.map(r => shownName(r.name))]
  if (busy.length > 0) line(notDone, `${many(busy.length, 'task')} still working`, `Claude calls ${busy.length === 1 ? 'it' : 'them'}: ${names(busy.map(one => `“${one}”`))}. No result yet.`)
  if (stillBroke.length > 0) line(notDone, labels(stillBroke).length === 1 ? 'A check failed and was not seen to pass after that' : `${labels(stillBroke).length} checks failed and were not seen to pass after that`, opening(plain(stillBroke)))
  const left = [...failed.values()]
  const lost = left.filter(f => CHANGES_FILE.test(f.tool))
  if (lost.length > 0) line(notDone, `${many(lost.length, 'file change')} did not go through`, names(lost.map(f => nameOfPath(f.file ?? ''))))
  const what = (f: Step): string => f.label || (COMMAND.test(f.tool) ? 'a command' : f.file !== undefined ? nameOfPath(f.file) : (f.tool.split('__').pop() ?? f.tool).replace(/[_-]+/g, ' '))
  const whats = (list: readonly Step[]): string => {
    const isNamed = (f: Step): boolean => COMMAND.test(f.tool) && (f.label ?? '') !== ''
    const rest = [...new Set(list.filter(f => !isNamed(f)).map(what))]
    const named = [...new Set(list.filter(isNamed).map(what))]

    return [rest.length > 0 ? `${names(rest)}.` : '', named.length > 0 ? calls(named, names) : ''].filter(Boolean).join(' ')
  }
  const refused = left.filter(f => f.who === 'you' && !CHANGES_FILE.test(f.tool))
  if (refused.length > 0) line(notDone, `You said no to ${many(refused.length, 'step')}`, whats(refused))
  if (job.openSteps.length > 0) line(notDone, `Claude says ${many(job.openSteps.length, 'step')} on its list ${job.openSteps.length === 1 ? 'is' : 'are'} not done`, names(job.openSteps, ' · '))

  // LOOK AT THIS YOURSELF.
  const seen = present.filter(f => f.kind === 'seen')
  const docs = present.filter(f => f.kind === 'doc')
  if (seen.length > 0) line(look, `Open and look: ${names(seen.map(f => f.name))}`)
  if (docs.length > 0) line(look, `Read it yourself: ${names(docs.map(f => f.name))}`, 'No test can say it is what you wanted.')
  const fromCommands = real.filter(f => f.byCommand)
  if (fromCommands.length > 0 && byCommand.length === 0) line(look, `${many(fromCommands.length, 'file')} changed while commands ran`, `${names(fromCommands.map(f => (f.isGone ? `${f.name} (deleted)` : f.name)))}. Someone else may have changed some.`)
  const gone = fromCommands.filter(f => f.isGone)
  if (byCommand.length > 0 && gone.length > 0) line(look, `${many(gone.length, 'file')} deleted while commands ran`, names(gone.map(f => f.name)))
  const tools = [...new Set(outside)]
  if (tools.length > 0) line(look, `${many(tools.length, 'connected tool')} may have changed something outside your files`, names(tools))
  const blocked = left.filter(f => f.who === 'rule' && !CHANGES_FILE.test(f.tool))
  if (blocked.length > 0) line(look, `Ask Claude about ${many(blocked.length, 'blocked step')}`, `${whats(blocked)} It may have found another way.`)
  const hiccups = left.filter(f => f.who === undefined && !CHANGES_FILE.test(f.tool))
  if (hiccups.length > 0) line(look, `Ask Claude about ${many(hiccups.length, 'step')} that had an error`, `${whats(hiccups)} It may have found another way.`)
  if (web > 0 && real.length === 0) line(look, `Claude used the web ${many(web, 'time')}`, 'Ask for the links if it matters.')

  const changes = unseenCommands.length + real.length
  // Something changed, but the cube can't point at it: say so, never "nothing".
  if (look.length === 0 && changes > 0) line(look, 'Try what you asked for', 'The cube can’t point to what to open.')

  // Only a question: nothing was changed, nothing is left open.
  const isQuiet = changes + outside.length + notDone.length + notChecked.length + runs.length === 0
  const level = job.reason !== 'answer' ? 'stopped' : notDone.length > 0 ? 'notDone' : notChecked.length > 0 ? 'notChecked' : 'clear'

  return { isQuiet, isOwnNotes: files.size > 0, level, lists: { checked, notChecked, notDone, look } }
}

// The one sentence on top. The worst news wins.
export const SENTENCE: Record<Card['level'], string> = {
  stopped: 'It stopped before it finished',
  notDone: 'Some of it is not done yet',
  notChecked: 'Some of it was not checked',
  clear: 'Nothing is left open that the cube can see',
}
export const quietLine = (card: Card): string =>
  `${card.isOwnNotes ? 'Only Claude’s own notes or scratch files changed' : 'Nothing was changed'}, so there is nothing to check. The answer itself isn’t checked.`
export const isWarning = (card: Card): boolean => !card.isQuiet && (card.level === 'stopped' || card.level === 'notDone')

export const LISTS = [
  { id: 'checked', title: 'Checked', mark: '✓', color: 'success' },
  { id: 'notChecked', title: 'Not checked', mark: '?', color: 'warning' },
  { id: 'notDone', title: 'Not done', mark: '✕', color: 'error' },
  { id: 'look', title: 'Look at this yourself', mark: '◉', color: 'suggestion' },
] as const

// The message for "Ask Claude to check the rest": every open line, to be sent
// by the person, never by the cube. '' when nothing is open.
export function requestFor(card: Card): string {
  const open = [...card.lists.notDone, ...card.lists.notChecked]
  const list = open.map(one => `- ${one.text}${one.note === undefined ? '' : `: ${one.note}`}`)
  let text = ''

  for (const [at, one] of list.entries()) {
    if (text.length + one.length > 3000) {
      text += `\n- and ${list.length - at} more`
      break
    }
    text += `\n${one}`
  }

  return open.length === 0 ? '' : `Please check the rest of your last job. Still open:${text}\nFor each point: check or finish it now, or tell me in plain words why you can’t.`
}
