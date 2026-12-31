// WHERE THE CUBE STANDS. One answer for all places, so it never shows twice.
import type { Prefs } from '../../types'
import { choice } from '../settings'

const SIZES: Record<string, number> = { small: 220, medium: 310, large: 420 }
// How wide one column is on the desktop, in points.
const COLUMN = 7.6
const LEAST = 210

// The least free columns that hold our small button beside the message box.
export const BUTTON = 15

// `free`: points of room beside the message box, for the workstations.
export type Spot = { corner: number; isAbove: boolean; free: number }

export function where(prefs: Prefs, room: number, isPicture: boolean): Spot {
  const place = choice(prefs, 'place')
  const size = SIZES[choice(prefs, 'size')] ?? 310

  if (place === 'off') {
    return { corner: 0, isAbove: false, free: 0 }
  }
  // The app allows no photos behind the chat, so a picture stands above the box.
  if (isPicture || place === 'above') {
    return { corner: 0, isAbove: true, free: 0 }
  }
  const free = Math.floor(room * COLUMN) - 28

  if (place === 'beside' || room < 0) {
    return { corner: size, isAbove: false, free: room < 0 ? size : Math.max(LEAST, free) }
  }

  return free < LEAST ? { corner: 0, isAbove: true, free: 0 } : { corner: Math.min(size, free), isAbove: false, free }
}
