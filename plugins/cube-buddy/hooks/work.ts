// WHAT THE CUBE ACTS OUT. One line for each kind of real work:
//   name     the plain words for the step
//   visuals  the visuals that fit (empty = any visual fits)
//   words    our own words for this work, each with its visual
//   many     its name in the work report
//   means    what it is, in plain words, for the work report
export type WorkId = 'thinking' | 'asking' | 'reading' | 'writing' | 'command' | 'web' | 'helpers' | 'skill' | 'tool'
type Kind = { id: WorkId; name: string; many: string; means: string; match: RegExp; visuals: string[]; words: [word: string, visual: string][] }

export const KINDS: readonly Kind[] = [
  { id: 'thinking', name: 'Thinking', many: 'Thinking', means: 'Working out what to do next.', match: /^$/, visuals: [], words: [['Brainstorming', 'thinking'], ['Dot-connecting', 'building'], ['Idea-juggling', 'mischief'], ['Daydreaming', 'nature']] },
  { id: 'asking', name: 'Asking you something', many: 'Asking you something', means: 'Claude needed your answer.', match: /^AskUserQuestion$|^ExitPlanMode$/, visuals: ['asking'], words: [] },
  { id: 'reading', name: 'Reading files', many: 'Reading files', means: 'Opening or searching files. This changes nothing.', match: /^(Read|Grep|Glob|LS)$/, visuals: ['thinking', 'lab', 'ruminating'], words: [['Bookworming', 'thinking'], ['Page-flipping', 'ruminating'], ['Clue-hunting', 'lab']] },
  { id: 'writing', name: 'Writing a file', many: 'Writing files', means: 'Making a new file or changing one.', match: /^(Edit|Write|MultiEdit|NotebookEdit)$/, visuals: ['building', 'computer', 'working'], words: [['Scribbling', 'computer'], ['Wordsmithing', 'working'], ['Blueprinting', 'building']] },
  { id: 'command', name: 'Running a command', many: 'Running commands', means: 'Short orders to your computer. Some only look, some change things.', match: /^(Bash|PowerShell)$/, visuals: ['computer', 'tinkering', 'cooking', 'percolating'], words: [['Button-mashing', 'computer'], ['Lever-pulling', 'tinkering'], ['Pot-stirring', 'cooking']] },
  { id: 'web', name: 'Looking on the web', many: 'Looking on the web', means: 'Searching for or opening web pages.', match: /web|browser|chrome|scrape|crawl|search/i, visuals: ['moving', 'nature'], words: [['Web-surfing', 'moving'], ['Globe-trotting', 'moving'], ['Fact-picking', 'nature']] },
  { id: 'helpers', name: 'Working with helpers', many: 'Working with helpers', means: 'Giving part of the job to another Claude.', match: /^(Agent|Task|Workflow|SendMessage)$/, visuals: ['working', 'dancing', 'mischief'], words: [['Team-huddling', 'dancing'], ['Crew-calling', 'working']] },
  { id: 'skill', name: 'Using a skill', many: 'Using skills', means: 'Following saved instructions for a kind of job.', match: /^Skill$/, visuals: ['magic'], words: [['Spell-casting', 'magic'], ['Trick-learning', 'magic']] },
  { id: 'tool', name: 'Using a tool', many: 'Using other tools', means: 'Anything else, such as a connected app.', match: /./, visuals: ['tinkering', 'lab', 'magic'], words: [['Gadgeteering', 'tinkering'], ['Toolbox-diving', 'tinkering']] },
]

export const kindOf = (tool: string): Kind =>
  KINDS.find(kind => kind.match.test(tool)) ?? (KINDS[KINDS.length - 1] as Kind)

const short = (text: string, most = 42): string => {
  const line = text.replace(/\s+/g, ' ').trim()

  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line
}

// The real step in plain words, such as "Reading LESSONS.md". It never shows a
// command itself or a full folder path, because those can hold private things.
export function stepOf(tool: string, args: Record<string, unknown>): string {
  const text = (key: string): string => (typeof args[key] === 'string' ? (args[key] as string) : '')
  const file = (text('file_path') || text('notebook_path')).split(/[\\/]/).pop() ?? ''
  const { id, name } = kindOf(tool)

  if ((id === 'command' || id === 'helpers') && text('description') !== '') {
    return short(text('description'))
  }
  if (id === 'reading') {
    return tool === 'Read' && file !== '' ? short(`Reading ${file}`) : 'Searching the files'
  }
  if (id === 'writing' && file !== '') {
    return short(`${tool === 'Write' ? 'Writing' : 'Changing'} ${file}`)
  }
  if (id === 'web') {
    const site = /^https?:\/\/(?:www\.)?([^/?#:]+)/.exec(text('url'))?.[1]

    return site !== undefined ? short(`Visiting ${site}`) : text('query') !== '' ? short(`Searching for ${text('query')}`) : name
  }
  if (id === 'skill' && text('skill') !== '') {
    return short(`Using ${text('skill').split(':').pop()}`)
  }

  return name
}
