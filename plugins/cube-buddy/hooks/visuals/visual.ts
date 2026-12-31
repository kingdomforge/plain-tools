import type { Kit } from '../cube'

// What every visual file holds. `floor` is only for visuals that grow over time.
export type Visual = {
  id: string
  name: string
  note: string
  words: string[]
  draw: (kit: Kit, floor: number) => string
  css: string
}
