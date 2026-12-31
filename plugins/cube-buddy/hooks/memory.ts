// WHAT THE MOD REMEMBERS. Each value has one "get" and one "set".
// The app wants them in one file. Change a shape tag when its fields change.
import { atom, read, update, type EngineInterface } from 'claude-code'

import type { Chat, Claim, Files, Habits, Log, Mine, Now, Nudge, Office, Path, Prefs, Report, Row, Staff, Task, Tokens } from '../types'
import { START } from './settings'

// What Claude is doing, and what the cube does.
const now = atom({ plugin: 'cube-buddy', key: 'now' } as const, { mode: 'resting', tool: '', step: '', word: '', visual: 'resting', floor: 0 }, { shape: 'now-3' })
export async function getNow($: EngineInterface): Promise<Now> {
  return read($, now)
}
export async function setNow($: EngineInterface, edit: (was: Now) => Now): Promise<void> {
  await update($, now, edit)
}

// The background tasks, one small cube each.
const tasks = atom({ plugin: 'cube-buddy', key: 'tasks' } as const, [], { shape: 'tasks-2' })
export async function getTasks($: EngineInterface): Promise<readonly Task[]> {
  return read($, tasks)
}
export async function setTasks($: EngineInterface, edit: (was: readonly Task[]) => readonly Task[]): Promise<void> {
  await update($, tasks, edit)
}

// Claude's step list, and where the cube is on it.
const path = atom({ plugin: 'cube-buddy', key: 'path' } as const, { steps: [], isOn: false, from: -1, movedAt: 0 }, { shape: 'path-1' })
export async function getPath($: EngineInterface): Promise<Path> {
  return read($, path)
}
export async function setPath($: EngineInterface, edit: (was: Path) => Path): Promise<void> {
  await update($, path, edit)
}

// The work reports of this chat, oldest first.
const reports = atom({ plugin: 'cube-buddy', key: 'reports' } as const, [], { shape: 'reports-1' })
export async function getReports($: EngineInterface): Promise<readonly Report[]> {
  return read($, reports)
}
export async function setReports($: EngineInterface, edit: (was: readonly Report[]) => readonly Report[]): Promise<void> {
  await update($, reports, edit)
}

// What the card "Is it really done?" remembers: the newest job, and older ones
// whose background work still runs.
const logs = atom({ plugin: 'cube-buddy', key: 'logs' } as const, [], { shape: 'logs-1' })
export async function getLogs($: EngineInterface): Promise<readonly Log[]> {
  return read($, logs)
}
export async function setLogs($: EngineInterface, edit: (was: readonly Log[]) => readonly Log[]): Promise<void> {
  await update($, logs, edit)
}

// The report on the screen. Empty means the newest one.
const reportAt = atom({ plugin: 'cube-buddy', key: 'reportAt' } as const, '')
export async function getReportAt($: EngineInterface): Promise<string> {
  return read($, reportAt)
}
export async function setReportAt($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, reportAt, edit)
}

// The report the person has opened, so its button can go away.
const seenReport = atom({ plugin: 'cube-buddy', key: 'seenReport' } as const, '')
export async function getSeenReport($: EngineInterface): Promise<string> {
  return read($, seenReport)
}
export async function setSeenReport($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, seenReport, edit)
}

// The person's choices.
const prefs = atom({ plugin: 'cube-buddy', key: 'prefs' } as const, START, { shape: 'prefs-1' })
export async function getPrefs($: EngineInterface): Promise<Prefs> {
  return read($, prefs)
}
export async function setPrefs($: EngineInterface, edit: (was: Prefs) => Prefs): Promise<void> {
  await update($, prefs, edit)
}

// The choices are kept for all chats. Read them fresh before every change, so
// one chat never undoes what another one saved.
export async function loadPrefs($: EngineInterface): Promise<void> {
  const saved = (await $.store.get('prefs')) as Prefs | undefined

  if (saved !== undefined && Array.isArray(saved.off) && Array.isArray(saved.words)) {
    await setPrefs($, () => saved)
  }
}

// The person's own files.
const mine = atom({ plugin: 'cube-buddy', key: 'mine' } as const, [], { shape: 'mine-1' })
export async function getMine($: EngineInterface): Promise<readonly Mine[]> {
  return read($, mine)
}
export async function setMine($: EngineInterface, edit: (was: readonly Mine[]) => readonly Mine[]): Promise<void> {
  await update($, mine, edit)
}

// Free columns beside the message box. -1 until the app has said.
const room = atom({ plugin: 'cube-buddy', key: 'room' } as const, -1)
export async function getRoom($: EngineInterface): Promise<number> {
  return read($, room)
}
export async function setRoom($: EngineInterface, edit: (was: number) => number): Promise<void> {
  await update($, room, edit)
}

// The open tab of the settings.
const tab = atom({ plugin: 'cube-buddy', key: 'tab' } as const, 'Look')
export async function getTab($: EngineInterface): Promise<string> {
  return read($, tab)
}
export async function setTab($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, tab, edit)
}

// The visual being looked at in the settings.
const preview = atom({ plugin: 'cube-buddy', key: 'preview' } as const, '')
export async function getPreview($: EngineInterface): Promise<string> {
  return read($, preview)
}
export async function setPreview($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, preview, edit)
}

// The visual chosen for a new word.
const draft = atom({ plugin: 'cube-buddy', key: 'draft' } as const, 'mischief')
export async function getDraft($: EngineInterface): Promise<string> {
  return read($, draft)
}
export async function setDraft($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, draft, edit)
}

// A short note in the settings.
const message = atom({ plugin: 'cube-buddy', key: 'message' } as const, '')
export async function getMessage($: EngineInterface): Promise<string> {
  return read($, message)
}
export async function setMessage($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, message, edit)
}

// The chat row that is live now, and whether the phone shows it.
const row = atom({ plugin: 'cube-buddy', key: 'row' } as const, { id: '', isSeen: false })
export async function getRow($: EngineInterface): Promise<Row> {
  return read($, row)
}
export async function setRow($: EngineInterface, edit: (was: Row) => Row): Promise<void> {
  await update($, row, edit)
}

// How full this chat is, the plan's limits, and until when it is fresh.
const chat = atom({ plugin: 'cube-buddy', key: 'chat' } as const, { used: 0, window: 0, limits: [], freshUntil: 0, redo: 0 }, { shape: 'chat-1' })
export async function getChat($: EngineInterface): Promise<Chat> {
  return read($, chat)
}
export async function setChat($: EngineInterface, edit: (was: Chat) => Chat): Promise<void> {
  await update($, chat, edit)
}

// What the numbers of all chats say together.
export const NO_HABITS: Habits = { chats: 0, jobs: 0, last: 0, small: 0, week: { chats: 0, jobs: 0, tokens: 0 } }
const habits = atom({ plugin: 'cube-buddy', key: 'habits' } as const, NO_HABITS, { shape: 'habits-1' })
export async function getHabits($: EngineInterface): Promise<Habits> {
  return read($, habits)
}
export async function setHabits($: EngineInterface, edit: (was: Habits) => Habits): Promise<void> {
  await update($, habits, edit)
}

// The one tip this chat may show by itself.
const nudge = atom({ plugin: 'cube-buddy', key: 'nudge' } as const, { tip: '', state: 'none' }, { shape: 'nudge-1' })
export async function getNudge($: EngineInterface): Promise<Nudge> {
  return read($, nudge)
}
export async function setNudge($: EngineInterface, edit: (was: Nudge) => Nudge): Promise<void> {
  await update($, nudge, edit)
}

// Whether the full table of numbers is open in the report.
const isTableOpen = atom({ plugin: 'cube-buddy', key: 'isTableOpen' } as const, false)
export async function getTableOpen($: EngineInterface): Promise<boolean> {
  return read($, isTableOpen)
}
export async function setTableOpen($: EngineInterface, edit: (was: boolean) => boolean): Promise<void> {
  await update($, isTableOpen, edit)
}

// What Claude said about its notes, for "safe to clear".
const claim = atom({ plugin: 'cube-buddy', key: 'claim' } as const, { job: '', notes: '', open: '', isHidden: false }, { shape: 'claim-1' })
export async function getClaim($: EngineInterface): Promise<Claim> {
  return read($, claim)
}
export async function setClaim($: EngineInterface, edit: (was: Claim) => Claim): Promise<void> {
  await update($, claim, edit)
}

// Which files are not committed, as the app last said.
const files = atom({ plugin: 'cube-buddy', key: 'files' } as const, { state: 'unknown', mine: [], others: 0 }, { shape: 'files-1' })
export async function getFiles($: EngineInterface): Promise<Files> {
  return read($, files)
}
export async function setFiles($: EngineInterface, edit: (was: Files) => Files): Promise<void> {
  await update($, files, edit)
}

// The office: what the cube knows about each helper, and what the rooms show.
const staff = atom({ plugin: 'cube-buddy', key: 'staff' } as const, { helpers: [], made: 0, mark: 0, gone: [] }, { shape: 'staff-2' })
export async function getStaff($: EngineInterface): Promise<Staff> {
  return read($, staff)
}
export async function setStaff($: EngineInterface, edit: (was: Staff) => Staff): Promise<void> {
  await update($, staff, edit)
}

const office = atom({ plugin: 'cube-buddy', key: 'office' } as const, { rooms: [], counts: '', hidden: '' }, { shape: 'office-2' })
export async function getOffice($: EngineInterface): Promise<Office> {
  return read($, office)
}
export async function setOffice($: EngineInterface, edit: (was: Office) => Office): Promise<void> {
  await update($, office, edit)
}

// The room the person has opened.
const roomAt = atom({ plugin: 'cube-buddy', key: 'roomAt' } as const, '')
export async function getRoomAt($: EngineInterface): Promise<string> {
  return read($, roomAt)
}
export async function setRoomAt($: EngineInterface, edit: (was: string) => string): Promise<void> {
  await update($, roomAt, edit)
}

// Tokens of this chat's jobs whose reports were let go, so the total goes on.
const earlier = atom({ plugin: 'cube-buddy', key: 'earlier' } as const, [], { shape: 'earlier-1' })
export async function getEarlier($: EngineInterface): Promise<readonly { id: string; tokens: Tokens }[]> {
  return read($, earlier)
}
export async function setEarlier($: EngineInterface, edit: (was: readonly { id: string; tokens: Tokens }[]) => readonly { id: string; tokens: Tokens }[]): Promise<void> {
  await update($, earlier, edit)
}
