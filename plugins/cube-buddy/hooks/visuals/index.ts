// THE LIST OF VISUALS. To add one: make its file, import it, add it to PLAY.
// To remove one: delete its file and its two lines here.
import { asking } from './asking'
import { building } from './building'
import { computer } from './computer'
import { cooking } from './cooking'
import { dancing } from './dancing'
import { DESKS } from './desks'
import { done } from './done'
import { house } from './house'
import { lab } from './lab'
import { magic } from './magic'
import { mischief } from './mischief'
import { moving } from './moving'
import { napping } from './napping'
import { nature } from './nature'
import { percolating } from './percolating'
import { resting } from './resting'
import { ruminating } from './ruminating'
import { thinking } from './thinking'
import { tinkering } from './tinkering'
import type { Visual } from './visual'
import { working } from './working'

// Shown while Claude works, each with its own words.
export const PLAY: readonly Visual[] = [
  thinking, ruminating, cooking, percolating, working, tinkering, moving,
  nature, lab, mischief, dancing, computer, building, magic,
]

// Shown at special moments.
export const MOMENTS: readonly Visual[] = [resting, asking, done, house, napping]

export { DESKS } from './desks'

export const visualOf = (id: string): Visual =>
  [...PLAY, ...MOMENTS, ...DESKS].find(one => one.id === id) ?? computer
