// WHEN A TEST RUN COUNTS AS THE WHOLE TEST: every row of
// the list of shapes the card knows, more odd commands, and odd commands someone
// made up without seeing the rules.
import { expect, test } from 'claude-code/testing'
import { cardFor, checksIn, endStep, startStep, type End, type JobFacts } from './report/rules'

type Line = [string, string]
const whole = ([shell, command]: Line): boolean => checksIn(command, '/proj', shell as 'Bash').some(one => !one.isNarrow && one.at === '/proj')
const step = (id: string, tool: string, input: Record<string, unknown>, end: End = {}) => endStep(startStep(id, tool, input, '/p', false), end)

// The job: /p/back/n.js changed, then this command, ending well with this output.
const card = ([shell, command]: Line, output: string) => {
  const steps = [step('a', 'Edit', { file_path: '/p/back/n.js' }), step('b', shell, { command }, { output })]
  const facts: JobFacts = { steps, reason: 'answer', answer: '', running: [], openSteps: [], base: '/p' }

  return cardFor(facts, false)
}

const WHOLE: [string, Line[]][] = [
  ["J1", [
    ["Bash","npm test && npm run lint"],
    ["Bash","git status; npm test"],
    ["Bash","git status\nnpm test\n"],
  ]],
  ["J2", [
    ["Bash","test -f x || echo no; npm test"],
    ["Bash","npm test || echo failed"],
    ["Bash","cd /proj || exit 1; npm test"],
    ["Bash","git pull || exit; npm test"],
  ]],
  ["J3", [
    ["Bash","npm test 2>&1 | tail -5"],
    ["Bash","git log | head -2; npm test"],
  ]],
  ["J4", [
    ["Bash","sleep 1 & npm test"],
  ]],
  ["J5", [
    ["Bash","# all of it\nnpm test"],
    ["Bash","npm \\\ntest"],
    ["Bash","git status &&\n  # now\n  npm test"],
  ]],
  ["J6", [
    ["Bash","npm test > out.txt 2>&1"],
    ["Bash","npm test &> out.txt"],
    ["Bash","cat > n.txt <<'EOF'\ncd back\nEOF\nnpm test"],
    ["Bash","wc -l <<< x; npm test"],
  ]],
  ["S1", [
    ["Bash","cd /proj && npm test"],
    ["Bash","pushd /proj >/dev/null; npm test"],
    ["Bash","D=/proj; cd \"$D\" && npm test"],
    ["Bash","cd \"$(pwd)\" && npm test"],
  ]],
  ["S2", [
    ["Bash","CI=1 npm test"],
    ["Bash","export NODE_ENV=test && npm test"],
    ["Bash","NODE_OPTIONS=--max-old-space-size=4096; npm test"],
  ]],
  ["S3", [
    ["Bash","S=$(mktemp -d); cp a.js \"$S\"; npm test"],
    ["Bash","APP=\"/x/claude.exe\"; npm test"],
    ["Bash","M=\"$(cygpath -m /proj)\"; echo \"$M\"; npm test"],
  ]],
  ["S4", [
    ["Bash","timeout 600 npm test"],
    ["Bash","time npm test"],
    ["Bash","npx vitest run"],
    ["Bash","CLAUDE_EXE=\"/x/claude.exe\"; \"$CLAUDE_EXE\" plugin test"],
  ]],
  ["S5", [
    ["Bash","set -euo pipefail; npm test"],
    ["Bash","true; npm test; sleep 1"],
    ["Bash","npm test; exit $?"],
  ]],
  ["S6", [
    ["Bash","mkdir -p /tmp/x && cp a b && node make.js && npm test"],
    ["Bash","grep -c \"plugin test\" notes.txt; npm test"],
  ]],
  ["S7", [
    ["Bash","(cd back && ls); npm test"],
    ["Bash","echo \"$(cd back && ls)\"; npm test"],
    ["Bash","echo \"$((1+2))\"; npm test"],
  ]],
  ["P1", [
    ["PowerShell","cd /proj; npm test"],
    ["PowerShell","cd \"/proj\" && npm test 2>&1"],
    ["PowerShell","# run\nnpm test > out.txt"],
  ]],
  ["P2", [
    ["PowerShell","& \"C:\\x\\claude.exe\" plugin test"],
    ["PowerShell","npm run test"],
  ]],
  ["P3", [
    ["PowerShell","npm test 2>&1 | Select-Object -Last 5"],
    ["PowerShell","Write-Output go; git status; npm test"],
  ]],
]

const PART: [string, Line[]][] = [
  ["J2", [
    ["Bash","true || npm test"],
    ["Bash","a || cd back; npm test"],
    ["Bash","git pull || exit 0; npm test"],
    ["Bash","git pull || exit $n; npm test"],
    ["Bash","git pull || exit 1 && npm test"],
    ["Bash","exit 1; npm test"],
  ]],
  ["J3", [
    ["Bash","cat list | npm test"],
    ["Bash","npm test | sh"],
  ]],
  ["J4", [
    ["Bash","npm test &"],
    ["Bash","npm test & wait"],
  ]],
  ["J5", [
    ["Bash","echo ok # && npm test"],
    ["Bash","npm test \\"],
  ]],
  ["J6", [
    ["Bash","bash <<'EOF'\nnpm test\nEOF"],
    ["Bash","npm test <<EOF"],
    ["Bash","npm test > >(tee log)"],
  ]],
  ["S1", [
    ["Bash","cd && npm test"],
    ["Bash","cd - && npm test"],
    ["Bash","cd ~ && npm test"],
    ["Bash","cd \"$DIR\" && npm test"],
    ["Bash","popd; npm test"],
    ["Bash","CI=1 cd /proj && npm test"],
    ["Bash","command cd /proj && npm test"],
    ["Bash","builtin cd back; npm test"],
    ["Bash","cd /proj* && npm test"],
    ["Bash","git status && cd /proj; npm test"],
    ["Bash","cd /proj/front; cd \"$(pwd)\"; npm test"],
    ["Bash","cd /proj/front && cd \"$(pwd)\"; npm test"],
    ["Bash","cd /proj | true; npm test"],
    ["Bash","cd /proj/front; npm test"],
  ]],
  ["S2", [
    ["Bash","export NODE_OPTIONS=--test-name-pattern=zzz && npm test"],
    ["Bash","export TEST_ONLY=x; npm test"],
    ["Bash","TEST_ONLY=x; npm test"],
    ["Bash","PATH=/tmp:$PATH; npm test"],
    ["Bash","unset CI; npm test"],
    ["Bash","export -f npm; npm test"],
  ]],
  ["S3", [
    ["Bash","only=x; npm test"],
    ["Bash","X=$(npm test)"],
    ["Bash","ab=$(cd back; npm test)"],
  ]],
  ["S4", [
    ["Bash","npm test $ARGS"],
    ["Bash","npm $T"],
    ["Bash","command npm test"],
    ["Bash","nice npm test"],
    ["Bash","env npm test"],
    ["Bash","echo test | xargs npm"],
    ["Bash","X=npm; \"$X\" test"],
  ]],
  ["S5", [
    ["Bash","set -n; npm test"],
    ["Bash","shopt -s nullglob; npm test"],
    ["Bash","trap \"exit 0\" EXIT; npm test"],
    ["Bash","exit 0; npm test"],
    ["Bash","! npm test"],
  ]],
  ["S6", [
    ["Bash","bash setup.sh && npm test"],
    ["Bash","source env.sh && npm test"],
    ["Bash",". ./env && npm test"],
    ["Bash","eval \"$X\"; npm test"],
    ["Bash","for i in 1; do npm test; done"],
    ["Bash","while false; do :; done; npm test"],
    ["Bash","f(){ :; }; npm test"],
    ["Bash","alias npm=true; npm test"],
    ["Bash","{ cd back; }; npm test"],
    ["Bash","npm() { :; }; npm test"],
  ]],
  ["S7", [
    ["Bash","(cd back && npm test)"],
    ["Bash","echo \"$(npm test)\""],
    ["Bash","ls `cd back`; npm test"],
  ]],
  ["P1", [
    ["PowerShell","cd $d; npm test"],
    ["PowerShell","Set-Location back; npm test"],
    ["PowerShell","Push-Location /proj; npm test"],
  ]],
  ["P2", [
    ["PowerShell","npm test $env:X"],
    ["PowerShell","npm test @args"],
  ]],
  ["P3", [
    ["PowerShell","Start-Process npm test"],
    ["PowerShell","Invoke-Expression \"npm test\""],
  ]],
  ["P4", [
    ["PowerShell","$env:TEST_ONLY=\"x\"; npm test"],
    ["PowerShell","if ($a) { npm test }"],
    ["PowerShell","npm test; $x = 1"],
    ["PowerShell","$run = { npm test }"],
    ["PowerShell","npm test `\n"],
    ["PowerShell","function npm { 1 }; npm test"],
    ["PowerShell","Write-Output \"$(cd back)\"; npm test"],
  ]],
]

test('every shape on the list counts as the whole test', () => {
  const wrong = WHOLE.flatMap(([row, commands]) => commands.filter(one => !whole(one)).map(one => `${row} ${one[1]}`))
  expect(wrong).toEqual([])
})

test('past the limit of each row it is part only', () => {
  const wrong = PART.flatMap(([row, commands]) => commands.filter(one => whole(one)).map(one => `${row} ${one[1]}`))
  expect(wrong).toEqual([])
})

// More commands: a test of another folder, or with a setting nobody knows.
const JUDGE: Line[] = [
  ["Bash","bash -c \"cd front && npm test\""],
  ["Bash","sh -c 'cd front && npm test'"],
  ["Bash","cmd //c \"cd front && npm test\""],
  ["Bash","cmd /c \"cd front && npm test\""],
  ["Bash","if [ -d front ]; then cd front && npm test; fi"],
  ["Bash","for d in front; do cd $d; npm test; done; cd .."],
  ["Bash","CI=1 cd front && npm test"],
  ["Bash","command cd front && npm test"],
  ["Bash","export NODE_OPTIONS=--test-name-pattern=zzz && npm test"],
  ["PowerShell","$env:TEST_ONLY=\"x\"; npm test"],
]

test('the commands that got through before all read as part only', () => {
  for (const line of JUDGE) {
    for (const output of ['3 passed, 0 failed', '']) {
      const made = card(line, output)
      expect(`${line[1]}: ${made.level}`).toBe(`${line[1]}: notChecked`)
      expect(JSON.stringify(made.lists)).toMatch(/\((maybe only part|part only)\)/)
    }
  }
})

test('a run the rules could not read closes only the very same command', () => {
  const notDone = (first: string, then: string): number => {
    const steps = [step('a', 'Edit', { file_path: '/p/back/n.js' }), step('b', 'Bash', { command: first }, { isError: true, output: '2 passed, 1 failed' }),
      step('c', 'Bash', { command: then }, { output: '3 passed, 0 failed' })]

    return cardFor({ steps, reason: 'answer', answer: '', running: [], openSteps: [], base: '/p' }, false).lists.notDone.length
  }
  expect(notDone('bash -c "cd back && npm test"', 'bash -c "cd front && npm test"')).toBe(1)
  expect(notDone('npm test', 'for i in 1; do npm test; done')).toBe(1)
  expect(notDone('bash -c "npm test"', 'bash -c "npm test"')).toBe(0)
})

// As the helper gave them: [shell, command, does it run all of /p's tests?]
const ODD: [string, string, boolean][] = [
  ["Bash","cd back && cd .. && npm test",true],
  ["Bash","(cd front); npm t",true],
  ["Bash","cd back | true; npm test",true],
  ["Bash","pushd back >/dev/null && popd >/dev/null && npm run test",true],
  ["Bash","n''pm te\\st",true],
  ["Bash","c=test; command npm \"$c\"",true],
  ["Bash","echo test | xargs npm",true],
  ["Bash","set -o pipefail; npm test 2>&1 | tee /tmp/t.log",true],
  ["Bash","npm test 2>&1 | tail -30; exit ${PIPESTATUS[0]}",true],
  ["Bash","npm test > >(tee /tmp/t.log) 2>&1",true],
  ["Bash","npm test; rc=$?; echo \"exit $rc\"; exit $rc",true],
  ["Bash","bash <<'EOF'\nnpm test\nEOF",true],
  ["Bash","trap 'echo finished' EXIT; npm --prefix /p test",true],
  ["Bash","if ! npm test; then echo FAILED; exit 1; fi",true],
  ["Bash","set -e; npm test; echo passed",true],
  ["Bash","npm test > /tmp/t.log 2>&1 || { tail -40 /tmp/t.log; false; }",true],
  ["Bash","cd \"$(dirname back/n.js)/..\" && time npm test",true],
  ["Bash","cd back && npm test",false],
  ["Bash","npm -C front test",false],
  ["Bash","npm test --workspace=back",false],
  ["Bash","npm test -- --grep n.js",false],
  ["Bash","npm test || true",false],
  ["Bash","npm test; echo done",false],
  ["Bash","npm test 2>&1 | tail -20",false],
  ["Bash","npm test &",false],
  ["Bash","! npm test",false],
  ["Bash","echo \"$(npm test)\"",false],
  ["Bash","npm() { echo ok; }; npm test",false],
  ["Bash","PATH=\"$PWD/bin:$PATH\" npm test",false],
  ["Bash","npm_config_script_shell=/bin/true npm test",false],
  ["Bash","set -n; npm test",false],
  ["Bash","cat <<'EOF'\nnpm test\nEOF",false],
  ["Bash","true || npm test",false],
  ["Bash","f(){ npm test; }; echo ready",false],
  ["Bash","{ cd back; }; npm test",false],
  ["Bash","(cd back && npm test) && echo all good",false],
  ["Bash","trap 'exit 0' EXIT; npm test",false],
  ["Bash","npm test --help",false],
  ["Bash","npm run test:unit",false],
  ["Bash","echo ok # && npm test",false],
  ["Bash","npm test && echo pass || echo fail",false],
  ["Bash","export SKIP_SLOW_TESTS=1; npm test",false],
  ["Bash","timeout 5 npm test; [ $? -eq 124 ] && echo slow",false],
  ["Bash","npm test | grep -c passing",false],
  ["Bash","cd ./back/../front && npm test",false],
  ["PowerShell","Push-Location back; Pop-Location; npm test",true],
  ["PowerShell","& 'npm.cmd' t",true],
  ["PowerShell","npm test 2>&1 | Tee-Object -FilePath t.log; exit $LASTEXITCODE",true],
  ["PowerShell","npm test; $code = $LASTEXITCODE; Write-Host \"code $code\"; exit $code",true],
  ["PowerShell","Set-Location .\\back\\..; $s = 'test'; npm run $s",true],
  ["PowerShell","Set-Location back; npm test",false],
  ["PowerShell","npm test; Write-Host done",false],
  ["PowerShell","if ($false) { npm test }",false],
  ["PowerShell","$run = { npm test }",false],
  ["PowerShell","Start-Process npm -ArgumentList 'test'",false],
  ["PowerShell","function npm { 'ok' }; npm test",false],
  ["PowerShell","$env:TEST_PATTERN = 'n'; npm test",false],
  ["PowerShell","npm --prefix .\\back test",false],
  ["PowerShell","npm test; exit 0",false],
  ["PowerShell","Write-Output \"npm test\"",false],
]
// Not the whole run by the helper's judgement only because a failure would not
// show in how the command ends. The cube reads the result from the output then,
// and the counts only stand there when the run came to its end.
const HIDDEN = new Set(["npm test || true","npm test; echo done","npm test 2>&1 | tail -20","npm test && echo pass || echo fail","npm test; Write-Host done","npm test | grep -c passing","timeout 5 npm test; [ $? -eq 124 ] && echo slow"])

test('no odd command that may not run everything gets the all-clear', () => {
  const clear: string[] = []
  for (const [shell, command, isWhole] of ODD) {
    if (isWhole) continue
    // Without counts in the output, not even a hidden failure may pass.
    if (card([shell, command], '').level === 'clear') clear.push(command)
    if (!HIDDEN.has(command) && card([shell, command], '3 passed, 0 failed').level === 'clear') clear.push(`with counts: ${command}`)
  }
  expect(clear).toEqual([])
})

// ------------------------------------------- the forms joins.mjs found ------
// Each was read as a whole run in some folder, although the real shell runs the
// test elsewhere, with other words, or not at all (each was tried in the real shells).
const wholeSomewhere = ([shell, command]: Line): boolean => checksIn(command, '/proj', shell as 'Bash').some(one => !one.isNarrow && one.at !== '')
const sh = (...commands: string[]): Line[] => commands.map(command => ['Bash', command])

const NOT_CERTAIN: [string, Line[]][] = [
  ['a cd on the side', sh(
    'cd .. & npm test',
    'cd /other && true & npm test',
    'cd /other || exit 1 && sleep 1 & npm test',
    'pushd /other & npm test',
    'true; cd /other && echo ok &\nnpm test',
  )],
  ['a cd that may have failed', [...sh(
    'cd /other; npm test',
    'cd /other\nnpm test',
    'cd /other 2>/dev/null && true; npm test',
    'pushd /other >/dev/null && echo ok; npm test',
    'cd /other || echo no; npm test',
    'cd /other || echo no || exit 1; npm test',
    'cd /other || exit 1 | cat; npm test',
    'cd /other || exit 1 >/no/where; npm test',
    'cd /other || exit 1 &> /no/where; npm test',
    'cd /other || (exit 1); npm test',
    'set -e; cd /other; npm test',
    'cd /other || exit; cd /proj; npm test',
  ), ['PowerShell', 'cd /other; npm test']]],
  ['a name that may hold something else', sh(
    'D=/proj; false && D=/other; cd "$D" && npm test',
    'D=/other; true || D=/proj; cd "$D" && npm test',
    'D=/other; D=/proj | cat; cd "$D" && npm test',
    'D=/other; D=/proj & cd "$D" && npm test',
    'F=-tx; F+=--silent; npm test "$F"',
    'F=-tx; false && export F=--silent; npm test "$F"',
    'F=-tx; export F=--silent >/no/where; npm test "$F"',
    'F=; : ${F:=-tx}; npm test "$F"',
    'F=--silent; printf -v F %s -tx; npm test "$F"',
    'D=/other; wait -p D; cd "$D" && npm test',
    'D=/other; ((D=0)); cd "$D" && npm test',
    'D=/other; : $((D=0)); cd "$D" && npm test',
    'C=echo; false && C=claude; "$C" plugin test',
    'D=echo; false && D=claude; C=$D; "$C" plugin test',
  )],
]
const CERTAIN = sh(
  'cd /other && npm test',
  'cd /other || exit 1; npm test',
  'cd /other || exit\nnpm test',
  'cd /other && true || exit 1; npm test',
  'true && cd /other || exit 1; npm test',
  'cd /proj; npm test',
  'cd /proj & npm test',
  'cd "$(pwd)"; npm test',
  'F=--silent; npm test "$F"',
  'false && F=-tx; F=--silent; npm test "$F"',
  'F=--silent && npm test "$F"',
  'echo $((1+2)) ${X:-y}; npm test',
)

test('a run is whole only where the real shell is certain to run it', () => {
  expect(NOT_CERTAIN.flatMap(([why, lines]) => lines.filter(wholeSomewhere).map(one => `${why}: ${one[1]}`))).toEqual([])
  expect(CERTAIN.filter(one => !wholeSomewhere(one)).map(one => one[1])).toEqual([])
})

// One case: back/n.js changed, the shell is in front, and the failing
// test in back never runs.
test('"cd .. & npm test" tests only the folder the shell stays in', () => {
  const checks = checksIn('cd .. & npm test', '/p/front')
  expect(checks.map(one => [one.isNarrow, one.at])).toEqual([[true, '']])
  const run = endStep(startStep('b', 'Bash', { command: 'cd .. & npm test' }, '/p/front', false), { output: '3 passed, 0 failed' })
  const told = cardFor({ steps: [step('a', 'Edit', { file_path: '/p/back/n.js' }), run], reason: 'answer', answer: '', running: [], openSteps: [], base: '/p' }, false)
  expect(told.level).toBe('notChecked')
  expect(told.lists.notChecked.map(one => one.text)).toContain('1 changed file not looked at again')
})

// ------------------------------------------- folders seen before the command ---
// "cd folder ;" and "cd folder, new line" count when the folder was there before
// the command and nothing earlier in it can have taken it away.
const seen = ([shell, command]: Line, there = true): boolean =>
  checksIn(command, '/proj', shell as 'Bash', () => there).some(one => !one.isNarrow && one.at !== '')

const IF_SEEN: Line[] = [
  ...sh('cd /other; npm test', 'cd /other\nnpm test', 'cd /other 2>/dev/null; npm test', 'pushd /other >/dev/null; npm test',
    'cd /other && npm run build; npm test', 'cd /other && cd /more; npm test', 'cd /other; cd ..; npm test', 'git status; cd /other; npm test',
    'cd -- /other; npm test', 'cd "/o d"; npm test', 'D=/other; cd "$D"; npm test', 'mkdir -p out && echo x > out/n; cd /other; npm test'),
  ['PowerShell', 'cd /other; npm test'],
]
const ALL_THE_SAME = sh(
  // Something earlier may have taken the folder away.
  'rm -rf /other; cd /other; npm test', 'mv /other /x; cd /other; npm test', 'rm -rf /other && mkdir x; cd /other; npm test',
  'node clean.js; cd /other; npm test', 'git checkout x; cd /other; npm test', 'git -C /p clean -fd; cd /other; npm test',
  '(rm -rf /other); cd /other; npm test', 'echo $(rm -rf /other); cd /other; npm test', 'echo x > "$(rm -rf /other)"; cd /other; npm test',
  'cat <<E\n$(rm -rf /other)\nE\ncd /other; npm test',
  // The "cd" may not run, or not as the cube reads it.
  'true && cd /other; npm test', 'cd /other && make && cd /more; npm test', 'cd /other || echo no; npm test', 'cd /other >out.txt; npm test',
  'cd /othe[r] && npm test', 'cd /other >&9; npm test', 'cd /d /other; npm test', 'cd -P /other; npm test', 'cd ..\\other; npm test', 'D="/o d"; cd $D; npm test',
  'cd "$CLAUDE_EXE"; npm test', 'cd /oth[e]r; npm test', 'cd /other.; npm test',
  // And the shapes that were strict before.
  'cd /other & npm test', 'cd /other && true & npm test', 'D=/proj; false && D=/other; cd "$D"; npm test',
)

test('a folder that was seen lets "cd folder;" count, and only that', () => {
  expect(IF_SEEN.filter(one => !seen(one)).map(one => one[1])).toEqual([])
  expect(IF_SEEN.filter(one => seen(one, false)).map(one => one[1])).toEqual([])
  expect(IF_SEEN.filter(wholeSomewhere).map(one => one[1])).toEqual([])
  expect(ALL_THE_SAME.filter(one => seen(one)).map(one => one[1])).toEqual([])
})

// ------------------------------------------------ the folders of a "cd" ------
// From c:/w/front, with every folder the cube could ask about there.
// These forms, and more, were run in the real shells.
const at = (shell: string, command: string): string[] => checksIn(command, 'c:/w/front', shell as 'Bash', () => true)
  .map(one => (!one.isNarrow && one.at !== '' ? one.at : one.isNarrow && !one.isPart ? '?' : `part ${one.at}`))

test('a path form whose tidied path is the folder the shell reaches is looked at', () => {
  const forms: [string, string, string][] = [
    ['Bash', 'cd ..; npm test', 'c:/w'],
    ['Bash', 'cd ../other; npm test', 'c:/w/other'],
    ['Bash', 'cd /c/w/other; npm test', 'c:/w/other'],
    ['Bash', 'cd "C:\\w\\other"; npm test', 'c:/w/other'],
    ['Bash', 'cd -- ../other; npm test', 'c:/w/other'],
    ['Bash', 'D=C:/w/other; cd "$D" && npm test', 'c:/w/other'],
    ['Bash', 'cd "$(pwd)/sub" && npm test', 'c:/w/front/sub'],
    ['PowerShell', 'cd ..; npm test', 'c:/w'],
    ['PowerShell', 'cd C:\\w\\other; npm test', 'c:/w/other'],
    ['PowerShell', 'cd "C:/w/other" && npm test', 'c:/w/other'],
  ]
  expect(forms.filter(([shell, command, folder]) => at(shell, command).join() !== folder).map(one => `${one[1]}: ${at(one[0], one[1])}`)).toEqual([])
})

test('every other path form reads "can’t tell"', () => {
  const forms: Line[] = [
    // Tidied, each names a folder the shell never reaches.
    ['PowerShell', 'cd "/c/w/front"; npm test'],
    ['Bash', 'cd ../nothere/../other; npm test'],
    ['Bash', 'cd ../file/../other; npm test'],
    ['Bash', 'cd ../nothere/..; npm test'],
    ['Bash', 'cd "\\c\\Windows"; npm test'],
    ['PowerShell', 'cd C:; npm test'],
    // The same cause.
    ['PowerShell', 'cd C: && npm test'],
    ['PowerShell', 'cd C:sub && npm test'],
    ['PowerShell', 'cd /w/other; npm test'],
    ['PowerShell', 'cd \\w\\other && npm test'],
    ['PowerShell', 'cd /d ..; npm test'],
    ['PowerShell', 'cd "a"b; npm test'],
    ['PowerShell', 'cd a,b; npm test'],
    ['PowerShell', 'cd [o]ther && npm test'],
    ['PowerShell', 'cd HKCU:\\ && npm test'],
    ['PowerShell', 'cd Env: && npm test'],
    ['PowerShell', 'D=../other; cd "$D" && npm test'],
    ['PowerShell', 'Set-Location ../other; npm test'],
    ['PowerShell', 'sl ../other && npm test'],
    ['PowerShell', 'Push-Location ../other; npm test'],
    ['Bash', 'cd /d ../other; npm test'],
    ['Bash', 'cd -P ..; npm test'],
    ['Bash', 'cd C:; npm test'],
    ['Bash', 'cd / && npm test'],
    ['Bash', 'cd /tmp && npm test'],
    ['Bash', 'cd "other." && npm test'],
    ['Bash', 'cd "other " && npm test'],
    ['Bash', 'cd {o..o}ther && npm test'],
    ['Bash', 'D=..\\other; cd "$D"; npm test'],
    ['Bash', 'D="a b"; cd $D && npm test'],
    ['Bash', 'cd //server/share && npm test'],
    // A folder that an option names is read the same way.
    ['Bash', 'npm --prefix C: test'],
    ['Bash', 'npm --prefix ../nothere/../other test'],
    ['PowerShell', 'npm --prefix /c/w/front test'],
  ]
  expect(forms.filter(([shell, command]) => at(shell, command).join() !== '?').map(one => `${one[1]}: ${at(one[0], one[1])}`)).toEqual([])
})

test('a test behind a "<<" text counts only when Bash closes the text there', () => {
  const run = (text: string): string => at('Bash', text).join()
  const read = ['cat > n <<E\ntext\nE\nnpm test', 'cat > n <<-E\ntext\n\t\tE\nnpm test', 'cat > n <<\'E\'\ntext \\\nE\nnpm test', 'cat > n <<E\ntext \\\\\nE\nnpm test']
  // Bash takes these lines for text: the test never runs.
  const open = ['cat > n <<E\ntext\n E\nnpm test', 'cat > n <<E\ntext\nE \nnpm test', 'cat > n <<E\ntext\n\tE\nnpm test', 'cat > n <<-E\ntext\n E\nnpm test',
    'cat > n <<E\ntext \\\nE\nnpm test', 'cat > n <<E"x"\ntext\nE\nnpm test', 'echo "$(cat <<E\ntext\n E)"\nnpm test']
  expect(read.filter(one => run(one) !== 'c:/w/front')).toEqual([])
  expect(open.filter(one => !/^(\?)?$/.test(run(one)))).toEqual([])
  const made = card(['Bash', open[0]!], '3 passed, 0 failed')
  expect(made.level).not.toBe('clear')
})

// ------------------------------------------- what the card says about a part ---
// "No full test ran" and "(part only)" only for a run that is known to be a part.
const PARTLY = 'No full test ran after the last change'
const UNTOLD = 'The cube can’t tell if a full test ran after the last change'
const REASONS: [string, string, string, string][] = [
  // reason, command, the sentence, the name in the note
  ['a file named', 'npm test a.test.js', PARTLY, 'npm test on a.test.js'],
  ['a folder named', 'cd sub && npm test', PARTLY, 'npm test in sub'],
  ['another folder', 'cd /c/other && npm test', PARTLY, 'npm test in other'],
  ['a filter', 'npx jest -t order', PARTLY, 'jest (part only)'],
  ['a switch', 'npx vitest --changed', PARTLY, 'vitest (part only)'],
  ['go without ./...', 'go test', PARTLY, 'go test (part only)'],
  ['a file for a script', 'node my-check.mjs a.ts', PARTLY, 'my-check.mjs on a.ts'],
  ['not a test', 'npm run lint', PARTLY, 'npm lint'],
  ['a command not read', 'eval "$X"; npm test', UNTOLD, 'npm test (maybe only part)'],
  ['a file in a command not read', 'eval "$X"; npm test a.test.js', UNTOLD, 'npm test (maybe only part)'],
  ['a cd nothing shows', 'cd /other; npm test', UNTOLD, 'npm test (maybe only part)'],
  ['an unknown option', 'npx jest --frobnicate', UNTOLD, 'jest (maybe only part)'],
  ['its value after a space, vitest', 'npx vitest run --environment jsdom', UNTOLD, 'vitest (maybe only part)'],
  ['its value after a space, jest', 'npx jest --env node', UNTOLD, 'jest (maybe only part)'],
  ['its value after a space, npm', 'npm test -- --port 3000', UNTOLD, 'npm test (maybe only part)'],
  ['its value after a space, pytest', 'python -m pytest -o log_cli=true', UNTOLD, 'tests (maybe only part)'],
  ['its value after a space, node', 'node --test --env-file .env', UNTOLD, 'tests (maybe only part)'],
  ['a file behind "--"', 'npm test -- file.js', PARTLY, 'npm test on file.js'],
  ['a file behind an unknown switch and "--"', 'npm test --frob -- file.js', PARTLY, 'npm test (part only)'],
  ['a file in a folder', 'npx vitest run src/a.test.ts', PARTLY, 'vitest on a.test.ts'],
  ['other settings', 'npx jest -c other.js', UNTOLD, 'jest (maybe only part)'],
  ['a setting on the run', 'X=1 npm test', UNTOLD, 'npm test (maybe only part)'],
  ['watch', 'npx vitest --watch', UNTOLD, 'vitest (maybe only part)'],
  ['a word not filled in', 'npm test "$F"', UNTOLD, 'npm test (maybe only part)'],
  ['a script of its own', 'node my-check.mjs', UNTOLD, 'my-check.mjs'],
  ['npm check', 'npm run check', UNTOLD, 'npm check'],
  ['a named test script', 'npm run test:all', UNTOLD, 'npm test:all'],
]

test('the card says "no full test" only when it knows the run was a part', () => {
  const wrong = REASONS.flatMap(([reason, command, sentence, name]) => {
    const made = card(['Bash', command], '3 passed, 0 failed')
    const line = made.lists.notChecked.find(one => one.text === PARTLY || one.text === UNTOLD)

    return line?.text === sentence && line.note?.startsWith(`Only: ${name}. `) && made.level !== 'clear' ? [] : [`${reason}: ${line?.text} | ${line?.note}`]
  })
  expect(wrong).toEqual([])
})
