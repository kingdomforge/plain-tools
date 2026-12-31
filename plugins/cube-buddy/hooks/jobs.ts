// WORDS FOR A KIND OF WORK. Each list has one or more words per step. To add a
// new kind of work, copy a list and change it. Claude can also write one: the
// person asks "make cube words for a baker", and Claude uses the cube's tool.
import type { JobWord } from '../types'

export const JOBS: Record<string, { name: string; words: JobWord[] }> = {
  creator: { name: 'Content creator', words: [
    { step: 'thinking', word: 'Storyboarding', visual: 'building' }, { step: 'thinking', word: 'Hook-hunting', visual: 'thinking' },
    { step: 'reading', word: 'Footage-diving', visual: 'lab' }, { step: 'writing', word: 'Script-doctoring', visual: 'computer' },
    { step: 'command', word: 'Rendering', visual: 'computer' }, { step: 'command', word: 'Scene-splicing', visual: 'tinkering' },
    { step: 'web', word: 'Trend-spotting', visual: 'moving' }, { step: 'helpers', word: 'Crew-directing', visual: 'working' },
    { step: 'skill', word: 'Movie-magicking', visual: 'magic' }, { step: 'tool', word: 'Lens-polishing', visual: 'tinkering' }] },
  coder: { name: 'Coder', words: [
    { step: 'thinking', word: 'Rubber-ducking', visual: 'thinking' }, { step: 'reading', word: 'Bug-hunting', visual: 'lab' },
    { step: 'writing', word: 'Refactoring', visual: 'building' }, { step: 'command', word: 'Compiling', visual: 'computer' },
    { step: 'web', word: 'Docs-diving', visual: 'moving' }, { step: 'helpers', word: 'Pair-programming', visual: 'dancing' },
    { step: 'skill', word: 'Regex-whispering', visual: 'magic' }, { step: 'tool', word: 'Wrench-turning', visual: 'tinkering' }] },
  student: { name: 'Student or teacher', words: [
    { step: 'thinking', word: 'Cramming', visual: 'thinking' }, { step: 'reading', word: 'Highlighting', visual: 'ruminating' },
    { step: 'writing', word: 'Essay-wrangling', visual: 'computer' }, { step: 'command', word: 'Number-crunching', visual: 'lab' },
    { step: 'web', word: 'Fact-hunting', visual: 'moving' }, { step: 'helpers', word: 'Study-grouping', visual: 'dancing' },
    { step: 'skill', word: 'Lightbulbing', visual: 'magic' }, { step: 'tool', word: 'Pencil-sharpening', visual: 'tinkering' }] },
  business: { name: 'Business', words: [
    { step: 'thinking', word: 'Strategizing', visual: 'building' }, { step: 'reading', word: 'Report-combing', visual: 'ruminating' },
    { step: 'writing', word: 'Memo-polishing', visual: 'computer' }, { step: 'command', word: 'Sheet-wrangling', visual: 'computer' },
    { step: 'web', word: 'Market-scouting', visual: 'moving' }, { step: 'helpers', word: 'Delegating', visual: 'working' },
    { step: 'skill', word: 'Deal-sweetening', visual: 'magic' }, { step: 'tool', word: 'Gear-greasing', visual: 'tinkering' }] },
  home: { name: 'Home and crafts', words: [
    { step: 'thinking', word: 'Daydreaming', visual: 'nature' }, { step: 'reading', word: 'Recipe-reading', visual: 'cooking' },
    { step: 'writing', word: 'List-making', visual: 'computer' }, { step: 'command', word: 'Oven-warming', visual: 'cooking' },
    { step: 'web', word: 'Treasure-hunting', visual: 'moving' }, { step: 'helpers', word: 'Many-handing', visual: 'working' },
    { step: 'skill', word: 'Glitter-bombing', visual: 'magic' }, { step: 'tool', word: 'Glue-gunning', visual: 'tinkering' }] },
}
