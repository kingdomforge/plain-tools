// WHAT IS CLAUDE DOING? This file only listens and remembers. It draws nothing.
import type { EngineInterface, On } from 'claude-code'

import type { Mine, Mode, Now, Prefs, Scene, Task } from '../types'
import { getChat, getNow, getPrefs, getTasks, setNow, setRow, setTasks } from './memory'
import { helperBegins, helperRests, helperThinks, helperWrites, lookAtOffice, makeRoom, openOffice, watchStep, workOver } from './office/facts'
import { HOLD, sceneFor, sceneOf } from './office/view'
import { layGround } from './places/ground'
import { beginJob, countStep, endJob, finishTask, hearPrompt, hearRan, hearRuled, hearRuledInput, hearVerdict, noteList } from './report/facts'
import { endList, followList, isListTool, leavePath } from './path/steps'
import { checkFiles } from './safe/check'
import { choice, SETTINGS } from './settings'
import { filesByName, keysOf, plainName } from './mine'
import { FLOORS } from './visuals/house'
import { countRequest, measure, weighSetup } from './tokens/count'
import { endNudge, maybeNudge } from './tokens/nudge'
import { saveJob } from './tokens/saved'
import { DESKS, PLAY, visualOf } from './visuals/index'
import { JOBS } from './jobs'
import { kindOf, stepOf } from './work'

let wordAt = 0
let waitingSince = 0
let endedAt = 0
// Whether the last message came from the person, not from a task or a timer.
let isSpoken = false
const PERSON = ['composer', 'bridge', 'sdk', 'channel', 'slack-ping']

const anyOf = <T>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)]

// The workstations of plain work: the words made for the person's kind of work
// may go with these. A test, a film or saving is its own thing.
const PLAIN_DESKS: readonly Scene[] = ['thinking', 'read', 'search', 'code', 'paper', 'edit', 'command', 'web', 'helpers', 'skill', 'neutral']
// The visuals that mean thinking, for when its desk is switched off.
const THINKING = ['thinking', 'ruminating']

// A visual that fits the work, and one of its words. With "The real work" it is
// the desk of the step, while that desk is on, and not the word `last` shown
// there if it has another.
export function pick(saved: Prefs, tool: string, scene?: Scene, last = ''): { visual: string; word: string } {
  const isOn = (id: string): boolean => !saved.off.includes(id)
  const chosenMeaning = choice(saved, 'meaning')
  const isReal = chosenMeaning === 'real' && scene !== undefined
  const own = saved.choices['job'] === 'made' ? saved.job : JOBS[saved.choices['job'] ?? '']

  if (isReal && (isOn(`${scene}-desk`) || (scene === 'thinking' && !THINKING.some(isOn)))) {
    const desk = visualOf(`${scene}-desk`)
    const other = (words: readonly string[]): readonly string[] => {
      const rest = words.filter(one => `${one}…` !== last)

      return rest.length > 0 ? rest : words
    }
    const job = PLAIN_DESKS.includes(scene) ? (own?.words ?? []).filter(one => one.step === kindOf(tool).id).map(one => one.word) : []
    const word = anyOf(other(job.length > 0 && Math.random() < 0.7 ? job : desk.words))!

    return { visual: desk.id, word: `${word}…` }
  }
  // A desk that is switched off makes way for the old fitting visual.
  const meaning = chosenMeaning === 'real' ? 'both' : chosenMeaning
  const fits = isReal && scene === 'thinking' ? THINKING : kindOf(tool).visuals
  const everything = PLAY.filter(one => isOn(one.id))
  const fitting = meaning === 'both' ? everything.filter(one => fits.includes(one.id)) : []
  const favorite = meaning === 'one' ? visualOf(choice(saved, 'favorite') || 'cooking') : undefined
  const pool = fitting.length > 0 ? fitting : everything.length > 0 ? everything : PLAY
  const kind = kindOf(tool)
  // Thinking takes only words whose picture means thinking.
  const isFit = (visual: string): boolean => isOn(visual) && (!(isReal && scene === 'thinking') || THINKING.includes(visual))
  const job = (own?.words ?? []).filter(one => one.step === kind.id && isFit(one.visual))
  const ours = kind.words.map(([word, visual]) => ({ word, visual })).filter(one => isFit(one.visual))

  // Words for the person's own work come first, then our words for this step,
  // then the big list, so it stays varied.
  if (meaning !== 'one' && job.length > 0 && Math.random() < 0.7) {
    const { word, visual } = anyOf(job)!

    return { visual, word: `${word}…` }
  }
  if (meaning === 'both' && ours.length > 0 && Math.random() < 0.4) {
    const { word, visual } = anyOf(ours)!

    return { visual, word: `${word}…` }
  }
  // Every word gets the same chance, so visuals with more words show more often.
  const words = (favorite === undefined ? pool : [favorite]).flatMap(one => [
    ...one.words.map(word => ({ visual: one.id, word })),
    ...saved.words.filter(own => own.visual === one.id).map(own => ({ visual: one.id, word: own.word })),
  ])
  const chosen = anyOf(words) ?? { visual: 'computer', word: 'Working' }

  return { visual: chosen.visual, word: `${chosen.word}…` }
}

// A workstation for each step a tool can lead to, with a tool that leads there.
// A connected tool with "search" in its name looks on the web, at the Tool desk.
const STEPS_SEEN: readonly (readonly [Scene, string])[] = [
  ['thinking', ''], ['read', 'Read'], ['search', 'Grep'], ['code', 'Write'], ['paper', 'Write'], ['edit', 'Edit'],
  ['web', 'WebSearch'], ['command', 'Bash'], ['test', 'Bash'], ['film', 'Bash'], ['save', 'Bash'], ['helpers', 'Agent'],
  ['skill', 'Skill'], ['neutral', 'mcp__x'], ['neutral', 'mcp__x__search'], ['asking', 'AskUserQuestion'],
]

type Moment = Pick<Now, 'mode' | 'visual' | 'word'>

// Everything the cube can be showing with these settings: the mode, the picture
// and the word. It follows pick() and show().
function momentsOf(saved: Prefs): Moment[] {
  const isOn = (id: string): boolean => !saved.off.includes(id)
  const meaning = choice(saved, 'meaning')
  const own = saved.choices['job'] === 'made' ? saved.job : JOBS[saved.choices['job'] ?? '']
  const found = new Map<string, Moment>()
  const add = (visual: string, words: readonly string[], mode: Mode = 'working'): void => {
    for (const word of words) found.set(`${mode} ${visual} ${word}`, { mode, visual, word })
  }

  for (const mode of ['resting', 'asking', 'done', 'waiting'] as const) {
    const { visual, word } = stillOf(saved, mode)
    add(visual, [word], mode)
  }
  // The calm cube beside a card that says something is not done.
  add('resting', ['All done!'], 'done')

  for (const [scene, tool] of STEPS_SEEN) {
    const kind = kindOf(tool)
    const jobs = (own?.words ?? []).filter(one => one.step === kind.id)

    if (meaning === 'real' && (isOn(`${scene}-desk`) || (scene === 'thinking' && !THINKING.some(isOn)))) {
      const isPlain = PLAIN_DESKS.includes(scene)
      add(`${scene}-desk`, [...visualOf(`${scene}-desk`).words, ...(isPlain ? jobs.map(one => one.word) : [])])
      continue
    }
    const how = meaning === 'real' ? 'both' : meaning
    const isThinking = meaning === 'real' && scene === 'thinking'
    const fits = isThinking ? THINKING : kind.visuals
    const isFit = (id: string): boolean => isOn(id) && (!isThinking || THINKING.includes(id))
    const everything = PLAY.filter(one => isOn(one.id))
    const fitting = how === 'both' ? everything.filter(one => fits.includes(one.id)) : []
    const pool = how === 'one' ? [visualOf(choice(saved, 'favorite') || 'cooking')]
      : fitting.length > 0 ? fitting : everything.length > 0 ? everything : PLAY

    if (how !== 'one') {
      for (const one of jobs.filter(job => isFit(job.visual))) add(one.visual, [one.word])
    }
    if (how === 'both') {
      for (const [word, visual] of kind.words.filter(([, visual]) => isFit(visual))) add(visual, [word])
    }
    let isEmpty = true
    for (const one of pool) {
      const words = [...one.words, ...saved.words.filter(word => word.visual === one.id).map(word => word.word)]
      isEmpty &&= words.length === 0
      add(one.id, words)
    }
    if (isEmpty) add('computer', ['Working'])
  }

  return [...found.values()]
}

// Every name a person's own file can have and be seen with these settings.
export function namesSeen(saved: Prefs): Set<string> {
  return new Set(momentsOf(saved).flatMap(keysOf))
}

// Which of the person's files show at some moment with these settings. A file
// whose every moment has a file that goes first is not one of them.
export function filesShown(saved: Prefs, files: ReadonlyMap<string, Mine>): Set<Mine> {
  const shown = new Set<Mine>()

  for (const moment of momentsOf(saved)) {
    const name = keysOf(moment).find(one => files.has(one))

    if (name !== undefined) shown.add(files.get(name)!)
  }

  return shown
}

// For the tab "My own": for each file, what keeps it from showing, in plain
// words ('' when it can show), and a name that shows, as the example.
function reckon(saved: Prefs, list: readonly Mine[]): { why: string[]; example: string } {
  const files = filesByName(list)
  const known = new Map<string, Set<Mine>>()
  const shownWith = (more: Partial<Prefs>): Set<Mine> => {
    const prefs = { ...saved, ...more }
    const key = JSON.stringify(prefs)
    const found = known.get(key) ?? filesShown(prefs, files)
    known.set(key, found)

    return found
  }
  const chosen = (key: string, value: string): Prefs['choices'] => ({ ...saved.choices, [key]: value })
  const label = (key: string): string => SETTINGS.find(one => one.key === key)!.label
  const options = (key: string): readonly { value: string; label: string }[] => SETTINGS.find(one => one.key === key)!.options
  const MEANINGS = [['both', 'Loosely'], ['real', 'The real work'], ['fun', 'Anything, just for fun']] as const
  // Every other setting that changes what can show.
  const others = [
    ...MEANINGS.map(([value, said]) => ({ key: 'meaning', value, said })),
    ...['house', 'job'].flatMap(key => options(key).map(one => ({ key, value: one.value, said: one.label }))),
  ]
  const seen = namesSeen(saved)

  const whyOf = (file: Mine): string => {
    const name = plainName(file.name)
    const shows = (more: Partial<Prefs>): boolean => shownWith(more).has(file)

    if (shows({})) {
      return ''
    }
    if (files.get(name) !== file || seen.has(name)) {
      return 'Does not show: another of your files goes first'
    }
    for (const [value, said] of MEANINGS) {
      if (shows({ choices: chosen('meaning', value) })) {
        const desk = DESKS.find(one => shows({ off: [...saved.off, one.id] }))
        const orDesk = desk === undefined ? '' : `, or when the ${desk.name} is off (tab 'Visuals')`

        return `Shows when '${label('meaning')}' is '${said}'${orDesk}`
      }
    }
    for (const key of ['house', 'job']) {
      const other = options(key).find(one => shows({ choices: chosen(key, one.value) }))

      if (other !== undefined) {
        return `Shows when '${label(key)}' is '${other.label}'`
      }
    }
    // A switched-off picture: alone, or together with one other setting.
    const off = "Does not show: its picture is switched off (tab 'Visuals')"

    if (shows({ off: [] })) {
      return off
    }
    const also = others.find(one => shows({ off: [], choices: chosen(one.key, one.value) }))

    return also === undefined ? 'Does not show: nothing has this name with your settings' : `${off}. It also needs '${label(also.key)}' set to '${also.said}'`
  }
  const some = ['Scribbling', 'Brewing', ...visualOf(choice(saved, 'favorite') || 'cooking').words]

  return { why: list.map(file => (file.problem !== '' ? file.problem : whyOf(file))), example: some.find(one => seen.has(plainName(one))) ?? 'working' }
}

// Reckoned anew only when the settings or the files have changed.
let tab = { key: '', why: [] as string[], example: '' }
export function ownTab(saved: Prefs, list: readonly Mine[]): { why: readonly string[]; example: string } {
  const key = JSON.stringify([saved, list])

  if (key !== tab.key) tab = { key, ...reckon(saved, list) }

  return tab
}

const floorNow = (at: number): number =>
  Math.max(0, FLOORS.filter(seconds => at - waitingSince >= seconds * 1000).length - 1)

// The moments when no step shows. A question has a desk of its own too.
function stillOf(saved: Prefs, mode: Exclude<Mode, 'working'>): Pick<Now, 'visual' | 'word' | 'scene'> {
  if (mode === 'asking' && choice(saved, 'meaning') === 'real' && !saved.off.includes('asking-desk')) {
    return { scene: 'asking', visual: 'asking-desk', word: 'Your turn!' }
  }
  const isHouse = choice(saved, 'house') === 'grow'

  return {
    resting: { visual: 'resting', word: '' },
    asking: { visual: 'asking', word: 'Your turn!' },
    done: { visual: 'done', word: 'All done!' },
    waiting: isHouse ? { visual: 'house', word: 'Waiting…' } : { visual: 'napping', word: 'Napping…' },
  }[mode]
}

// `isAgain`: no new step, but the pace or a setting asks for a fresh look.
async function show($: EngineInterface, mode: Mode, tool = '', keepWord = false, step = '', scene?: Scene, isAgain = false): Promise<void> {
  const saved = await getPrefs($)
  const at = await $.clock.now()
  const isReal = choice(saved, 'meaning') === 'real'

  if (mode === 'working') {
    const before = await getNow($)
    const desk = scene ?? sceneOf(tool, '')
    // With the real work, a new step keeps the word only while the desk stays.
    const stays = !isAgain && (isReal ? before.scene === desk && before.word !== '' : keepWord)

    if (stays && before.mode === 'working') {
      await setNow($, was => ({ ...was, tool, step, scene: desk }))

      return
    }
    wordAt = at
    // Writing the answer has no tool: its words are those of writing.
    const last = isAgain ? before.word : ''
    await setNow($, () => ({ mode, tool, step, floor: 0, scene: desk, ...pick(saved, tool === '' && desk === 'paper' ? 'Write' : tool, desk, last) }))

    return
  }
  const still = stillOf(saved, mode)
  await setNow($, () => ({ mode, tool: '', step: '', floor: mode === 'waiting' ? floorNow(at) : 0, ...still }))
}

export async function refresh($: EngineInterface): Promise<void> {
  await layGround($)
  const { mode, tool, step, scene } = await getNow($)
  await show($, mode, tool, false, step, scene, true)
}

// The steps of the main chat that run now, oldest first, and when the last one
// ended.
type Shown = { tool: string; step: string; scene: Scene }
const openSteps = new Map<string, Shown>()
let steppedAt = 0
let calls = 0
// Claude is writing a call or an answer of the main chat, from its first piece to
// the end of that request: however long that takes, this is not "thinking". It
// says which of the two arrived last.
let isComing: false | 'call' | 'answer' = false
// What it writes, until that step begins: it shows while no step runs. `call`:
// the call's id, '' for the answer.
type Coming = Shown & { call: string }
let coming: Coming | undefined

const writingOver = (): void => {
  isComing = false
  coming = undefined
}

const ANSWER: Coming = { tool: '', step: 'Writing the answer', scene: 'paper', call: '' }

const showComing = ($: EngineInterface, one: Shown): Promise<void> => show($, 'working', one.tool, false, one.step, one.scene)

// A request of the main chat is over. What it wrote and no step has begun for
// waits like a step that has ended: "thinking" comes after the usual while.
async function requestOver($: EngineInterface): Promise<void> {
  const isLeft = coming !== undefined
  writingOver()

  if (isLeft) steppedAt = await $.clock.now().catch(() => steppedAt)
}

// A step ended while others still run: the cube goes to the newest of those,
// also while Claude writes.
async function backTo($: EngineInterface): Promise<boolean> {
  const still = [...openSteps.values()].at(-1)
  const { mode } = await getNow($)

  if (still === undefined || (mode !== 'working' && mode !== 'asking') || choice(await getPrefs($), 'meaning') !== 'real') {
    return false
  }
  const isAsking = kindOf(still.tool).visuals[0] === 'asking'
  await show($, isAsking ? 'asking' : 'working', still.tool, false, still.step, still.scene)

  return true
}

// Claude has begun to write a call: with the real work the picture changes now,
// before the step runs, with the plain name of the kind of step. While a step
// runs, it stays on that step.
async function writes($: EngineInterface, tool: string, call: string): Promise<void> {
  if (choice(await getPrefs($), 'meaning') !== 'real') {
    return
  }
  const { mode } = await getNow($)

  // A list of its own is not shown. It counts only under a question, which would
  // leave "thinking" behind when it is answered.
  if (mode !== 'asking' && (mode !== 'working' || isListTool(tool))) {
    return
  }
  const scene = sceneFor(tool, {})
  coming = { tool, step: scene === 'neutral' ? 'Using a tool' : kindOf(tool).name, scene, call }

  // A question stays up while it is open: the call shows once it is answered.
  if (mode === 'working' && openSteps.size === 0) {
    steppedAt = 0
    await showComing($, coming)
  }
}

// Claude writes to the person.
async function answers($: EngineInterface): Promise<void> {
  if (choice(await getPrefs($), 'meaning') !== 'real') {
    return
  }
  const { mode } = await getNow($)

  if (mode !== 'working' && mode !== 'asking') {
    return
  }
  coming = ANSWER

  if (mode === 'working' && openSteps.size === 0) {
    steppedAt = 0
    await showComing($, coming)
  }
}

type Piece = { kind: string; name?: string; id?: string; text?: string }

// One piece of Claude's answer as it arrives. `seen`: this request has already
// shown what it writes, so its later text changes nothing.
async function sawPiece($: EngineInterface, agentId: string | undefined, piece: Piece, seen: { isWriting: boolean }): Promise<void> {
  if (agentId === undefined && piece.kind === 'tool') {
    isComing = 'call'
  } else if (agentId === undefined && piece.kind === 'text' && textOf(piece.text).trim() !== '') {
    isComing = 'answer'
  }
  if (piece.kind === 'tool') {
    seen.isWriting = true
    if (agentId === undefined) {
      await writes($, textOf(piece.name), textOf(piece.id))
    } else {
      await helperWrites($, agentId, textOf(piece.name), textOf(piece.id))
    }
  } else if (piece.kind === 'text' && agentId === undefined && !seen.isWriting && textOf(piece.text).trim() !== '') {
    seen.isWriting = true
    await answers($)
  }
}

// Hands every piece on unchanged, then looks at it. Whatever goes wrong while
// looking, the stream goes on. The app would hand on the rest of the answer even
// without this (it leaves a hook that fails mid-stream), but then nothing of
// ours would run after it: no later desk, and no count of the tokens.
export async function* passing<C, R>(stream: AsyncGenerator<C, R>, see: (piece: C) => Promise<void>): AsyncGenerator<C, R> {
  let isDone = false

  try {
    for (;;) {
      const one = await stream.next()

      if (one.done === true) {
        isDone = true

        return one.value
      }
      yield one.value
      await see(one.value).catch(() => undefined)
    }
  } finally {
    if (!isDone) {
      await stream.return(undefined as R)
    }
  }
}

async function begin($: EngineInterface, task: Task): Promise<void> {
  if (waitingSince === 0) {
    waitingSince = await $.clock.now()
  }
  await setTasks($, list => [...list.filter(one => one.id !== task.id), task])
}

// The finished cube cheers, then the beat below clears it away.
async function finish($: EngineInterface, id: string): Promise<void> {
  const at = await $.clock.now()
  endings.set(id, at)
  await setTasks($, list => list.map(one => (one.id === id ? { ...one, isDone: true } : one)))
}
const endings = new Map<string, number>()

// Runs every few seconds: new words, a growing house, finished cubes leaving.
async function beat($: EngineInterface): Promise<void> {
  // Automatic jobs draw on no window, so there the cube does nothing.
  if ((await $.session.surfaces()).length === 0) {
    return
  }
  // The office looks again: helpers come and go, and some fall quiet.
  await lookAtOffice($)
  const at = await $.clock.now()
  const saved = await getPrefs($)
  const { mode, tool, step, floor } = await getNow($)
  const gone = [...endings].filter(([, ended]) => at - ended > 5500).map(([id]) => id)

  if (gone.length > 0) {
    gone.forEach(id => endings.delete(id))
    await setTasks($, list => list.filter(one => !gone.includes(one.id)))
  }
  const running = (await getTasks($)).filter(one => !one.isDone).length

  if (running === 0) {
    waitingSince = 0
  }
  const pace = Number(choice(saved, 'pace')) * 1000

  const { scene } = await getNow($)
  // No step for a while: Claude is thinking, and the picture says so.
  const isPondering = choice(saved, 'meaning') === 'real' && mode === 'working' && scene !== 'thinking' && openSteps.size === 0
    && !isComing && steppedAt > 0 && at - steppedAt >= HOLD

  if (isPondering) {
    steppedAt = 0
    await show($, 'working')
  } else if (mode === 'working' && pace > 0 && at - wordAt >= pace) {
    await show($, 'working', tool, false, step, scene, true)
  } else if (mode === 'waiting' && running === 0) {
    endedAt = at
    await show($, 'done')
  } else if (mode === 'waiting' && choice(saved, 'house') === 'grow' && floorNow(at) !== floor) {
    await show($, 'waiting')
  } else if (mode === 'done' && at - endedAt > 45_000) {
    await show($, 'resting')
  }
  const { freshUntil } = await getChat($)

  if (mode === 'resting' && freshUntil > 0 && freshUntil <= at) {
    await maybeNudge($, 'back')
  }
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

// How a background task ended, as its note says: an exit code, or 'stopped'.
const endOf = (note: string): string => {
  const status = note.match(/<status>([^<]*)<\/status>/)?.[1]?.trim()

  return note.match(/exit code (\d+)/)?.[1] ?? (status === 'completed' ? '0' : status === 'killed' || status === 'stopped' ? 'stopped' : '1')
}

export async function startListening($: EngineInterface): Promise<void> {
  await show($, 'resting')
  await openOffice($)
  $.clock.every(3000, () => beat($))
}

export function listen(on: On): void {
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      // Only the person's own message ends the tip, not a finished background task.
      const isNew = await beginJob($, e.turnId, e.text)

      openSteps.clear()
      steppedAt = 0
      writingOver()

      if (isNew) {
        await endNudge($)

        if (isSpoken) {
          await makeRoom($)
        }
      }
      await leavePath($, isNew)
      await show($, 'working')
      if (choice(await getPrefs($), 'phone') === 'chat') {
        // A row in the chat, under the person's message, for apps that draw it.
        const id = `turn-${e.turnId.replace(/[^\w-]/g, '')}`.slice(0, 64)
        await setRow($, () => ({ id, isSeen: false }))
        await $.ui.place({ id }).catch(() => undefined)
      }
    } else {
      await helperBegins($, e.agentId)
    }

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const isHelper = e.tool === 'Agent' || (e.tool as string) === 'Task'
    const args = e as unknown as Record<string, unknown>
    const name = textOf(args['description']) || kindOf(e.tool).name
    const callId = textOf(args['tool_use_id'])
    const isMain = args['agentId'] === undefined

    // Keeping its own list is not a step of the work, so the cube goes on as it was.
    const isList = isMain && isListTool(e.tool)

    const own = callId || `step-${calls++}`

    let wentBack = false

    if (isMain && !isList) {
      // Quick steps of the same kind keep the word, so the cube stays calm.
      const { tool } = await getNow($)
      const isAsking = kindOf(e.tool).visuals[0] === 'asking'
      const now = { tool: e.tool as string, step: stepOf(e.tool, args), scene: sceneFor(e.tool, args) }
      openSteps.set(own, now)
      // A call written after this one is still on its way.
      if (coming !== undefined && (callId === '' || coming.call === '' || coming.call === callId)) {
        coming = undefined
      }
      await show($, isAsking ? 'asking' : 'working', e.tool, tool !== '' && kindOf(tool) === kindOf(e.tool), now.step, now.scene)
    }
    if (isHelper && callId !== '') {
      await begin($, { id: callId, name, isDone: false, isHelper })
    }
    const counted = () => countStep($, e.tool, args, () => next(e), () => next.signal?.aborted === true)
    const run = () => (isMain ? counted() : watchStep($, textOf(args['agentId']), e.tool, args, counted))
    const ran = await run().finally(async () => {
      if (!openSteps.delete(own)) {
        return
      }
      if (openSteps.size === 0) {
        steppedAt = await $.clock.now()
        // Held back while this step ran: what Claude writes shows now.
        const { mode } = await getNow($)

        if (coming !== undefined && mode === 'working') {
          await showComing($, coming).catch(() => undefined)
        }
      } else {
        // Only a picture: a fault here must not take the step's result with it.
        wentBack = await backTo($).catch(() => false)
      }
    })
    const result = ('result' in ran ? ran.result : undefined) as Record<string, unknown> | undefined
    const background = textOf(result?.['backgroundTaskId']) || (isHelper && result?.['status'] === 'async_launched' ? textOf(result['agentId']) : '')

    if (isList) {
      await followList($, e.tool, args, ran)
      await noteList($)
    }
    // A task that Claude stops early leaves at once. It didn't finish, so no cheer.
    const stopped = e.tool === 'TaskStop' ? textOf(result?.['task_id']) : ''

    if (stopped !== '') {
      await setTasks($, list => list.filter(one => one.id !== stopped))
    }
    if (background !== '') {
      await setTasks($, list => list.filter(one => one.id !== callId))
      await begin($, { id: background, name, isDone: false, isHelper })
    } else if (isHelper && callId !== '') {
      await finish($, callId)
    }
    if (isMain && kindOf(e.tool).visuals[0] === 'asking' && !wentBack) {
      // Answered while Claude still writes: the cube shows what it writes. Text
      // after the question itself was not noted as coming, so it is named here.
      const shown = coming ?? (isComing === 'answer' ? ANSWER : undefined)
      await (shown === undefined ? show($, 'working') : showComing($, shown))
    }
    if (stopped !== '') {
      await workOver($, id => id === stopped)
      await finishTask($, stopped, 'stopped')
    }
    // A helper has started, handed in its work, or been stopped.
    if (isHelper || stopped !== '') {
      await lookAtOffice($)
    }

    return ran
  })

  // How the app decides about a step: the card tells "you said no" from "a
  // safety rule blocked it" by this, never by the words of an error.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    const { tool_use_id: id, approver } = e as { tool_use_id?: string; approver?: string }
    hearVerdict(id, verdict.decision, approver !== undefined)

    return verdict
  })
  on('classic.PermissionRequest', async ($, e, next) => {
    const answer = await next(e)

    // A settings hook that answers "no" is a rule, not you.
    if ((answer as { decision?: { behavior?: string } }).decision?.behavior === 'deny') {
      hearRuledInput(e.tool_name, e.tool_input)
    }

    return answer
  })
  on('classic.PermissionDenied', async ($, e, next) => {
    hearRuled(e.tool_use_id)

    return next(e)
  })
  // These two are heard only for a step that really ran.
  on('classic.PostToolUse', async ($, e, next) => {
    hearRan(e.tool_use_id)

    return next(e)
  })
  on('classic.PostToolUseFailure', async ($, e, next) => {
    hearRan(e.tool_use_id)

    return next(e)
  })

  // The app's own list of what still runs, each time Claude stops.
  on('classic.Stop', async ($, e, next) => {
    const real = e.background_tasks

    if (real !== undefined) {
      await workOver($, id => !real.some(task => task.id === id))
      const before = await getTasks($)
      await Promise.all(before.filter(one => !one.isDone && !real.some(task => task.id === one.id)).map(one => finish($, one.id)))
      for (const task of real.filter(one => !before.some(old => old.id === one.id))) {
        await begin($, { id: task.id, name: task.description || 'Background task', isDone: false })
      }
    }

    return next(e)
  })

  // A background task says that it has finished.
  on('prompt.submit', async ($, e, next) => {
    const { turnId, command } = e as { turnId?: string; command?: unknown }
    hearPrompt(e.origin.kind, turnId)
    isSpoken = PERSON.includes(e.origin.kind)
    // A message of the person's into a running job; a new one is seen at its start.
    if (isSpoken && turnId !== undefined && command === undefined) {
      await makeRoom($)
    }
    if (e.origin.kind === 'task-notification') {
      for (const block of e.text.split('<task-notification>')) {
        const id = block.match(/<task-id>([^<]+)<\/task-id>/)?.[1]?.trim()

        if (id === undefined) {
          continue
        }
        await finish($, id)
        await workOver($, one => one === id)
        await finishTask($, id, endOf(block))
      }
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      const isWaiting = (await getTasks($)).some(one => !one.isDone)
      endedAt = await $.clock.now()
      await endList($, e.reason)
      await show($, isWaiting ? 'waiting' : 'done')
      await endJob($, e.reason, e.durationMs, e.answer)
      // The numbers are an extra: if they fail, the rest goes on.
      await lookAtFiles($)
      await finishTokens($).catch(error => $.ui.log(`Cube: could not finish the token numbers (${String(error)})`))
    } else {
      await helperRests($, e.agentId, e.reason)
      await finishTask($, e.agentId, e.reason === 'answer' ? '0' : e.reason === 'aborted' ? 'stopped' : '1')
    }

    return next(e)
  })

  // Each request to Claude, with what it read and wrote.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) {
      await helperThinks($, e.agentId)
    }
    const seen = { isWriting: false }
    let ran
    try {
      ran = yield* passing(next(e), piece => sawPiece($, e.agentId, piece as Piece, seen))
    } finally {
      // Ended as usual, broken, or stopped by the person.
      if (e.agentId === undefined) await requestOver($)
    }
    await countRequest($, e, ran.usage).catch(() => undefined)

    return ran
  })

  // How full the chat is, the plan's limits, and until when it is fresh.
  on('session.measure', async ($, e, next) => {
    await measure($, e).catch(() => undefined)

    return next(e)
  })
}

// A moment later, so a big folder never holds up the chat.
async function lookAtFiles($: EngineInterface): Promise<void> {
  if ((await $.session.surfaces()).length > 0) {
    void $.clock.after(50, () => checkFiles($).catch(() => undefined))
  }
}

async function finishTokens($: EngineInterface): Promise<void> {
  if ((await $.session.surfaces()).length === 0) {
    return
  }
  await measure($, await $.session.usage())
  await weighSetup($)
  await saveJob($)
  await maybeNudge($, 'finish')
}
