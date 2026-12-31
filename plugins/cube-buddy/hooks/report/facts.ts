// THE REPORT'S FACTS. This file only counts what Claude really does, helpers
// included. It draws nothing, asks no AI, and sends nothing anywhere.
import type { EngineInterface } from 'claude-code'

import type { Card, Log, Report, Step } from '../../types'
import { getLogs, getPath, getPrefs, getReports, getTasks, setEarlier, setLogs, setReportAt, setReports, setSeenReport } from '../memory'
import { checkFiles } from '../safe/check'
import { choice } from '../settings'
import { kindOf, stepOf } from '../work'
import { changedSince, foldersThere, snapshot, type Snapshot } from './changes'
import { stepsIn } from './parts'
import { cardFor, endStep, finishStep, foldersIn, isCommandTool, isFileTool, onlyLooks, resolveFolder, startStep, type End, MOST_JOB_FILES } from './rules'
import type { Shell } from './shell'

export const REPORT = { id: 'cube-report', title: 'Work report' } as const
// How many reports one chat keeps, and how long each list in a report may get.
export const KEEP = 10
const MOST = 500
// How many steps of one job the card remembers. A longer job is never called
// fully checked.
export const MOST_STEPS = 1500
// How many older jobs are still followed because something of theirs runs.
const MOST_OPEN_LOGS = 3

// Claude's own housekeeping, such as its to-do list, is not work on the task.
export const HOUSEKEEPING = /^(ToolSearch|TodoWrite|Task(Create|Update|List|Get)|mcp__(ccd_turn|ccd_view|cube-buddy)__.+)$/

type Args = Record<string, unknown>
const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')
const add = (list: readonly string[], one: string): string[] => (list.includes(one) || list.length >= MOST ? [...list] : [...list, one])

// "mcp__Calendar__create_event" becomes "create event".
export const plainTool = (tool: string): string => (tool.split('__').pop() ?? tool).replace(/[_-]+/g, ' ').trim()
const labelOf = (tool: string, args: Args): string => {
  const step = stepOf(tool, args)

  return step === kindOf(tool).name && tool.startsWith('mcp__') ? plainTool(tool) : step
}

const shortAsk = (text: string): string => {
  const line = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

  return line.length > 90 ? `${line.slice(0, 89).trimEnd()}…` : line
}

export const fresh = (id: string, ask: string): Report => ({
  id, ask, state: 'working', ms: 0, steps: {}, byHelpers: 0, files: [], looked: 0, commands: [], outside: [], problems: [],
})

// Every change goes to the newest report. Without one, nothing happens.
export async function note($: EngineInterface, edit: (was: Report) => Report): Promise<void> {
  await setReports($, list => list.map((one, at) => (at === list.length - 1 ? edit(one) : one)))
}

// What one edit did to a file, from the app's own record of that edit.
function changeOf(tool: string, args: Args, result: Args): Report['files'][number] | undefined {
  if (!/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) {
    return undefined
  }
  const path = textOf(args['file_path']) || textOf(args['notebook_path']) || textOf(result['filePath'])

  if (path === '') {
    return undefined
  }
  const patch = (Array.isArray(result['structuredPatch']) ? result['structuredPatch'] : []) as { lines?: unknown }[]
  const lines = patch.flatMap(part => (Array.isArray(part.lines) ? (part.lines as string[]) : []))
  const isNew = result['type'] === 'create' || (tool === 'Edit' && result['originalFile'] === null && textOf(args['old_string']) === '')
  const whole = textOf(args['content']) || textOf(args['new_string'])
  const plus = isNew ? whole.replace(/\n$/, '').split('\n').length : lines.filter(line => line.startsWith('+')).length

  return { path, isNew, plus, minus: isNew ? 0 : lines.filter(line => line.startsWith('-')).length }
}

function withFile(list: Report['files'], one: Report['files'][number]): Report['files'] {
  const before = list.find(old => old.path === one.path)

  if (before === undefined) {
    return list.length >= MOST ? list : [...list, one]
  }

  return list.map(old => (old === before ? { ...old, plus: old.plus + one.plus, minus: old.minus + one.minus } : old))
}

// Is there a finished report worth a button? The person sets how much is enough.
export async function reportToShow($: EngineInterface): Promise<Report | undefined> {
  const [saved, list] = await Promise.all([getPrefs($), getReports($)])
  const last = list.at(-1)

  if (last === undefined || last.state === 'working' || choice(saved, 'report') === 'off') {
    return undefined
  }
  const from = choice(saved, 'reportFrom')
  const isEnough = from === 'changed' ? last.files.length + last.commands.length > 0 : stepsIn(last) >= (from === 'three' ? 3 : 1)

  return isEnough ? last : undefined
}

// The card of the newest report, for the button beside "All done!". Nothing
// when the person switched that part off, or nothing changed and nothing is open.
export async function cardToShow($: EngineInterface, report: Report): Promise<Card | undefined> {
  if (choice(await getPrefs($), 'report:checks') === 'off') {
    return undefined
  }
  const card = await cardOf($, report, false)

  return card.isQuiet ? undefined : card
}

// The card of any report: from its steps, or as it was kept.
export async function cardOf($: EngineInterface, report: Report, all: boolean): Promise<Card> {
  const [logs, reports, running] = await Promise.all([getLogs($), getReports($), runningNow($)])
  const isNewest = reports.at(-1)?.id === report.id
  const log = logs.find(one => one.job === report.id)
  const kept = all ? report.cardAll : report.card

  if (!isNewest && kept !== undefined) {
    return kept
  }

  return log === undefined ? kept ?? oldCard(report, isNewest ? running : [], all) : cardOfLog(log, report, isNewest ? running : [], all)
}

// A report saved by an older version of the cube: it counted less, so the card
// says what it knows and never that all was checked.
export function oldCard({ state, problems, commands, outside, files }: Report, running: readonly { name: string }[], all: boolean): Card {
  const some = (list: readonly string[]): string => {
    const names = [...new Set(list.filter(Boolean))]
    const most = all ? names.length : 3

    return names.slice(0, most).join(', ') + (names.length > most ? ` and ${names.length - most} more` : '')
  }
  const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`
  const notDone = [
    ...(state === 'stopped' ? [{ text: 'You stopped Claude before it finished' }] : []),
    ...(state === 'broken' ? [{ text: 'Claude ended with an error' }] : []),
    ...(running.length > 0 ? [{ text: `${count(running.length, 'task')} still working`, note: some(running.map(one => one.name)) }] : []),
  ]
  const isAny = files.length + commands.length + outside.length + problems.length > 0
  const notChecked = isAny ? [
    { text: 'This report is from an older cube', note: 'It didn’t keep track of checks.' },
    ...(commands.length > 0 ? [{ text: `${count(commands.length, 'command')} may have changed files`, note: some(commands) }] : []),
  ] : []
  const look = [
    ...(files.length > 0 ? [{ text: `Open and look: ${some(files.map(one => one.path.split(/[\\/]/).filter(Boolean).at(-1) ?? one.path))}` }] : []),
    ...(outside.length > 0 ? [{ text: `${count(outside.length, 'connected tool')} may have changed something outside your files`, note: some(outside) }] : []),
    ...(problems.length > 0 ? [{ text: `Ask Claude about ${count(problems.length, 'step')} that had a problem`, note: some(problems) }] : []),
  ]
  const level = state === 'stopped' || state === 'broken' ? 'stopped' : notDone.length > 0 ? 'notDone' : notChecked.length > 0 ? 'notChecked' : 'clear'

  return { isQuiet: notDone.length === 0 && !isAny, isOwnNotes: false, level, lists: { checked: [], notChecked, notDone, look } }
}

export async function openReport($: EngineInterface): Promise<void> {
  const list = await getReports($)
  await setReportAt($, () => '')
  await setSeenReport($, () => (list.at(-1)?.state === 'working' ? '' : list.at(-1)?.id ?? ''))
  await $.ui.open(REPORT)
  await checkFiles($).catch(() => undefined)
}

// ---------------------------------------------------------- the card's log ---

const isOpen = (log: Log): boolean => log.steps.some(one => one.task !== undefined && one.end === undefined)

async function folderNow($: EngineInterface): Promise<string> {
  return $.session.cwd().then(path => resolveFolder('', path), () => '')
}

const newLog = (job: string, base: string, isPartial: boolean): Log =>
  ({ job, base, steps: [], answer: '', openSteps: [], hasList: false, isPartial, isHelperLost: false })

// Changes the log of the newest job.
export async function noteLog($: EngineInterface, edit: (was: Log) => Log): Promise<void> {
  await setLogs($, list => list.map((one, at) => (at === list.length - 1 ? edit(one) : one)))
}

// Claude kept its step list in this job, so its open steps belong to it.
export async function noteList($: EngineInterface): Promise<void> {
  await noteLog($, was => ({ ...was, hasList: true }))
}

// The last step of a list that is too long makes room for the newest one.
const addStep = (log: Log, step: Step): Log =>
  log.steps.length >= MOST_STEPS ? { ...log, steps: [...log.steps.slice(1), step], isPartial: true } : { ...log, steps: [...log.steps, step] }

// The files commands changed are kept once a job, up to one limit. A file named
// again moves to the later command. Past the limit a command's files are not
// kept, and it reads as one that "may have changed files".
function withStep(log: Log, step: Step): Log {
  const paths = new Set((step.changed ?? []).map(file => file.path))
  if (paths.size === 0) {
    return { ...log, steps: log.steps.map(one => (one.id === step.id ? step : one)) }
  }
  let steps = log.steps.map(one => {
    if (one.id === step.id || !(one.changed ?? []).some(file => paths.has(file.path))) {
      return one
    }

    return { ...one, changed: (one.changed ?? []).filter(file => !paths.has(file.path)), isNamedLater: true }
  })
  const kept = steps.reduce((sum, one) => sum + (one.id === step.id ? 0 : one.changed?.length ?? 0), 0)
  let now = step

  if (kept + paths.size > MOST_JOB_FILES) {
    const { git: _, changed: __, ...rest } = step
    now = rest
    steps = log.steps
  }

  return { ...log, steps: steps.map(one => (one.id === now.id ? now : one)) }
}

// A step that has ended takes the place of the one written down when it began.
async function writeStep($: EngineInterface, step: Step): Promise<void> {
  await setLogs($, list => list.map(log => (log.steps.some(one => one.id === step.id) ? withStep(log, step) : log)))
  await keepCards($, log => log.steps.some(one => one.id === step.id))
}

// The card of one report, worked out from its log.
export function cardOfLog(log: Log, report: Report, running: readonly { id?: string; name: string }[], all: boolean): Card {
  const reason = report.state === 'stopped' ? 'aborted' : report.state === 'broken' ? 'error' : 'answer'

  return cardFor({
    steps: log.steps, reason, answer: log.answer, running, openSteps: log.openSteps, base: log.base,
    // A report with more steps than were written down began before this cube did.
    isPartial: log.isPartial, isWorking: report.state === 'working',
  }, all)
}

async function runningNow($: EngineInterface): Promise<{ id: string; name: string }[]> {
  return (await getTasks($)).filter(one => !one.isDone).map(one => ({ id: one.id, name: one.name }))
}

// Older reports keep their card, since their steps are let go. A late result of
// theirs writes it again.
async function keepCards($: EngineInterface, isMeant: (log: Log) => boolean): Promise<void> {
  const [logs, reports, running] = await Promise.all([getLogs($), getReports($), runningNow($)])
  const older = logs.slice(0, -1).filter(isMeant)

  if (older.length > 0) {
    await setReports($, list => list.map(report => {
      const log = older.find(one => one.job === report.id)

      return log === undefined ? report : { ...report, card: cardOfLog(log, report, running, false), cardAll: cardOfLog(log, report, running, true) }
    }))
  }
}

// A background task is over: `end` is its exit code, or 'stopped'.
export async function finishTask($: EngineInterface, task: string, end: string): Promise<void> {
  const isIt = (one: Step): boolean => one.task === task && one.end === undefined
  const hit = (await getLogs($)).filter(log => log.steps.some(isIt)).map(log => log.job)

  if (hit.length === 0) {
    return
  }
  await setLogs($, list => list.map(log => ({ ...log, steps: log.steps.map(one => (isIt(one) ? finishStep(one, end) : one)) })))
  await keepCards($, log => hit.includes(log.job))
}

// Claude's last words in the newest job, and the open steps of its list.
export async function noteEnd($: EngineInterface, answer: string): Promise<void> {
  const log = (await getLogs($)).at(-1)

  if (log === undefined) {
    return
  }
  const openSteps = log.hasList ? (await getPath($)).steps.filter(one => one.state !== 'done').map(one => one.name).slice(0, 40) : []
  // A step of Claude's own that never ended was cut off. A helper's may still run.
  await noteLog($, was => ({ ...was, answer: answer.slice(-8000), openSteps, steps: was.steps.map(one => (one.state === 'run' && one.isHelper !== true ? { ...one, state: 'cut' } : one)) }))
}

// ------------------------------------------------------------------ the job ---

// A finished background task wakes Claude up again. That is still the same job,
// so it goes on in the same report.
let isSameJob = false

// The four moments below are called by signals.ts, the one file that listens.
export function hearPrompt(kind: string, turnId: string | undefined): void {
  if (turnId === undefined) {
    isSameJob = kind === 'task-notification'
  }
}

// Says whether this is a new job, and not the same one going on.
export async function beginJob($: EngineInterface, turnId: string, text: string): Promise<boolean> {
  const isMore = (isSameJob || text.trim() === '') && (await getReports($)).length > 0
  isSameJob = false

  if (isMore) {
    await note($, was => ({ ...was, state: 'working' }))
    const newest = (await getReports($)).at(-1)

    // The cube's memory of the steps is gone or was never there: start over,
    // and say that a part is missing.
    if (newest !== undefined && (await getLogs($)).at(-1)?.job !== newest.id) {
      const base = await folderNow($)
      await setLogs($, was => [...was, newLog(newest.id, base, true)])
    }
  } else {
    const base = await folderNow($)
    // The job before keeps its card as it stands now.
    await setLogs($, was => [...was, newLog(turnId, base, false)])
    await keepCards($, () => true)
    await setLogs($, was => [...was.slice(0, -1).filter(isOpen).slice(-MOST_OPEN_LOGS), ...was.slice(-1)])
    // A report that makes room leaves its tokens behind, for the chat's total.
    const list = await getReports($)
    const leaving = list.slice(0, Math.max(0, list.length + 1 - KEEP)).flatMap(one => (one.tokens === undefined ? [] : [{ id: one.id, tokens: one.tokens }]))

    if (leaving.length > 0) {
      await setEarlier($, was => [...was.filter(one => !leaving.some(old => old.id === one.id)), ...leaving])
    }
    await setReports($, was => [...was, fresh(turnId, shortAsk(text))].slice(-KEEP))
  }
  await setSeenReport($, () => '')

  return !isMore
}

type Ran = { deny?: unknown; isError?: unknown; isReadOnly?: unknown; result?: unknown }

// What came of one step. The app itself says when a step only looked at things.
export function withOutcome(was: Report, tool: string, args: Args, ran: Ran): Report {
  const label = labelOf(tool, args)

  if (ran.deny !== undefined || ran.isError === true) {
    return { ...was, problems: [...was.problems, label].slice(0, MOST) }
  }
  const change = changeOf(tool, args, (ran.result ?? {}) as Args)

  if (change !== undefined) {
    return { ...was, files: withFile(was.files, change) }
  }
  if (kindOf(tool).id === 'command') {
    // Claude doesn't name every command; one without a name is kept as ''.
    const name = label === kindOf(tool).name ? '' : label

    return ran.isReadOnly === true ? { ...was, looked: was.looked + 1 } : { ...was, commands: [...was.commands, name].slice(0, MOST) }
  }

  return tool.startsWith('mcp__') && ran.isReadOnly !== true ? { ...was, outside: add(was.outside, plainTool(tool)) } : was
}

// ------------------------------------------------------- refused or not? ---

// What the app says about a step on its way, by the step's id. Seen in the real
// app: a step you refuse was asked about and never ran; a safety rule shows as a
// "deny" verdict, and auto mode's check says so itself.
const asked = new Set<string>()
const ran_ = new Set<string>()
const ruled = new Set<string>()
const ruledInputs = new Set<string>()
const inputKey = (tool: string, input: unknown): string => `${tool}:${JSON.stringify(input)}`

export function hearVerdict(id: string | undefined, decision: string, isAskable: boolean): void {
  if (id === undefined) {
    return
  }
  if (decision === 'deny') {
    ruled.add(id)
  } else if (decision === 'ask') {
    // With nobody there to ask, it is the settings that say no.
    ;(isAskable ? asked : ruled).add(id)
  }
}
export function hearRan(id: string): void {
  ran_.add(id)
}
export function hearRuled(id: string): void {
  ruled.add(id)
}
export function hearRuledInput(tool: string, input: unknown): void {
  ruledInputs.add(inputKey(tool, input))
}

function refusedBy(id: string, tool: string, input: unknown, ran: Ran): 'you' | 'rule' | undefined {
  if (ran.deny !== undefined) {
    return 'rule' // refused by a mod
  }
  if (ran.isError !== true) {
    return undefined
  }
  if (ruled.has(id) || ruledInputs.has(inputKey(tool, input))) {
    return 'rule'
  }

  return asked.has(id) && !ran_.has(id) ? 'you' : undefined
}

// ------------------------------------------------------------------ a step ---

// The tool's own input, without what the engine adds around it.
const inputOf = ({ tool: _, tool_use_id: __, agentId: ___, ...input }: Args): Args => input

let stepsMade = 0

// Counts one step, lets it run, then writes down what came of it. What the card
// needs is written down before: after a step that is cut off, nothing may run.
export async function countStep<T>($: EngineInterface, tool: string, args: Args, run: () => Promise<T>, isStopped: () => boolean): Promise<T> {
  if (HOUSEKEEPING.test(tool)) {
    return run()
  }
  const kind = kindOf(tool).id
  const isHelper = args['agentId'] !== undefined
  await note($, was => ({ ...was, steps: { ...was.steps, [kind]: (was.steps[kind] ?? 0) + 1 }, byHelpers: was.byHelpers + (isHelper ? 1 : 0) }))
  const id = textOf(args['tool_use_id']) || `step-${++stepsMade}`
  const input = inputOf(args)
  const command = isCommandTool(tool) ? textOf(args['command']) : ''
  const log = (await getLogs($)).at(-1)
  // A helper's folder is only known while nobody has moved and no copy was made.
  let from = command === '' ? '' : await folderNow($)
  const isLost = log?.isHelperLost === true || (isHelper && command !== '' && from !== log?.base) || textOf(args['isolation']) !== ''

  if (log !== undefined && isLost && !log.isHelperLost) {
    await noteLog($, was => ({ ...was, isHelperLost: true }))
  }
  if (isHelper && isLost) {
    from = ''
  }
  // Looked at before the command runs: which folders it moves into are there.
  const looked = command === '' || from === '' ? undefined : await foldersThere($, command, from, tool as Shell).catch(() => undefined)
  const step = startStep(id, tool, args, from, isHelper, folder => looked?.there.has(folder) === true)
  // The words the report itself uses for a step, without a command's own.
  if (command === '') {
    step.label = labelOf(tool, args).slice(0, 100)
  }
  await noteLog($, was => addStep(was, step))

  const isInBack = args['run_in_background'] === true
  let before: Snapshot | undefined

  if (command !== '' && from !== '' && !isInBack && !onlyLooks(command)) {
    before = await snapshot($, from, foldersIn(command).map(to => resolveFolder(from, to)), looked?.spent).catch(() => undefined)
  }
  const ran = await run()
  const done = ran as Ran & { text?: unknown }
  const result = (done.result ?? {}) as Args
  const task = textOf(result['backgroundTaskId']) || (/^(Agent|Task)$/.test(tool) && result['status'] === 'async_launched' ? textOf(result['agentId']) : '')
  const who = refusedBy(id, tool, input, done)
  const end: End = {
    isError: done.isError === true || done.deny !== undefined,
    output: textOf(done.text) || [textOf(result['stdout']), textOf(result['stderr'])].join('\n'),
    isReadOnly: done.isReadOnly === true,
    isStopped: result['interrupted'] === true || (done.isError === true && isStopped()),
    isNew: isFileTool(tool) && changeOf(tool, args, result)?.isNew === true,
    ...(task === '' ? {} : { task }),
    ...(who === undefined ? {} : { who }),
  }
  asked.delete(id)
  ran_.delete(id)
  ruled.delete(id)
  ruledInputs.delete(inputKey(tool, input))
  let ended = endStep(step, end)

  // Only a step that ran can have changed something.
  if (before !== undefined && task === '' && who === undefined) {
    const changed = await changedSince($, before).catch(() => undefined)

    if (changed !== undefined) {
      ended = { ...ended, git: 'seen', changed }
    }
  }
  await note($, was => withOutcome(was, tool, args, done))
  await writeStep($, ended)

  return ran
}

export async function endJob($: EngineInterface, reason: string, ms: number, answer = ''): Promise<void> {
  const state = reason === 'answer' ? 'done' : reason === 'aborted' ? 'stopped' : 'broken'
  await noteEnd($, answer)
  await note($, was => ({ ...was, state, ms: was.ms + (ms || 0) }))

  if (choice(await getPrefs($), 'report') === 'open' && (await $.session.surfaces()).length > 0 && (await reportToShow($)) !== undefined) {
    await openReport($)
  }
}
