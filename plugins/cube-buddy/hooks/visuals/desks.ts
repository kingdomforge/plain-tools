// THE WORKSTATIONS AS VISUALS. With "The real work" the big cube shows the desk of
// the step it is on. The pictures are the helpers' own (office/scenes.ts), without
// the wall and the sign. To change a desk's words or note, change its line here.
import type { Scene } from '../../types'
import { CSS, SCENES } from '../office/scenes'
import type { Visual } from './visual'

// The room measure (288 by 172) made to fill the cube's frame (360 by 212).
const FRAME = 'translate(2.5 0) scale(1.2326)'

const desk = (scene: Scene, name: string, note: string, ...words: string[]): Visual => ({
  id: `${scene}-desk`, name, note, words,
  draw: kit => `<g transform="${FRAME}">${SCENES[scene](kit)}</g>`,
  css: CSS,
})

export const DESKS: readonly Visual[] = [
  desk('thinking', 'Thinking desk', 'Sits at the desk with thought bubbles', 'Brainstorming', 'Head-scratching', 'Idea-brewing'),
  desk('read', 'Reading desk', 'Reads an open book', 'Bookworming', 'Page-flipping', 'Skimming'),
  desk('search', 'Search desk', 'Holds a magnifying glass over a pile of files', 'Clue-hunting', 'Rummaging', 'Needle-finding'),
  desk('code', 'Code desk', 'Types code on a screen', 'Code-tapping', 'Keyboard-clacking', 'Code-knitting'),
  desk('paper', 'Writing desk', 'Writes on a sheet of paper', 'Scribbling', 'Wordsmithing', 'Pen-scratching'),
  desk('edit', 'Editing desk', 'Crosses a word out with a red pen', 'Red-penning', 'Nitpicking', 'Touching-up'),
  desk('web', 'Web desk', 'Looks at a web page with a turning globe', 'Web-surfing', 'Globe-trotting', 'Link-hopping'),
  desk('command', 'Command desk', 'Presses a button at a terminal', 'Button-mashing', 'Terminal-tapping', 'Command-barking'),
  desk('test', 'Test desk', 'Ticks off a list, line by line', 'Box-ticking', 'Double-checking', 'Nit-hunting'),
  desk('film', 'Film desk', 'Cuts a film strip', 'Frame-snipping', 'Film-splicing', 'Scene-picking'),
  desk('save', 'Saving desk', 'Puts a sheet away in a box', 'Safekeeping', 'Filing-away', 'Box-stuffing'),
  desk('helpers', 'Helpers desk', 'Hands a note to a smaller cube', 'Team-huddling', 'Note-passing', 'Crew-calling'),
  desk('skill', 'Skill desk', 'Opens a sparkling book', 'Spell-casting', 'Trick-learning', 'Manual-conjuring'),
  desk('asking', 'Question desk', 'Holds up a question', 'Question-crafting'),
  desk('neutral', 'Tool desk', 'Tries a closed box', 'Gadgeteering', 'Toolbox-diving', 'Gizmo-poking'),
]
