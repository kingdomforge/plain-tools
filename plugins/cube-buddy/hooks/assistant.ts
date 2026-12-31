// CLAUDE CAN CHANGE THE CUBE. The person asks in plain words, on the PC or the
// phone ("make my cube blue", "words for a baker"), and Claude uses this tool.
import type { EngineInterface, On } from 'claude-code'

import type { JobWord, Prefs } from '../types'
import { JOBS } from './jobs'
import { getNow, getPrefs, getReports, getRoom, getTasks, loadPrefs, setNow, setPrefs } from './memory'
import { moreOf } from './report/panel'
import { asText, partKey } from './report/parts'
import { hearClaim } from './safe/check'
import { choice, SETTINGS, START } from './settings'
import { where } from './places/where'
import { refresh } from './signals'
import { PLAY, visualOf } from './visuals/index'
import { KINDS } from './work'

export const TOOL = 'mcp__cube-buddy__cube'
// Where the app has asked for a drawing since the mod started.
export const drawnAt = new Map<string, number>()
export const sawPlace = (surface: string, place: string): void => {
  drawnAt.set(`${surface}: ${place}`, (drawnAt.get(`${surface}: ${place}`) ?? 0) + 1)
}

const VISUALS = PLAY.map(one => one.id)
const STEPS = KINDS.map(one => one.id).filter(id => id !== 'asking')

export async function offerTool($: EngineInterface): Promise<void> {
  await $.tool.register({
    name: 'cube',
    title: 'Cube settings',
    searchHint: 'cube buddy mascot look color words visuals settings work report safe to clear save notes',
    whenToUse: 'The person asks to change their cube: its look, color, place, words, or words for their kind of work. Or they ask for the work report, or if this chat is safe to clear.',
    description: [
      'Changes the person\'s cube, the little character that shows what you are doing. Use it only when the person asks to change or check the cube.',
      'settings: choices by key. ' + SETTINGS.filter(one => one.options.length > 0).map(one => `${one.key} (${one.label}): ${one.options.map(option => option.value).join('|')}`).join('; ') + '. ownColor takes #rrggbb and needs color=own.',
      'work_name with work_words: words made for the person\'s kind of work, 1 to 3 per step, short, playful, ending in -ing, fitting that job and that step. They replace the earlier made list and turn it on.',
      'say: one word to show right now, with a fitting visual. start_over: back to the first settings.',
      'report: true gives the last finished work report of this chat as text, counted by the cube itself. Pass it on as it is, and add nothing to its numbers.',
      'safe_check: use it last, after you wrote this chat\'s decisions and open steps in the project\'s notes, and committed the files you changed if the folder uses Git and the person asked for that. notes: where you wrote it. open: what is still open. The cube checks the files itself and answers if the chat is safe to clear. Never say it before it is true, and pass on the answer.',
      'With no input it changes nothing. It always answers with the settings and where the cube has been drawn.',
    ].join('\n'),
    inputSchema: {
      type: 'object',
      properties: {
        settings: { type: 'object', additionalProperties: { type: 'string' } },
        work_name: { type: 'string', description: 'The kind of work, such as "Baker"' },
        work_words: { type: 'array', maxItems: 40, items: { type: 'object', required: ['step', 'word', 'visual'], properties: {
          step: { type: 'string', enum: STEPS }, word: { type: 'string' }, visual: { type: 'string', enum: VISUALS },
        } } },
        say: { type: 'object', required: ['word', 'visual'], properties: { word: { type: 'string' }, visual: { type: 'string', enum: VISUALS } } },
        start_over: { type: 'boolean' },
        report: { type: 'boolean' },
        safe_check: { type: 'object', required: ['notes'], properties: { notes: { type: 'string' }, open: { type: 'string' } } },
      },
    },
  })
}

export const cleanWord = (text: unknown): string =>
  typeof text === 'string' ? text.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 24) : ''

type Ask = { settings?: Record<string, unknown>; work_name?: unknown; work_words?: unknown; say?: { word?: unknown; visual?: unknown }; start_over?: unknown; report?: unknown; safe_check?: { notes?: unknown; open?: unknown } }

// Checks everything Claude sent; what doesn't fit is left out and named.
export function applyAsk(saved: Prefs, ask: Ask): { prefs: Prefs; refused: string[] } {
  const refused: string[] = []
  let prefs: Prefs = ask.start_over === true ? START : saved

  for (const [key, value] of Object.entries(ask.settings ?? {})) {
    const options = SETTINGS.find(one => one.key === key)?.options
    const isFine = typeof value === 'string' && (
      key === 'ownColor' ? /^#[0-9a-f]{6}$/i.test(value)
        : key === 'favorite' ? VISUALS.includes(value)
          : options?.some(one => one.value === value) === true)

    if (isFine) {
      prefs = { ...prefs, choices: { ...prefs.choices, [key]: value } }
    } else {
      refused.push(`${key}=${String(value)}`)
    }
  }
  if (Array.isArray(ask.work_words)) {
    const words: JobWord[] = []

    for (const one of ask.work_words.slice(0, 40) as Partial<JobWord>[]) {
      const word = cleanWord(one.word)

      if (word !== '' && STEPS.some(id => id === one.step) && VISUALS.includes(one.visual ?? '')) {
        words.push({ step: one.step as string, word, visual: one.visual as string })
      } else {
        refused.push(`word ${String(one.word)}`)
      }
    }
    if (words.length > 0) {
      prefs = { ...prefs, job: { name: cleanWord(ask.work_name) || 'My work', words }, choices: { ...prefs.choices, job: 'made' } }
    }
  }

  return { prefs, refused }
}

export function serveTool(on: On): void {
  on('tool.run', { tool: TOOL }, async ($, e) => {
    const ask = e as unknown as Ask

    if (ask.safe_check !== undefined) {
      return { result: await hearClaim($, ask.safe_check) } as never
    }
    if (ask.report === true) {
      const saved = await getPrefs($)
      const last = (await getReports($)).findLast(one => one.state !== 'working')

      return { result: last === undefined ? 'No finished work in this chat yet.' : asText(last, await moreOf($, last, true), id => choice(saved, partKey(id)) === 'on') } as never
    }
    await loadPrefs($)
    const { prefs, refused } = applyAsk(await getPrefs($), ask)
    await setPrefs($, () => prefs)
    await $.store.set('prefs', prefs)
    await refresh($)
    const word = cleanWord(ask.say?.word)

    if (word !== '' && VISUALS.includes(String(ask.say?.visual))) {
      await setNow($, was => ({ ...was, mode: 'working', word: `${word}…`, visual: String(ask.say?.visual) }))
    }
    const now = await getNow($)
    const job = prefs.choices['job'] === 'made' ? prefs.job : JOBS[prefs.choices['job'] ?? '']
    const room = await getRoom($)
    const spot = where(prefs, room, false)
    const lines = [
      refused.length > 0 ? `Left out, not valid: ${refused.join(', ')}` : 'Saved.',
      `Changed settings: ${JSON.stringify(prefs.choices)}`,
      `Words for work: ${job === undefined || job.words.length === 0 ? 'general' : `${job.name} (${job.words.map(one => one.word).join(', ')})`}`,
      `Showing now: ${now.word || visualOf(now.visual).name} (${now.visual}). Background tasks: ${(await getTasks($)).filter(one => !one.isDone).length}`,
      `On the computer the cube stands ${spot.corner > 0 ? `beside the chat, ${spot.corner} points wide` : spot.isAbove ? 'above the message box' : 'nowhere (hidden)'}; free columns beside the message box: ${room < 0 ? 'not said yet' : room}`,
      `Asked for by the app since the mod started: ${[...drawnAt].map(([place, times]) => `${place} ${times}x`).join(', ') || 'nowhere yet'}`,
    ]

    const text = lines.join('\n')

    // The app takes plain text here, and refuses an object.
    return { result: text } as never
  })
}
