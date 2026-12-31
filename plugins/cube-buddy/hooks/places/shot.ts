import { read, type EngineInterface } from 'claude-code'

import type { Desk, Path } from '../../types'
import { getMine, getNow, getOffice, getPath, getPrefs, getRoom, getTasks } from '../memory'
import { ownFor } from '../mine'
import { isFinished } from '../path/steps'
import { cardToShow, reportToShow } from '../report/facts'
import { isWarning } from '../report/rules'
import type { Shot } from '../scene'
import { choice } from '../settings'
import { kindOf } from '../work'
import { facesLeft } from './desks'
import { where, type Spot } from './where'

// Everything a place needs to draw, read once.
// Does the card beside "All done!" say that something is not done? The cube
// doesn't cheer then.
async function isWarned($: EngineInterface): Promise<boolean> {
  const report = await reportToShow($)
  const card = report === undefined ? undefined : await cardToShow($, report)

  return card !== undefined && isWarning(card)
}

// `desks`: the helpers' workstations, which only the computer's app shows. With
// them on, the tiny faces and the count are only the rest.
export async function takeShot($: EngineInterface, surface = 'desktop'): Promise<Shot & Spot & { picture?: string; running: number; path?: Path; desks: readonly Desk[] }> {
  const [saved, now, all, files, free, path, office] = await Promise.all([getPrefs($), getNow($), getTasks($), getMine($), getRoom($), getPath($), getOffice($)])
  const hasDesks = surface === 'desktop' && choice(saved, 'desks') === 'desks' && choice(saved, 'place') !== 'off'
  const list = hasDesks ? facesLeft(all, office.faceless ?? []) : all
  const desks = hasDesks ? office.desks ?? [] : []
  const isCalm = now.mode === 'done' && (await isWarned($))
  const current = isCalm ? { ...now, visual: 'resting' } : now
  const own = ownFor(files, current)
  const running = list.filter(one => !one.isDone).length
  const line = choice(saved, 'step')
  // Claude writes its answer: no tool, and the writing desk.
  const isAnswering = current.tool === '' && current.scene === 'paper'
  const step = line === 'off' ? ''
    : current.mode === 'working' ? (isAnswering || (line === 'real' && current.step !== '') ? current.step : kindOf(current.tool).name)
    : current.mode === 'waiting' && (running > 0 || list.length === all.length) ? `${running} still running in the background` : ''

  // The cube walks the path while Claude works on its list, and cheers at the end
  // of it. In between, and with a list that broke off, it stands in its own place.
  const isBusy = current.mode === 'working' || current.mode === 'asking' || (current.mode === 'done' && isFinished(path))
  const walks = path.isOn && isBusy && choice(saved, 'path') === 'walk' && choice(saved, 'place') !== 'off'

  return {
    prefs: saved, now: current, tasks: list, step, running, desks,
    ...(isCalm ? { isCalm } : {}),
    ...(own?.kind === 'svg' ? { own: own.source } : {}),
    ...(own?.kind === 'png' ? { picture: own.source } : {}),
    ...(walks ? { path } : {}),
    ...where(saved, free, own?.kind === 'png'),
  }
}
