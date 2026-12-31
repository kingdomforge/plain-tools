// THE PERSON'S OWN VISUALS. They live in their own folder, away from the mod,
// so an update never erases them. A file is matched by its name.
import { update, type EngineInterface } from 'claude-code'

import type { Mine, Now } from '../types'
import { setMine } from './memory'
import { visualOf } from './visuals/index'

const sources = new Map<string, string>()

export async function folderOf($: EngineInterface): Promise<string> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''

  return `${home.replaceAll('\\', '/')}/Cube Buddy/My visuals`
}

const README = `MY OWN VISUALS

Put your own pictures or drawings in this folder. The file's name decides
when it shows:

  Code desk.svg   shows at the desk for writing code (any desk in the tab Visuals)
  cooking.svg     shows for every cooking word, while "The cube acts out" is not
                  "The real work"
  waiting.png     shows while background work runs
  done.png        shows when Claude finishes
  resting.png     shows when Claude is idle
  asking.png      shows when Claude has a question
  any.png         shows for everything else

PNG  = a picture (up to 2 MB). It shows above the message box, on the PC.
SVG  = a drawing, which can also move. It shows beside the chat.

Then open the cube's settings, choose "My own", and press "Look again".
`

// Things the app refuses in a moving drawing.
const REFUSED = /<script|<image|foreignObject|data:|@import|@font-face|<!DOCTYPE|<!ENTITY|https?:\/\/(?!www\.w3\.org)|javascript:|\son\w+=/i

// Makes a drawing fit our 360 by 212 stage.
function fit(svg: string): string {
  const open = /<svg\b[^>]*>/i.exec(svg)

  if (open === null) {
    return ''
  }
  const tag = open[0]
  const size = (name: string): string => new RegExp(`\\s${name}=["']([\\d.]+)`).exec(tag)?.[1] ?? '300'
  const box = /viewBox=["']([^"']+)["']/i.exec(tag)?.[1] ?? `0 0 ${size('width')} ${size('height')}`
  const inside = svg.slice(open.index + tag.length, svg.toLowerCase().lastIndexOf('</svg>'))

  return `<svg x="10" y="4" width="340" height="200" viewBox="${box}" preserveAspectRatio="xMidYMax meet">${inside.replace(/<!--[\s\S]*?-->/g, '')}</svg>`
}

export async function setUpFolder($: EngineInterface): Promise<string> {
  const folder = await folderOf($)
  await $.fs.write(`${folder}/Read me first.txt`, README)

  return folder
}

export async function lookAgain($: EngineInterface): Promise<void> {
  const folder = await folderOf($)
  const found: Mine[] = []
  sources.clear()

  if (await $.fs.exists(folder)) {
    for (const file of await $.fs.list(folder)) {
      const [, name = '', ending = ''] = /^(.+)\.(svg|png)$/i.exec(file.name) ?? []

      if (file.kind !== 'file' || name === '') {
        continue
      }
      const kind = ending.toLowerCase() === 'svg' ? 'svg' : 'png'
      const key = name.trim().toLowerCase()
      let problem = ''

      if (file.size > (kind === 'png' ? 2_000_000 : 60_000)) {
        problem = kind === 'png' ? 'Too big: keep it under 2 MB' : 'Too detailed: keep it under 60 KB'
      } else if (kind === 'png') {
        sources.set(key, (await $.fs.read(`${folder}/${file.name}`, { as: 'bytes' })).base64)
      } else {
        const text = await $.fs.read(`${folder}/${file.name}`)
        const drawing = REFUSED.test(text) ? '' : fit(text)
        problem = drawing === '' ? 'Holds a photo, link or script, which the app does not allow' : ''
        if (drawing !== '') {
          sources.set(key, drawing)
        }
      }
      found.push({ name, kind, problem })
    }
  }
  await setMine($, () => found)
}

// A name as it is compared: a word is shown with "…" or "!" after it, and a file
// is named without.
export const plainName = (name: string): string => name.trim().toLowerCase().replace(/[…!]+$/, '')

// The names a file can have to show at this moment, the first one first: the
// word, the visual by id or name, the moment.
export function keysOf(now: Pick<Now, 'word' | 'visual' | 'mode'>): string[] {
  const visual = visualOf(now.visual)

  return [now.word, visual.id, visual.name, now.mode, 'any'].map(plainName)
}

// The one file that counts for each name: the first with nothing wrong.
export function filesByName(list: readonly Mine[]): Map<string, Mine> {
  const files = new Map<string, Mine>()

  for (const one of list) {
    if (one.problem === '' && !files.has(plainName(one.name))) {
      files.set(plainName(one.name), one)
    }
  }

  return files
}

// The person's own file for this moment: by word, then visual, then moment.
export function ownFor(list: readonly Mine[], now: Now): { kind: 'svg' | 'png'; source: string } | undefined {
  const files = filesByName(list)

  for (const key of keysOf(now)) {
    const file = files.get(key)
    const source = file === undefined ? undefined : sources.get(file.name.trim().toLowerCase())

    if (file !== undefined && source !== undefined) {
      return { kind: file.kind, source }
    }
  }

  return undefined
}
