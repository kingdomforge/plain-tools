// What a file was like at one moment.
export type Version =
  | { kind: 'file'; size: number; mtime: number }
  | { kind: 'none' }
  | { kind: 'uncopied'; size: number; mtime: number; why: string }

// The person's message the next changes belong to.
export type At = { id: string; time: number; text: string; point?: string }

export type ViewFile = { path: string; shown: string; what: 'changed' | 'deleted' | 'new' | 'nocopy'; why?: string }
export type ViewPoint = {
  id: string
  title: string
  later: number // messages after this one that putting it back also undoes
  fresh: boolean // worth a button above the message box
  changed: number
  deleted: number
  made: number
  nocopy: number
  files: ViewFile[]
  more: number
  isUndo: boolean // made by "Put it back" itself
}
// A version made between two of Claude's changes: `at` is its copy, or `why` there is none.
export type Kept = { shown: string; when: string; at?: string; why?: string }
export type View = { points: ViewPoint[]; older: number; kept: Kept[] }

// What the last look at the folder found that has no copy.
export type Notes = {
  folder: string
  broken: string
  big: string[]
  over: string[]
  notLooked: string[]
  leftOut: string[]
  links: string[]
  failed: string[]
  outside: string[]
  late: boolean
  cut: boolean // a command or an edit never reported back
  open: boolean // a command of another chat has not reported back yet
  inside: boolean
  list: string // a text file naming everything with no copy
}

export type Ask =
  | { kind: 'putback'; from: string; path: string; files: number; listed: string[] }
  | { kind: 'clear'; dirs: string[]; messages: number; files: number; bytes: number; before: string }

export type Panel = { open: string[]; page: number; shown: number; ask: Ask | null; said: string; space: string; copies: string }

declare module 'claude-code' {
  interface PluginState {
    'put-it-back': {
      at: Shaped<At | null>
      view: Shaped<View>
      notes: Shaped<Notes>
      panel: Shaped<Panel>
    }
  }
}
