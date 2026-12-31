// THE START. It joins the separate parts; each one can be changed by itself:
//   signals.ts    what is Claude doing?
//   work.ts       which visual fits which work
//   visuals/      one file for each visual
//   cube.ts       how the cube looks
//   settings.ts   the list of choices people get
//   places/       where things show
//   mine.ts       the person's own pictures
//   path/         Claude's step list: steps.ts follows it, picture.ts draws the path
//   report/       the work report: facts.ts counts, parts.ts lists, panel.tsx draws
//   tokens/       the tokens: count.ts counts, tips.ts lists the tips, saved.ts keeps, nudge.ts shows one
//   office/       the helpers: facts.ts follows them, view.ts reckons, picture.ts and panel.tsx draw
//   jobs.ts       words for a kind of work
//   assistant.ts  lets Claude change the cube when the person asks
import type { EngineInterface, Register } from 'claude-code'

import { loadPrefs } from './memory'
import { lookAgain } from './mine'
import { offerTool, serveTool } from './assistant'
import { drawBackground } from './places/background'
import { layGround } from './places/ground'
import { openOffice } from './office/facts'
import { drawFront } from './places/front'
import { drawPanel } from './places/panel'
import { drawReport } from './report/panel'
import { listen, refresh, startListening } from './signals'
import { measure } from './tokens/count'
import { loadHabits } from './tokens/saved'

async function startTokens($: EngineInterface): Promise<void> {
  await loadHabits($)
  await measure($, await $.session.usage())
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await loadPrefs($)
    await lookAgain($).catch(error => $.ui.log(`Cube: could not read your own visuals (${String(error)})`))
    await layGround($)
    await $.command.register({ name: 'cube', description: 'Open the cube settings, or type "/cube report" for the work report' })
    await offerTool($).catch(error => $.ui.log(`Cube: Claude can't change the cube here (${String(error)})`))
    await startListening($)
    await startTokens($).catch(() => undefined)

    if ((await $.store.get('isWelcomed')) !== true) {
      await $.store.set('isWelcomed', true)
      $.ui.toast('Your cube is here. Type /cube to change how it looks.')
    }

    return next(e)
  })

  // /clear, /resume and /branch empty the memory of the chat: fill it again.
  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    await loadPrefs($)
    await lookAgain($).catch(() => undefined)
    await refresh($)
    await openOffice($)
    await startTokens($).catch(() => undefined)

    return next(e)
  })

  listen(on)
  drawBackground(on)
  drawFront(on)
  drawPanel(on)
  drawReport(on)
  serveTool(on)
}
