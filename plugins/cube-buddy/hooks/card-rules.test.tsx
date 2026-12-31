// THE CARD'S RULES, asked directly: every line, the folder, the options, and the
// two tables that were made with the trial script.
import { expect, test } from 'claude-code/testing'
import type { Card, Step } from '../types'
import { cardFor, endStep, finishStep, requestFor, SENTENCE, startStep, type End, type JobFacts } from './report/rules'

const BASE = '/p'
let made = 0

// One step as the cube writes it down. `from`: the folder a command starts in.
const step = (tool: string, input: Record<string, unknown>, end: End = {}, from = BASE, isHelper = false): Step =>
  endStep(startStep(`s${++made}`, tool, input, from, isHelper), end)
const edit = (file: string, end: End = {}) => step('Edit', { file_path: file }, end)
const read = (file: string) => step('Read', { file_path: file })
const run = (command: string, end: End = {}, from = BASE) => step('Bash', { command }, { output: '3 passed, 0 failed', ...end }, from)
const failing = { isError: true, output: '2 passed, 1 failed' }
const job = (steps: Step[], more: Partial<JobFacts> = {}): JobFacts => ({ steps, reason: 'answer', answer: '', running: [], openSteps: [], base: BASE, ...more })
const card = (steps: Step[], more: Partial<JobFacts> = {}, all = false): Card => cardFor(job(steps, more), all)
const says = (made_: Card, list: keyof Card['lists'], text: string): boolean => made_.lists[list].some(one => `${one.text} | ${one.note ?? ''}`.includes(text))

// A command's name is Claude's own words, often an order. It is never left alone
// under a line, where it would read as something to do.
test('a command’s name is always said to be Claude’s', () => {
  const made = card([
    { ...step('Bash', { command: 'node x.mjs', description: 'Make the list' }), git: 'seen' },
    step('Bash', { command: 'git push', description: 'Send it to the server' }, { who: 'rule', isError: true }),
  ])
  expect(says(made, 'notChecked', '1 command may have changed files | Your project’s files showed no change, but the cube can’t see everything. Claude calls it: “Make the list”.')).toBe(true)
  expect(says(made, 'look', 'Ask Claude about 1 blocked step | Claude calls it: “Send it to the server”. It may have found another way.')).toBe(true)
  const two = card([run('npm test'), run('npm run lint'), edit('a.ts')])
  expect(says(two, 'notChecked', 'The last check ran before the last change | They were npm test, npm lint. Changed after: a.ts.')).toBe(true)
})

// ------------------------------------------------------- every line of the plan

test('every line under Checked can appear', () => {
  const two = card([edit('a.ts'), run('npm test'), run('npm run lint')])
  expect(says(two, 'checked', '2 checks ran and reported no error')).toBe(true)
  expect(says(card([edit('a.mjs'), run('node a.mjs', { output: '' })]), 'checked', 'Claude ran 1 changed file; no error was reported')).toBe(true)
  const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(n => `${n}.md`)
  expect(says(card([...eight.map(f => edit(f)), ...eight.map(read)]), 'checked', 'Claude opened 8 changed files again | a.md, b.md, c.md and 5 more')).toBe(true)
  expect(says(card([edit('a.html'), read('1.png'), read('2.png'), read('3.png')]), 'checked', 'Claude looked at 3 pictures after the last change')).toBe(true)
  expect(says(card([edit('a.md'), step('Agent', { subagent_type: 'judge', description: 'Check the job' })]), 'checked', 'A second helper was asked to check | Claude says its job was: Check the job.')).toBe(true)
})

test('every line under Not checked can appear', () => {
  expect(says(card([edit('a.ts')]), 'notChecked', 'No test or check ran')).toBe(true)
  expect(says(card([edit('a.ts'), run('npm test'), edit('a.ts'), run('npx tsc')]), 'notChecked', '1 earlier check not run again after the last change | npm test. Changed after: a.ts.')).toBe(true)
  expect(says(card([run('npm test'), edit('a.ts')]), 'notChecked', 'The last check ran before the last change | It was npm test. Changed after: a.ts.')).toBe(true)
  expect(says(card([edit('a.ts'), run('npx tsc')]), 'notChecked', 'No full test ran after the last change')).toBe(true)
  expect(says(card([edit('a.ts'), run('cd /copy && npm test', failing), run('cd /p && npm test')]), 'notChecked', 'A check failed, and the pass after it may be from another folder')).toBe(true)
  expect(says(card([edit('a.ts'), run('npm test | tail -1', { output: '' })]), 'notChecked', 'A check ran, but its result can’t be read')).toBe(true)
  expect(says(card([edit('a.ts')]), 'notChecked', '1 changed file not looked at again | a.ts')).toBe(true)
  const ten = Array.from({ length: 10 }, (_, i) => step('Bash', { command: `node x${i}.mjs`, description: `Step ${i}` }))
  expect(says(card(ten), 'notChecked', '10 commands may have changed files | The cube can’t see which files. Claude calls them: “Step 0”, “Step 1”, “Step 2” and 7 more.')).toBe(true)
  expect(says(card([edit('a.ts'), run('npm test'), run('node x.mjs')]), 'notChecked', '1 command ran after the last check | The cube can’t see which files. ')).toBe(false)
  expect(says(card([edit('a.ts'), run('npm test'), run('node x.mjs')]), 'notChecked', '1 command ran after the last check | It had no name, so it may only have looked. Ask Claude to be sure.')).toBe(true)
  expect(says(card([], { answer: 'Done. Not seen yet in the app.' }), 'notChecked', 'Claude says: “Not seen yet in the app.”')).toBe(true)
})

test('every line under Not done can appear', () => {
  expect(says(card([], { reason: 'aborted' }), 'notDone', 'You stopped Claude before it finished')).toBe(true)
  expect(says(card([], { reason: 'error' }), 'notDone', 'Claude ended with an error')).toBe(true)
  expect(says(card([], { running: [{ id: 'b1', name: 'Build the video' }] }), 'notDone', '1 task still working | Claude calls it: “Build the video”. No result yet.')).toBe(true)
  expect(says(card([edit('a.ts'), run('npm test', failing)]), 'notDone', 'A check failed and was not seen to pass after that | npm test')).toBe(true)
  expect(says(card([step('Bash', { command: 'rm a', description: 'Remove it' }, { who: 'you', isError: true })]), 'notDone', 'You said no to 1 step | Claude calls it: “Remove it”.')).toBe(true)
  expect(says(card([edit('a.ts', { isError: true })]), 'notDone', '1 file change did not go through | a.ts')).toBe(true)
  expect(says(card([], { openSteps: ['One', 'Two, then three', 'Four'] }), 'notDone', 'Claude says 3 steps on its list are not done | One · Two, then three · Four')).toBe(true)
})

test('every line under Look at this yourself can appear', () => {
  expect(says(card([edit('page.html')]), 'look', 'Open and look: page.html')).toBe(true)
  expect(says(card([edit('notes.md')]), 'look', 'Read it yourself: notes.md')).toBe(true)
  const tools = card([step('mcp__a__send_mail', {}), step('mcp__b__create_event', {})])
  expect(says(tools, 'look', '2 connected tools may have changed something outside your files | send mail, create event')).toBe(true)
  expect(says(card([step('Bash', { command: 'rm a' }, { who: 'rule', isError: true })]), 'look', 'Ask Claude about 1 blocked step')).toBe(true)
  expect(says(card([run('node a', { isError: true }), run('node b', { isError: true }), run('node c', { isError: true })]), 'look', 'Ask Claude about 3 steps that had an error')).toBe(true)
  expect(says(card([run('cp a b')]), 'look', 'Try what you asked for')).toBe(true)
  expect(says(card([1, 2, 3, 4].map(n => step('WebSearch', { query: `${n}` }))), 'look', 'Claude used the web 4 times')).toBe(true)
  // A step that works the next time is no longer an open one.
  expect(card([run('node a', { isError: true }), run('node a')]).lists.look.some(one => one.text.includes('had an error'))).toBe(false)
})

test('the sentence takes the worst news: stopped, then not done, then not checked', () => {
  const all = [edit('a.ts'), edit('b.ts', { isError: true })]
  expect(card(all, { reason: 'aborted' }).level).toBe('stopped')
  expect(card(all).level).toBe('notDone')
  expect(card([edit('a.ts')]).level).toBe('notChecked')
  expect(card([edit('a.ts'), run('npm test')]).level).toBe('clear')
  expect(SENTENCE.clear).toBe('Nothing is left open that the cube can see')
})

test('nothing changed and nothing open is a quiet card, and notes of Claude’s own don’t count', () => {
  expect(card([read('a.ts')]).isQuiet).toBe(true)
  const notes = card([edit('/home/YourName/u/.claude/projects/x/agent-memory/m.md')])
  expect([notes.isQuiet, notes.isOwnNotes]).toEqual([true, true])
  expect(card([edit('/tmp/scratch/a.ts')]).isQuiet).toBe(true)
  // A project that itself lives in a temporary folder: its files are the work.
  expect(cardFor(job([edit('/tmp/proj/a.ts')], { base: '/tmp/proj' })).isQuiet).toBe(false)
  expect(cardFor(job([edit('/tmp/proj/a.ts')], { base: '/tmp/proj/sub' })).isQuiet).toBe(false)
})

test('a job the cube saw only in part is never called fully checked', () => {
  const part = card([edit('a.ts'), run('npm test')], { isPartial: true })
  expect(part.level).toBe('notChecked')
  expect(says(part, 'notChecked', 'The cube didn’t see the whole job')).toBe(true)
})

test('four lines a list and three names a line, and Copy gets all of both', () => {
  const files = Array.from({ length: 8 }, (_, i) => edit(`f${i}.ts`))
  expect(says(card(files), 'notChecked', 'f0.ts, f1.ts, f2.ts and 5 more')).toBe(true)
  expect(says(card(files, {}, true), 'notChecked', 'f0.ts, f1.ts, f2.ts, f3.ts, f4.ts, f5.ts, f6.ts, f7.ts')).toBe(true)
})

test('the request holds every open line and nothing else', () => {
  expect(requestFor(card([edit('a.ts'), run('npm test')]))).toBe('')
  const text = requestFor(card([edit('a.ts'), run('npm run lint', failing)]))
  expect(text).toMatch(/^Please check the rest of your last job\. Still open:\n- A check failed and was not seen to pass after that: npm lint\n- 1 changed file not looked at again: a\.ts\nFor each point/)
  const long = requestFor(card([], { openSteps: Array.from({ length: 40 }, (_, i) => `${'step '.repeat(30)}${i}`) }, true))
  expect(long.length).toBeLessThan(3400)
})

// --------------------------------------------------------------- the folder ---

const after = (command: string, from = BASE, file = '/p/backend/a.js') => card([edit(file), run(command, {}, from)])

test('a test of one folder or package never counts as the whole test of a change elsewhere', () => {
  for (const command of [
    'cd /p/frontend && npm test', 'cd frontend && npm test', 'pushd /p/frontend; npm test', 'Set-Location -Path /p/frontend; npm test',
    'npm --prefix frontend test', 'npm --prefix=/p/frontend test', 'npm test --prefix /p/frontend', 'pnpm -C /p/frontend test', 'pnpm --dir /p/frontend test',
    'yarn --cwd /p/frontend test', 'bun --cwd /p/frontend test', 'go -C /p/frontend test ./...', 'cargo test --manifest-path frontend/Cargo.toml',
    'cargo test --manifest-path /p/frontend/Cargo.toml', 'cd $APP && npm test', 'cd ~ && npm test', 'cd - && npm test', 'popd; npm test',
    '"$C" plugin test /p/frontend', 'pytest --rootdir /p/frontend', 'pytest --rootdir=.', 'pytest -p no:cacheprovider', 'pytest -c other.ini',
    'npx jest -c other.js', 'npx jest --config=other.js', 'npx vitest run -c other.ts', 'npx mocha --config x.json', 'npx eslint -c x.js',
    'npx playwright test -c x.ts', 'cargo test --config x.toml', 'npx jest --rootDir frontend', 'npx vitest --root frontend',
  ]) {
    expect(`${command}: ${after(command).level}`).toBe(`${command}: notChecked`)
  }
})

test('a cd in an earlier command counts, and an unknown folder is part only', () => {
  // The app says where the next command starts: a test there is not the whole.
  expect(after('npm test', '/p/frontend').level).toBe('notChecked')
  expect(after('npm test', '/p/frontend').lists.checked[0]?.note).toMatch(/^npm test in frontend\./)
  expect(after('npm test', '').level).toBe('notChecked')
  // The same folder, however it is written, is the whole.
  for (const command of ['npm test', 'cd /p && npm test', 'cd /p/ && npm test', 'cd "$(pwd)" && npm test', 'cargo test --manifest-path Cargo.toml']) {
    expect(`${command}: ${after(command).level}`).toBe(`${command}: clear`)
  }
  // ".." behind a name may lead elsewhere than the tidied text says.
  expect(after('cd /p/backend/.. && npm test').level).toBe('notChecked')
  // A test run in the folder that holds the change counts.
  expect(after('cd /p/backend && npm test').level).toBe('clear')
  expect(after('npm test', 'C:\\work\\app', '/c/work/app/a.js').level).toBe('clear')
  expect(after('cd /c/Work/App && npm test', 'C:\\work\\app', 'C:\\Work\\app\\a.js').level).toBe('clear')
  expect(after('npm test', 'C:\\work\\app', 'D:\\other\\a.js').level).toBe('notChecked')
})

// -------------------------------------------------------- harmless options ---

// Each was looked up on its tool's own page.
const HARMLESS = [
  'npx jest --runInBand', 'npx jest --bail', 'npx jest --no-coverage', 'npm test -- --runInBand', 'npm test -- --bail', 'npm test -- --no-coverage',
  // jest
  'npx jest --noStackTrace', 'npx jest --notify', 'npx jest --expand', 'npx jest --errorOnDeprecated', 'npx jest --showSeed', 'npx jest --randomize --seed 4',
  'npx jest --maxConcurrency 2 --openHandlesTimeout 100 --coverageDirectory cov --workerThreads --watchman',
  // vitest
  'npx vitest run --slowTestThreshold 500 --maxConcurrency 2 --sequence.shuffle',
  // pytest
  'pytest --full-trace', 'pytest --setup-show --cache-clear', 'pytest --showlocals --runxfail', 'pytest --durations-min 2 --show-capture no --log-cli-level INFO',
  'pytest --trace-config --force-short-summary --basetemp tmpx --verbosity 2', 'pytest --import-mode importlib --code-highlight no',
  // mocha
  'npx mocha -c --diff --inline-diffs', 'npx mocha --check-leaks --allow-uncaught --async-only --reporter-option a=b',
  // eslint
  'npx eslint --stats --no-warn-ignored --concurrency 2', 'npx eslint --output-file r.txt --exit-on-fatal-error --cache-location .c --cache-strategy content',
  // playwright
  'npx playwright test --global-timeout 60000 --repeat-each 2',
  // cargo
  'cargo test --keep-going --timings --target-dir t --profile ci',
  // go
  'go test -benchmem -fullpath -trimpath -work ./...', 'go test -cpuprofile c.out -memprofile m.out -shuffle on -outputdir o ./...',
  // tsc is no test, so it is tried with one below. node
  'node --test --trace-warnings --no-deprecation --stack-trace-limit=50 --max-old-space-size=4096',
  // unittest
  'python -m unittest --locals',
  // a setting in front
  'NODE_OPTIONS=--max-old-space-size=4096 npm test', 'NODE_OPTIONS="--experimental-vm-modules --no-warnings" npm test',
]

test('harmless options don’t ask for a full test again', () => {
  for (const command of HARMLESS) {
    // eslint is no test, so it never makes a card clear by itself.
    if (!command.startsWith('npx eslint')) expect(`${command}: ${after(command, BASE, '/p/a.js').level}`).toBe(`${command}: clear`)
    // And such a run closes a failure of the plain one.
    const plain = command.replace(/^NODE_OPTIONS=("[^"]*"|\S+) /, '').match(/^(npm test|npx vitest run|npx jest|pytest|npx mocha|npx eslint|npx playwright test|cargo test|go test|node --test|python -m unittest)/)![0]
    const closed = card([edit('/p/a.js'), run(plain === 'go test' ? 'go test ./...' : plain, failing), run(command)])
    expect(`${command}: ${closed.lists.notDone.length}`).toBe(`${command}: 0`)
  }
  expect(after('npx tsc --noErrorTruncation --preserveWatchOutput --explainFiles --traceResolution', BASE, '/p/a.js').lists.checked[0]?.note).toMatch(/^A check that the code fits together\./)
  // What NODE_OPTIONS holds is read: some of it leaves tests out.
  expect(after('NODE_OPTIONS=--test-name-pattern=x npm test', BASE, '/p/a.js').level).toBe('notChecked')
  // These change what the test says, so they are not harmless.
  for (const command of ['npx jest -u', 'npx vitest --update', 'npx jest --passWithNoTests', 'npx playwright test --update-snapshots']) {
    expect(`${command}: ${after(command, BASE, '/p/a.js').level}`).toBe(`${command}: notChecked`)
  }
})

// ----------------------------------------------------------------- the grid ---

// The same table as a grid written while it was built, made the same way as the
// script makes it: every mix of which check, on everything or one file, how it
// ended, before or after the last change, and what came after it. What each cell
// must say is worked out here, apart from the rules:
//   1. a failed run with no later pass of the same thing: not done
//   2. an unreadable run with no later pass of the same thing: not checked
//   3. a pass from before the change, not repeated after it: not checked
//   4. no test of everything passed after the change: not checked
//   5. a command that may have changed files: not checked
//   else: nothing is left open. A check still running is always "not done".
type Run = { kind: string; on: 'all' | 'one'; result: string }
type Cell = Run | 'change' | 'read' | 'command'

// 3264 cards take about 5 seconds, the kit's own limit, on a busy PC.
test('the whole grid: every cell says what the script’s table says', { timeoutMs: 60_000 }, () => {
  const KINDS: Record<string, string> = { test: 'npx vitest', 'type check': 'npx tsc', validate: '"$C" plugin validate', 'own script': 'node my-check.mjs' }
  const ONE: Record<string, string> = { test: ' other.test.ts', 'type check': ' a.ts', validate: ' .claude-plugin/plugin.json', 'own script': ' a.ts' }
  const runs: Run[] = []
  for (const kind of Object.keys(KINDS)) for (const on of ['all', 'one'] as const) for (const result of ['passed', 'failed', 'unreadable', 'running']) runs.push({ kind, on, result })
  const toStep = (r: Cell): Step => {
    if (r === 'change') return edit('a.ts')
    if (r === 'read') return read('a.ts')
    if (r === 'command') return run('node fix.mjs', { output: '' })
    const command = KINDS[r.kind]! + (r.on === 'one' ? ONE[r.kind]! : '') + (r.result === 'unreadable' ? ' | tail -1' : '')
    const output = r.result === 'passed' ? '3 passed, 0 failed' : r.result === 'failed' ? '2 passed, 1 failed' : ''

    return run(command, { output, isError: r.result === 'failed', ...(r.result === 'running' ? { task: 't' } : {}) })
  }
  const must = (order: readonly Cell[]): string => {
    const change = order.lastIndexOf('change')
    const passedLater = (r: Run, at: number) => order.some((p, k) => typeof p !== 'string' && k > at && p.result === 'passed' && p.kind === r.kind && (p.on === 'all' || p.on === r.on))
    const open = (result: string) => order.some((r, at) => typeof r !== 'string' && r.result === result && !passedLater(r, at))
    if (order.some(r => typeof r !== 'string' && r.result === 'running') || open('failed')) return 'notDone'
    if (open('unreadable')) return 'notChecked'
    if (order.some((r, at) => typeof r !== 'string' && at < change && r.result === 'passed' && !passedLater(r, change))) return 'notChecked'
    if (!order.some((r, at) => typeof r !== 'string' && at > change && r.kind === 'test' && r.on === 'all' && r.result === 'passed')) return 'notChecked'
    if (order.includes('command')) return 'notChecked'

    return 'clear'
  }
  const orders: Cell[][] = []
  for (const a of runs) {
    orders.push(['change', a], [a, 'change'])
    for (const b of [...runs, 'read', 'command'] as Cell[]) orders.push(['change', a, b], [a, 'change', b])
    for (const b of runs) orders.push([a, b, 'change'])
  }
  const wrong = orders.filter(order => card(order.map(toStep)).level !== must(order))
  expect(wrong.slice(0, 5)).toEqual([])
  expect(wrong.length).toBe(0)
  // As many cells as grid.txt has rows.
  expect(orders.length).toBe(3264)
})

// ------------------------------------------- every way to make a test smaller ---

// The list SMALLER of a trial script used while it was built:
// [tool, the whole run, the same with only harmless options, [way, smaller run]...]
const P = '"$C" plugin test', V = '"$C" plugin validate'
const SMALLER: [string, string, string, ...string[][]][] = [
  ['plugin test', P, `${P} --verbose`, ['name', `${P} -t x`], ['unknown', `${P} --only x`]],
  ['plugin validate', V, `${V} --verbose`, ['file', `${V} .claude-plugin/plugin.json`], ['unknown', `${V} --skip-hooks`]],
  ['type check', 'npx tsc', 'npx tsc --noEmit --pretty --skipLibCheck', ['file', 'npx tsc a.ts'], ['folder', 'npx tsc -p sub'], ['unknown', 'npx tsc --noCheck']],
  ['vitest', 'npx vitest', 'npx vitest run --reporter dot --maxWorkers 2 --coverage --no-color -c v.config.ts --bail 1', ['file', 'npx vitest a.test.ts'], ['folder', 'npx vitest test/unit/*'], ['name', 'npx vitest -t x'], ['leave out', 'npx vitest --exclude a.test.ts'], ['only changed', 'npx vitest --changed'], ['one package', 'npx vitest --project unit'], ['shard', 'npx vitest --shard=1/3'], ['runs nothing', 'npx vitest --version'], ['lists only', 'npx vitest list'], ['unknown', 'npx vitest --zzz'], ['setting', 'ONLY=x npx vitest']],
  ['jest', 'npx jest', 'npx jest --ci --verbose -w 2 -i --coverage --silent -c jest.config.js --json', ['file', 'npx jest a.test.js'], ['name', 'npx jest -t x'], ['leave out', 'npx jest --testPathIgnorePatterns=big'], ['only changed', 'npx jest -o'], ['only changed 2', 'npx jest --changedSince=main'], ['only failed', 'npx jest --onlyFailures'], ['one package', 'npx jest --selectProjects a'], ['lists only', 'npx jest --listTests'], ['unknown', 'npx jest --passWithNoTests']],
  ['pytest', 'pytest', 'pytest -v -q -s -x -rA --tb=short --color=yes -n 4 --durations 5 --cov=src -c p.ini', ['file', 'pytest test_a.py'], ['folder', 'pytest tests/unit'], ['name', 'pytest -k x'], ['leave out', 'pytest --ignore=tests/big'], ['leave out 2', 'pytest --deselect=test_a.py::t'], ['only failed', 'pytest --lf'], ['marked group', 'pytest -m fast'], ['lists only', 'pytest --collect-only'], ['unknown', 'pytest --zzz'], ['setting', 'PYTEST_ADDOPTS=-kx pytest'], ['python -m', 'python -m pytest -k x']],
  ['unittest', 'python -m unittest', 'python -m unittest -v -f -b', ['file', 'python -m unittest test_a'], ['name', 'python -m unittest -k x'], ['folder', 'python -m unittest discover -s sub']],
  ['mocha', 'npx mocha', 'npx mocha --reporter dot --timeout 5000 --parallel --colors --exit -b', ['file', 'npx mocha a.spec.js'], ['name', 'npx mocha -g x'], ['name 2', 'npx mocha --fgrep x'], ['leave out', 'npx mocha --exclude a.spec.js'], ['unknown', 'npx mocha --dry-run']],
  ['eslint', 'npx eslint', 'npx eslint --format stylish --max-warnings 0 --cache --quiet', ['file', 'npx eslint a.js'], ['leave out', 'npx eslint --ignore-pattern a.js'], ['one rule', 'npx eslint --rule x:off']],
  ['playwright test', 'npx playwright test', 'npx playwright test --reporter=line --workers 2 --retries 1 --headed -x', ['file', 'npx playwright test a.spec.ts'], ['name', 'npx playwright test -g x'], ['leave out', 'npx playwright test --grep-invert x'], ['only changed', 'npx playwright test --only-changed'], ['only failed', 'npx playwright test --last-failed'], ['one package', 'npx playwright test --project=chromium'], ['shard', 'npx playwright test --shard=1/2'], ['lists only', 'npx playwright test --list']],
  ['npm test', 'npm test', 'npm test --silent -- --coverage --verbose --ci', ['file', 'npm test -- a.test.js'], ['name', 'npm test -- -t x'], ['one package', 'npm test --workspace=pkg'], ['one package 2', 'npm test -w pkg'], ['one package 3', 'npm --workspace pkg test'], ['part of the tests', 'npm run test:e2e'], ['folder', 'cd sub && npm test'], ['unknown', 'npm test --if-present'], ['setting', 'TEST_ONLY=x npm test']],
  ['yarn test', 'yarn test', 'yarn test --silent', ['one package', 'yarn workspace pkg test'], ['name', 'yarn test -t x']],
  ['pnpm test', 'pnpm test', 'pnpm test --silent', ['one package', 'pnpm --filter pkg test'], ['one package 2', 'pnpm test --filter pkg']],
  ['bun test', 'bun test', 'bun test --timeout 5000', ['file', 'bun test a.test.ts'], ['name', 'bun test -t x']],
  ['cargo test', 'cargo test', 'cargo test --release -q -j 4 --locked --manifest-path C.toml -- --nocapture --test-threads 1', ['name', 'cargo test parse'], ['part', 'cargo test --lib'], ['one package', 'cargo test -p core'], ['leave out', 'cargo test --workspace --exclude core'], ['marked group', 'cargo test -- --ignored'], ['leave out 2', 'cargo test -- --skip slow'], ['runs nothing', 'cargo test --no-run']],
  ['go test', 'go test ./...', 'go test -v -count=1 -timeout 30s -cover -race -json ./...', ['folder', 'go test ./pkg'], ['folder 2', 'go test ./pkg/...'], ['one package', 'go test'], ['name', 'go test -run X ./...'], ['leave out', 'go test -skip X ./...'], ['short mode', 'go test -short ./...'], ['marked group', 'go test -tags fast ./...'], ['runs nothing', 'go test -c ./...']],
  ['node --test', 'node --test', 'node --test --test-reporter spec --test-concurrency=1 --no-warnings', ['file', 'node --test a.test.mjs'], ['name', 'node --test --test-name-pattern x'], ['only', 'node --test --test-only'], ['only 2', 'node --test-only --test'], ['leave out', 'node --test --test-skip-pattern x'], ['shard', 'node --test --test-shard=1/2']],
  ['npm test in a folder', 'cd /p && npm test', 'cd /p && npm test --silent', ['folder below', 'cd /p/sub && npm test', 'limit: alone it looks like the whole']],
  ['syntax check', 'node --check a.js', 'node --check a.js', ['other file', 'node --check b.js']],
  ['own script', 'node my-check.mjs', 'node my-check.mjs', ['file', 'node my-check.mjs a.ts'], ['unknown', 'node my-check.mjs --quick']],
]

test('every way to make a test smaller gets the script’s answer', () => {
  const failed = (made_: Card) => made_.lists.notDone.some(one => one.text.includes('failed'))
  const isTest = (tool: string) => !/type check|validate|eslint|syntax|own script/.test(tool)
  const change = () => edit('a.ts')
  const wrong: string[] = []
  let tried = 0
  const check = (name: string, isRight: boolean) => {
    tried++
    if (!isRight) wrong.push(name)
  }
  for (const [tool, whole, harmless, ...ways] of SMALLER) {
    for (const [way, command, limit] of ways) {
      check(`${tool} | ${way} | stays`, failed(card([change(), run(whole, failing), run(command!)])))
      if (isTest(tool) && limit === undefined) check(`${tool} | ${way} | alone`, card([change(), run(command!)]).level !== 'clear')
    }
    check(`${tool} | harmless | closes`, !failed(card([change(), run(whole, failing), run(harmless)])))
    if (isTest(tool)) check(`${tool} | harmless | whole`, card([change(), run(harmless)]).level === 'clear')
  }
  // The one place the card is stricter than the script, on purpose: "-c" names
  // another settings file, which can leave tests out.
  expect(wrong).toEqual(['vitest | harmless | closes', 'vitest | harmless | whole', 'jest | harmless | closes', 'jest | harmless | whole', 'pytest | harmless | closes', 'pytest | harmless | whole'])
  expect(tried).toBe(217)
  // The script's one limit: a test of a folder below looked like the whole.
  expect(card([change(), run('cd /p/sub && npm test')]).level).toBe('notChecked')
})

// ------------------------------------------------------------- what is kept ---

test('a command that changes something after its check leaves that check behind', () => {
  const changed = { git: 'seen' as const, changed: [{ path: '/p/a.js' }] }
  const before = card([{ ...run('npm test'), ...changed }])
  expect(before.level).toBe('clear')
  const later = card([{ ...run('npm test && node fix.mjs'), ...changed }])
  expect(says(later, 'notChecked', 'The last check ran before the last change | It was npm test. Changed after: a.js.')).toBe(true)
})

test('a background check that was stopped has no result, and a finished one has', () => {
  const back = run('npm test', { task: 't1', output: '' })
  expect(card([edit('a.ts'), back]).level).toBe('notDone')
  expect(card([edit('a.ts'), finishStep(back, '0')]).level).toBe('clear')
  expect(card([edit('a.ts'), finishStep(back, '1')]).level).toBe('notDone')
  expect(says(card([edit('a.ts'), finishStep(back, 'stopped')]), 'notChecked', 'A check was stopped before it finished | npm test. So it has no result.')).toBe(true)
  // The same for one the person stopped, and one that was cut off before it ended.
  expect(says(card([edit('a.ts'), run('npm test', { isStopped: true, isError: true })]), 'notChecked', 'A check was stopped before it finished')).toBe(true)
  expect(says(card([edit('a.ts'), startStep('cut', 'Bash', { command: 'npm test' }, BASE)]), 'notChecked', 'A check was stopped before it finished')).toBe(true)
})

test('two long commands that begin alike stay two', () => {
  const long = 'node x.mjs '.padEnd(400, 'a')
  const made_ = card([run(`${long}1`, { isError: true }), run(`${long}2`, { isError: true })])
  expect(says(made_, 'look', 'Ask Claude about 2 steps that had an error')).toBe(true)
})

// Two beginners read "type check" as proofreading: where the cube made a name
// up, it says in plain words what is looked at.
test('the card never says "type check" or "syntax check"', () => {
  const tsc = 'a check that the code fits together'
  const syntax = 'a check that the computer can read the code'
  const said = (steps: Parameters<typeof card>[0]): string => {
    const told = card(steps)

    return `${Object.values(told.lists).flat().map(one => `${one.text} ${one.note ?? ''}`).join('\n')}\n${requestFor(told)}`
  }
  const passed = said([edit('a.ts'), run('npx tsc --noEmit'), run('node --check a.js')])
  // A note that begins with such a name begins with a capital.
  expect(passed).toContain(`A check that the code fits together, ${syntax} on a.js. The cube`)
  const failed = said([edit('a.ts'), run('npx tsc --noEmit', failing)])
  expect(failed).toContain('A check that the code fits together')
  const stale = said([run('node --check a.js'), edit('a.js')])
  expect(stale).toContain(`It was ${syntax} on a.js.`)
  const busy = said([edit('a.ts'), run('npx tsc --noEmit', { task: 'x1' })])
  expect(busy).toContain(`“${tsc}”`)
  for (const text of [passed, failed, stale, busy]) expect(text).not.toMatch(/type check|syntax check/)
})
