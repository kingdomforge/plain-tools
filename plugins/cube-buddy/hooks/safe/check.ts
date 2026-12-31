// IS THIS CHAT SAFE TO CLEAR? Clearing never deletes a file, and the old chat can
// be opened again. What a new chat doesn't know is what was only said in this one.
// So two sides must agree: Claude says where it wrote that down, and the cube
// looks for itself whether Claude is done and its changed files are committed.
// The cube saves and commits nothing by itself.
import type { EngineInterface } from 'claude-code'

import type { Claim, Files, Report } from '../../types'
import { getClaim, getFiles, getPrefs, getReports, getTasks, setClaim, setFiles } from '../memory'
import { choice } from '../settings'

// `isOk`: undefined means good to know, but no reason to wait.
export type Check = { isOk?: boolean; text: string; note?: string }
// `wait`: something still runs. `save`: save first. `safe`: a new chat can go on.
// `job`: the job it was judged by.
export type Safety = { job: string; level: 'wait' | 'save' | 'safe'; why: string; checks: Check[] }

const many = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`
const nameOf = (path: string): string => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
const some = (names: readonly string[]): string => names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '')
// Windows writes one path in several ways.
const same = (path: string): string => {
  const plain = path.replace(/\\/g, '/').replace(/\/+/g, '/')

  return /^[a-z]:\//i.test(plain) ? plain.toLowerCase() : plain
}

function aboutFiles({ state, mine, others }: Files): Check {
  const rest = others > 0 ? { note: `${many(others, 'other changed file')} ${others === 1 ? 'is' : 'are'} not committed. Clearing doesn’t delete ${others === 1 ? 'it' : 'them'}.` } : {}

  if (state === 'none') {
    return { text: 'This folder keeps no older versions', note: 'Clearing doesn’t delete your files, but there is no saved version to go back to.' }
  }
  if (state === 'unknown') {
    return { text: 'The cube couldn’t check your files', note: 'Clearing doesn’t delete them.' }
  }

  return mine.length > 0
    ? { isOk: false, text: `${many(mine.length, 'file')} that Claude changed ${mine.length === 1 ? 'is' : 'are'} not committed: ${some(mine.map(nameOf))}`, ...rest }
    : { isOk: true, text: 'The changed files the cube saw are committed', ...rest }
}

// The rules, apart from the app, so they are easy to test and to change.
export function judge(report: Report, running: readonly string[], claim: Claim, files: Files): Safety {
  const isClaimed = claim.job !== '' && claim.job === report.id
  const checks: Check[] = [
    ...(running.length > 0 ? [{ isOk: false, text: `${many(running.length, 'task')} still working: ${some(running)}` }] : []),
    ...(report.state === 'stopped' || report.state === 'broken' ? [{ isOk: false, text: 'The last job didn’t finish' }] : []),
    aboutFiles(files),
    isClaimed
      ? { isOk: true, text: `Claude says your decisions are in: ${claim.notes}`, ...(claim.open === '' ? {} : { note: `Still open: ${claim.open}` }) }
      : { isOk: false, text: 'Claude hasn’t said that your decisions are written down', note: 'A new chat only knows what is in your files and notes.' },
  ]
  const level = report.state === 'working' || running.length > 0 ? 'wait' : checks.some(one => one.isOk === false) ? 'save' : 'safe'

  return { job: report.id, level, why: checks.find(one => one.isOk === false)?.text ?? '', checks }
}

export async function safetyOf($: EngineInterface): Promise<Safety | undefined> {
  const [reports, tasks, claim, files] = await Promise.all([getReports($), getTasks($), getClaim($), getFiles($)])
  const last = reports.at(-1)

  return last === undefined ? undefined : judge(last, tasks.filter(one => !one.isDone).map(one => one.name), claim, files)
}

// Asks the app which files are not committed. It only reads, and runs nothing.
export async function checkFiles($: EngineInterface): Promise<void> {
  const path = await $.session.cwd()
  const copy = await $.vcs.detect({ path }).catch(() => undefined)

  if (copy === undefined || copy === null) {
    await setFiles($, () => ({ state: copy === null ? 'none' : 'unknown', mine: [], others: 0 }))

    return
  }
  const found = await $.vcs.status({ path: copy.root, vcs: copy.vcs }).catch(() => undefined)

  if (found === undefined || found.unknown !== undefined) {
    await setFiles($, () => ({ state: 'unknown', mine: [], others: 0 }))

    return
  }
  const byClaude = new Set((await getReports($)).flatMap(one => one.files.map(file => same(file.path))))
  const open = found.changes.map(one => one.path)
  // A new folder is listed as one entry, with "/" at its end.
  const isMine = (one: string): boolean => {
    const whole = same(`${copy.root}/${one}`)

    return byClaude.has(whole) || (whole.endsWith('/') && [...byClaude].some(file => file.startsWith(whole)))
  }
  const mine = open.filter(isMine)
  await setFiles($, () => ({ state: 'known', mine, others: open.length - mine.length }))
}

const short = (text: unknown): string => {
  const line = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''

  return line.length > 160 ? `${line.slice(0, 159).trimEnd()}…` : line
}

// Claude says, through the cube's tool, where it wrote things down. The answer
// tells Claude what the cube found, so it can still fix it.
export async function hearClaim($: EngineInterface, said: { notes?: unknown; open?: unknown }): Promise<string> {
  const last = (await getReports($)).at(-1)
  const notes = short(said.notes)

  if (last === undefined || notes === '') {
    return 'Not saved: say in "notes" where you wrote the decisions and open steps down. If there was nothing to write down, say that.'
  }
  await setClaim($, () => ({ job: last.id, notes, open: short(said.open), isHidden: false }))
  await checkFiles($)
  const running = (await getTasks($)).filter(one => !one.isDone).map(one => one.name)
  // Claude is still working while it asks, so judge the job as if it were done.
  const { level, checks } = judge({ ...last, state: 'done' }, running, await getClaim($), await getFiles($))
  const list = checks.map(one => `- ${one.isOk === undefined ? 'Note' : one.isOk ? 'OK' : 'Not OK'}: ${one.text}.${one.note === undefined ? '' : ` ${one.note}`}`)

  return [level === 'safe' ? 'Safe to clear as soon as you are done. Change nothing more, or check again.' : 'Not safe to clear yet. Fix what is not OK and check again, or tell the person what is left.', ...list].join('\n')
}

// The line above the message box: only after Claude said that it saved.
export async function safeToShow($: EngineInterface): Promise<Safety | undefined> {
  const [safety, claim, reports, saved] = await Promise.all([safetyOf($), getClaim($), getReports($), getPrefs($)])
  const last = reports.at(-1)
  const isNow = last !== undefined && last.state !== 'working' && claim.job === last.id && !claim.isHidden

  return isNow && choice(saved, 'safe') === 'on' ? safety : undefined
}

export async function hideSafe($: EngineInterface): Promise<void> {
  await setClaim($, was => ({ ...was, isHidden: true }))
}
