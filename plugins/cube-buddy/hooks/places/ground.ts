// THE BACKGROUND ITSELF. With the soft lights off, the app keeps its own plain
// background. With them on, the app puts a light veil behind the words.
import type { EngineInterface } from 'claude-code'

import { getPrefs } from '../memory'
import { choice } from '../settings'

let last = ''

export async function layGround($: EngineInterface): Promise<void> {
  const lights = choice(await getPrefs($), 'lights')

  if (lights !== last) {
    last = lights
    await $.theme.set({ backdrop: { scene: 'cube-buddy', glass: lights === 'on' ? { blur: 4, opacity: 0.5 } : false } })
  }
}
