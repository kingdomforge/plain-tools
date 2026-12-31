// What the mod remembers while a chat is open.
export type Mode = 'resting' | 'working' | 'waiting' | 'asking' | 'done'

// One background task or helper: it gets its own small cube. `isHelper`: it was
// started as a helper, which has a workstation instead when those are on.
export type Task = { id: string; name: string; isDone: boolean; isHelper?: boolean }

// The step list that Claude keeps while it works. `from`: the step the cube came
// from, -1 for the start of the path. `isOn`: the cube is on the path now.
export type PathStep = { name: string; state: 'todo' | 'now' | 'done' }
export type Path = { steps: PathStep[]; isOn: boolean; from: number; movedAt: number }

// What the big cube is doing right now.
export type Now = {
  mode: Mode
  tool: string
  // The real step in plain words, such as "Reading LESSONS.md".
  step: string
  word: string
  visual: string
  floor: number
  // The workstation of the step, when one fits.
  scene?: Scene
}

// Every choice a person can change. The list itself is in hooks/settings.ts.
export type Prefs = {
  choices: Record<string, string>
  off: string[]
  words: { word: string; visual: string }[]
  // Words Claude made for this person's kind of work.
  job?: { name: string; words: JobWord[] }
}

// A word for one step of the work, with the visual that goes with it.
export type JobWord = { step: string; word: string; visual: string }

// Tokens are the small pieces of text that Claude reads and writes.
//   fresh    read as new          saved   read, and kept ready for the next step
//   reread   reused from before   written  what Claude wrote
export type Tokens = { requests: number; fresh: number; saved: number; reread: number; written: number }

// How this chat stands right now. A 0 means: the app hasn't said.
export type Chat = {
  used: number
  window: number
  limits: { kind: string; percent: number; resetsAt: number }[]
  // Until when Claude can reuse the chat at the lower rate, and how much it
  // reads again after that.
  freshUntil: number
  redo: number
  // What goes along in every step before the person has said a word. `room`: how
  // much the app lets a chat hold, which can be less than the model's `window`.
  setup?: { window: number; room: number; instructions: number; longest: string; longestTokens: number; tools: number }
}

// One job as it is kept between chats: numbers and the model's name, no text.
export type SavedJob = { id: string; at: number; model: string; effort: string; steps: number; changed: number; tokens: Tokens }
export type SavedChat = { at: number; isNudged: boolean; jobs: SavedJob[] }
// What all the kept chats say together. `small` of the `last` jobs were small.
export type Habits = { chats: number; jobs: number; last: number; small: number; week: { chats: number; jobs: number; tokens: number } }
// The one tip that shows by itself in a chat.
export type Nudge = { tip: string; state: 'none' | 'showing' | 'over' }

// The facts of one job, from the person's message until Claude is done.
export type Report = {
  id: string
  ask: string
  state: 'working' | 'done' | 'stopped' | 'broken'
  ms: number
  // How often Claude did each kind of work. The kinds are in hooks/work.ts.
  steps: Record<string, number>
  byHelpers: number
  files: { path: string; isNew: boolean; plus: number; minus: number }[]
  // Commands that only looked, and the names of those that may have changed things
  // ('' for one that Claude gave no name).
  looked: number
  commands: string[]
  // Connected tools that may have changed something outside the person's files.
  outside: string[]
  problems: string[]
  // Counted since the token part exists; helpers are part of `tokens`.
  tokens?: Tokens
  helperTokens?: number
  model?: string
  effort?: string
  // The card as it stood when a newer job began. The newest report's card is
  // worked out from its steps each time it is drawn. A report saved by an older
  // version of the cube has neither.
  card?: Card
  cardAll?: Card
}

// THE CARD "Is it really done?". One check inside a command, and how it ended.
export type Outcome = 'clean' | 'failed' | 'unclear' | 'running'
export type Check = {
  name: string
  // The files and folders the command names, what it leaves out by, and what a
  // later run must have too.
  on: string[]
  only: string[]
  need: string[]
  isNarrow: boolean
  // Narrow, and the command itself names the part: a file, folder or filter.
  isPart?: boolean
  isShifting: boolean
  // Its own failure would not show.
  isHidden: boolean
  // The folder as the command names it, and as worked out ('' can't be told).
  dir: string
  at: string
  outcome: Outcome
  // It was stopped or cut off, so it has no result.
  isCut?: boolean
}
// One step of a job, cut to what the card needs.
export type Step = {
  id: string
  tool: string
  // The same key means: the same step again.
  key: string
  state: 'run' | 'ok' | 'error' | 'cut'
  file?: string
  isNew?: boolean
  isHelper?: boolean
  // Refused: by you, or by a safety rule.
  who?: 'you' | 'rule'
  // A command: its words (cut), its name, the programs it starts, its checks.
  cmd?: string
  label?: string
  runs?: string
  checks?: Check[]
  isQuietCommand?: boolean
  isShowing?: boolean
  isWrittenAfter?: boolean
  // Background work, and how it ended.
  task?: string
  end?: string
  isWeb?: boolean
  isPicture?: boolean
  outside?: string
  checker?: string
  // Set when Git was compared before and after: the files that changed.
  git?: 'seen'
  // Its files are named by a later command that changed them again.
  isNamedLater?: boolean
  changed?: { path: string; isGone?: boolean }[]
}
export type CardLine = { text: string; note?: string }
export type Card = {
  isQuiet: boolean
  isOwnNotes: boolean
  level: 'stopped' | 'notDone' | 'notChecked' | 'clear'
  lists: { checked: CardLine[]; notChecked: CardLine[]; notDone: CardLine[]; look: CardLine[] }
}
// What the card remembers of one job, kept in the app.
export type Log = {
  job: string
  // The folder the job started in.
  base: string
  steps: Step[]
  answer: string
  openSteps: string[]
  // Claude kept a step list in this job.
  hasList: boolean
  // The cube didn't see the whole job.
  isPartial: boolean
  // A helper worked in its own copy of the project, or the folder moved.
  isHelperLost: boolean
}

// What Claude said about its notes, and in which job. A newer job makes it old.
export type Claim = { job: string; notes: string; open: string; isHidden: boolean }
// Files that are not committed: the ones Claude changed, and how many others.
//   none  the folder keeps no versions    unknown  the app couldn't say
export type Files = { state: 'none' | 'unknown' | 'known'; mine: string[]; others: number }

// The row in the chat. `isSeen`: the phone says it is on the screen now.
export type Row = { id: string; isSeen: boolean }
// One of the person's own files. `problem` says why it can't be used.
export type Mine = { name: string; kind: 'svg' | 'png'; problem: string }

// THE OFFICE. One helper (subagent) of this chat, as the cube knows it.
// `scene` is decided when the step starts, so nothing more of it has to be kept.
export type OfficeCall = { call: string; tool: string; step: string; scene: Scene }
export type Helper = {
  id: string
  // The task name Claude gave it, and what kind of helper it is.
  task: string
  kind: string
  // The state the app gives: pending, running, waiting, idle, completed, failed
  // or killed. Empty until the app's list has named the helper.
  status: string
  parent: string
  isListed: boolean
  tint: number
  // Working time: what earlier turns took, and since when this one runs.
  workedMs: number
  since: number
  // How its turn ended, if the cube heard it.
  heard: string
  // When it last gave a sign of life, asked Claude, and ended a step.
  newsAt: number
  askedAt: number
  doneAt: number
  // Steps running now, the newest step, how many, and the last five.
  open: OfficeCall[]
  now: OfficeCall | null
  steps: number
  last: string[]
  // Commands of its own that go on in the background.
  behind: string[]
  // A step Claude is still writing: the call has begun, the step has not run.
  coming: OfficeCall | null
  // When the app first said that it had ended; 0 while it has not.
  endedAt: number
  // Its room has gone, but its workstation stays for a moment.
  isRoomless?: boolean
}
// `mark`: when the person last wrote. `gone`: helpers that made room since.
export type Staff = { helpers: Helper[]; made: number; mark: number; gone: string[] }

export type Sign = 'Working' | 'Quiet for 5 minutes' | 'Waiting' | 'Asleep' | 'Finished' | 'Stopped' | 'Failed'
export type Scene = 'thinking' | 'code' | 'paper' | 'edit' | 'read' | 'search' | 'web' | 'command' | 'test' | 'film' | 'save' | 'helpers' | 'skill' | 'asking' | 'neutral' | 'waiting' | 'asleep' | 'finished' | 'stopped' | 'failed'
// What one room shows. The drawing uses nothing but this.
export type Room = { id: string; task: string; kind: string; sign: Sign; line: string; scene: Scene; tint: number; worked: string; quiet: string; steps: number; last: string[] }
export type Office = { rooms: Room[]; counts: string; hidden: string; desks?: Desk[]; faceless?: { id: string; name: string }[] }
// One helper's workstation where the person looks: beside the chat or above the
// message box. They stand in the order in which they came.
export type Desk = { id: string; name: string; line: string; scene: Scene; sign: Sign; tint: number }

declare module 'claude-code' {
  interface PluginState {
    'cube-buddy': {
      now: Shaped<Now>
      tasks: Shaped<Task[]>
      path: Shaped<Path>
      reports: Shaped<Report[]>
      logs: Shaped<Log[]>
      reportAt: string
      seenReport: string
      prefs: Shaped<Prefs>
      room: number
      tab: string
      draft: string
      message: string
      preview: string
      row: Row
      mine: Shaped<Mine[]>
      chat: Shaped<Chat>
      habits: Shaped<Habits>
      nudge: Shaped<Nudge>
      isTableOpen: boolean
      claim: Shaped<Claim>
      files: Shaped<Files>
      staff: Shaped<Staff>
      office: Shaped<Office>
      roomAt: string
      earlier: Shaped<{ id: string; tokens: Tokens }[]>
    }
  }
}
