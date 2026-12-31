// WHAT STAYS BETWEEN CHATS, on this computer only: for each job its numbers, the
// time, and which model and effort were used. Never what anyone typed, no file names.
// Each chat writes only its own entry, so two chats can't undo each other.
import type { EngineInterface } from 'claude-code'

import type { SavedChat, SavedJob, Tokens } from '../../types'
import { getEarlier, getPrefs, getReports, NO_HABITS, setHabits } from '../memory'
import { stepsIn } from '../report/parts'
import { choice } from '../settings'
import { isSmall, isStrong } from './tips'
import { NONE, plus, total } from './words'

const DAY = 86_400_000
const DAYS = 30
const CHATS = 100
const JOBS = 40
const HEAD = 'chat:'

export async function isRemembering($: EngineInterface): Promise<boolean> {
  return choice(await getPrefs($), 'remember') === 'on'
}

export async function readChat($: EngineInterface): Promise<{ key: string; saved: SavedChat }> {
  const key = HEAD + (await $.session.id())
  const saved = (await $.store.get(key)) as SavedChat | undefined

  return { key, saved: saved !== undefined && Array.isArray(saved.jobs) ? saved : { at: 0, isNudged: false, jobs: [] } }
}

// Writes down the newest finished job. A job that goes on later replaces itself.
export async function saveJob($: EngineInterface): Promise<void> {
  const last = (await getReports($)).at(-1)

  if (last?.tokens === undefined || !(await isRemembering($))) {
    return
  }
  const at = await $.clock.now()
  const job: SavedJob = { id: last.id, at, model: last.model ?? '', effort: last.effort ?? '', steps: stepsIn(last), changed: last.files.length, tokens: last.tokens }
  const { key, saved } = await readChat($)
  await $.store.set(key, { ...saved, at, jobs: [...saved.jobs.filter(one => one.id !== job.id), job].slice(-JOBS) })
  await loadHabits($)
}

// This chat in numbers: the newest job, and all its jobs together. Only the newest
// jobs are kept between chats, so an older chat that is opened again can have had
// more than it says here: `isPart`.
export type Tally = { last: Tokens; all: Tokens; jobs: number; isBusy: boolean; isPart: boolean }
export const NO_TALLY: Tally = { last: NONE, all: NONE, jobs: 0, isBusy: false, isPart: false }
export async function tallyChat($: EngineInterface): Promise<Tally> {
  const reports = await getReports($)
  const kept = (await isRemembering($)) ? (await readChat($)).saved.jobs : []
  const jobs = new Map(kept.map(one => [one.id, one.tokens]))

  for (const one of [...(await getEarlier($)), ...reports]) {
    if (one.tokens !== undefined) {
      jobs.delete(one.id)
      jobs.set(one.id, one.tokens)
    }
  }
  const all = [...jobs.values()]
  // While a job runs, the big numbers are its own, even before the first count:
  // the job before it must not stand in for it.
  const newest = reports.at(-1)
  const isBusy = newest?.state === 'working'

  return {
    last: isBusy ? newest.tokens ?? NONE : all.at(-1) ?? NONE, all: all.reduce(plus, NONE), jobs: all.length,
    isBusy, isPart: kept.length >= JOBS,
  }
}

export async function saveNudged($: EngineInterface): Promise<void> {
  if (await isRemembering($)) {
    const { key, saved } = await readChat($)
    await $.store.set(key, { ...saved, at: await $.clock.now(), isNudged: true })
  }
}

// Reads all chats, and lets go of the ones that are too old or too many.
export async function loadHabits($: EngineInterface): Promise<void> {
  if (!(await isRemembering($))) {
    await setHabits($, () => NO_HABITS)

    return
  }
  const now = await $.clock.now()
  const keys = (await $.store.keys()).filter(key => key.startsWith(HEAD))
  const all = (await Promise.all(keys.map(async key => ({ key, saved: (await $.store.get(key)) as SavedChat | undefined }))))
    .flatMap(({ key, saved }) => (saved !== undefined && Array.isArray(saved.jobs) ? [{ key, saved }] : []))
    .sort((a, b) => b.saved.at - a.saved.at)
  const kept = all.filter(({ saved }, index) => index < CHATS && now - saved.at < DAYS * DAY)
  await Promise.all(all.filter(one => !kept.includes(one)).map(({ key }) => $.store.delete(key)))

  const chats = kept.map(({ saved }) => saved.jobs).filter(jobs => jobs.length > 0)
  const jobs = chats.flat().sort((a, b) => b.at - a.at)
  const week = jobs.filter(job => now - job.at < 7 * DAY)
  const last = jobs.slice(0, 20)
  await setHabits($, () => ({
    chats: chats.length, jobs: jobs.length, last: last.length, small: last.filter(job => isSmall(job) && isStrong(job)).length,
    week: { chats: chats.filter(own => own.some(job => now - job.at < 7 * DAY)).length, jobs: week.length, tokens: week.reduce((sum, job) => sum + total(job.tokens), 0) },
  }))
}

export async function forgetNumbers($: EngineInterface): Promise<void> {
  const keys = (await $.store.keys()).filter(key => key.startsWith(HEAD) || key === 'toldLimits')
  await Promise.all(keys.map(key => $.store.delete(key)))
  await setHabits($, () => NO_HABITS)
}
