// THE HELPERS' WORKSTATIONS where the person looks: above the message box, or
// above the big cube beside the chat. Each is the helper's room from the office,
// with its task name and its step below, each in a drawing of its own, so a new
// step of one never restarts the others.
import type { ElementConstructor, RenderNode } from 'claude-code'

import type { Desk, Prefs, Task } from '../../types'
import { ROOM, roomPicture, tintOf } from '../office/picture'
import { ENDED } from '../office/view'

// The elements come from the app, which hands them to the hook.
type Ui = { Box: ElementConstructor<any>; Svg: ElementConstructor<any>; Text: ElementConstructor<any> }

// Widths in points: never narrower, never wider.
const LEAST = 150
const WIDEST = 220
// One column of the app in points, a little less than the app's own.
const CELL = 7.2
const GAP = 2
// Beside the chat: at most this many, and three never higher above the bottom
// than this. SMALLEST is only for a narrow window with a very tall cube.
const BESIDE = 4
const CEILING = 760
const SMALLEST = 100
// The room below a picture for the name and the step, beside the chat.
const WORDS = 40
const MORE = 18

const isOver = (desk: Desk): boolean => Object.values(ENDED).includes(desk.sign)
const rank = (desk: Desk): number => (isOver(desk) ? 2 : desk.sign === 'Waiting' ? 1 : 0)

// Who stands first. With five or more, the ones at work; otherwise who came first.
export const inLine = (desks: readonly Desk[]): Desk[] =>
  desks.length < 5 ? [...desks] : [...desks].sort((a, b) => rank(a) - rank(b))

const moreLine = (hidden: readonly Desk[]): string => {
  const count = hidden.filter(one => !isOver(one)).length

  return count === 0 ? '' : `and ${count} more at work`
}

const inRows = <T,>(list: readonly T[], size: number): T[][] => list.flatMap((_, at) => (at % size === 0 ? [list.slice(at, at + size)] : []))

const heightOf = (width: number): number => Math.round((width * ROOM.height) / ROOM.width)

// The office's own task list makes a face for each helper. Those that have a
// workstation lose it: by their id, or, for one Claude waits for (its task is
// known by the call's id), by its task name.
export function facesLeft(tasks: readonly Task[], faceless: readonly { id: string; name: string }[]): Task[] {
  const free = [...faceless]
  const take = (fits: (one: { id: string; name: string }) => boolean): boolean => {
    const at = free.findIndex(fits)
    if (at >= 0) free.splice(at, 1)

    return at >= 0
  }

  return tasks.filter(one => !take(other => other.id === one.id))
    .filter(one => one.isHelper !== true || !take(other => (other.name || 'Working with helpers') === one.name))
}

// Above the message box: one line, as many as fit; two lines of two only where
// fewer than three fit in one. `columns` is the band's width. One column of it
// stays free: the app's column isn't exactly `CELL`, and a count rounded up
// would else push the last one out of the band.
export function aboveGrid(columns: number, count: number): { shown: number; perLine: number; cells: number } {
  const least = Math.ceil(LEAST / CELL)
  const room = columns - 1
  const fit = Math.floor((room + GAP) / (least + GAP))
  const perLine = fit >= 3 ? fit : 2
  const shown = Math.min(count, fit >= 3 ? fit : 4)
  const across = Math.max(1, Math.min(shown, perLine))
  const cells = Math.max(1, Math.min(Math.floor(WIDEST / CELL), Math.floor((room - (across - 1) * GAP) / across)))

  return { shown, perLine, cells }
}

export function desksAbove(ui: Ui, prefs: Prefs, desks: readonly Desk[], columns: number, isCentered: boolean): RenderNode {
  const { Box, Svg, Text } = ui
  const line = inLine(desks)
  const { shown, perLine, cells } = aboveGrid(columns, line.length)
  const width = Math.floor(cells * CELL)
  const more = moreLine(line.slice(shown))

  return (
    <Box key="desks" flexDirection="column" gap={1} alignItems={isCentered ? 'center' : 'flex-start'}>
      {inRows(line.slice(0, shown), perLine).map((row, at) => (
        <Box key={`desks-${at}`} flexDirection="row" columnGap={GAP} alignItems="flex-start">
          {row.map(desk => (
            <Box key={`desk-${desk.id}`} flexDirection="column" width={cells}>
              <Svg source={roomPicture(prefs, desk)} alt={`${desk.name}. ${desk.sign}. ${desk.line}`} width={width} height={heightOf(width)} />
              <Text weight="bold" wrap="truncate-end">{desk.name}</Text>
              <Text dimColor wrap="truncate-end">{desk.line}</Text>
            </Box>
          ))}
        </Box>
      ))}
      {more !== '' && <Text key="more" dimColor>{more}</Text>}
    </Box>
  )
}

const escape = (text: string): string => text.replace(/[\u0000-\u001f]/g, ' ').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const cut = (text: string, most: number): string => {
  const letters = [...text]

  return letters.length > most ? `${letters.slice(0, most - 1).join('').trimEnd()}…` : text
}
const words = (width: number, height: number, inside: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Segoe UI,system-ui,sans-serif">${inside}</svg>`

// One workstation with its name and step inside the drawing: beside the chat
// nothing else holds text in its place for certain.
export function deskCard(prefs: Prefs, desk: Desk, width: number): { source: string; height: number } {
  const high = heightOf(width)
  const room = roomPicture(prefs, desk).replace(/^<svg ([^>]*?) width="\d+" height="\d+">/, `<svg $1 width="${width}" height="${high}">`)

  return {
    height: high + WORDS,
    source: words(width, high + WORDS, `${room}<text x="2" y="${high + 16}" font-size="13" font-weight="700" fill="${tintOf(desk.tint)}">${escape(cut(desk.name, Math.floor(width / 7.4)))}</text>`
      + `<text x="2" y="${high + 32}" font-size="12" fill="#8b8b8b">${escape(cut(desk.line, Math.floor(width / 6.4)))}</text>`),
  }
}

// Beside the chat: `free` points of room, `below` points taken by the big cube
// and the settings button under it. Two columns where two of 150 fit.
export function besideGrid(free: number, below: number, count: number): { shown: number; across: number; width: number } {
  const across = free >= 2 * LEAST + 8 ? 2 : 1
  const shown = Math.min(count, BESIDE)
  const rows = Math.max(1, Math.ceil(shown / across))
  const widest = Math.min(WIDEST, Math.floor((free - (across - 1) * 8) / across))
  const room = CEILING - below - (count > shown ? MORE : 0)
  const fits = (lines: number): number => Math.floor(((room / lines - WORDS) * ROOM.width) / ROOM.height)
  // Never under 150 points, unless three would then reach too high.
  const least = Math.max(SMALLEST, Math.min(LEAST, fits(Math.ceil(Math.min(shown, 3) / across))))
  const width = Math.min(widest, Math.max(least, fits(rows)))

  return { shown, across, width }
}

// The rows of workstations, the first to come just above the cube and at the
// screen's edge, so nobody moves when another comes.
export function desksBeside(ui: Ui, prefs: Prefs, desks: readonly Desk[], free: number, below: number, isLeft: boolean): RenderNode[] {
  const { Box, Svg } = ui
  const line = inLine(desks)
  const { shown, across, width } = besideGrid(free, below, line.length)
  const more = moreLine(line.slice(shown))
  const rows = inRows(line.slice(0, shown), across).reverse().map((row, at) => (
    <Box key={`desks-${at}`} flexDirection={isLeft ? 'row' : 'row-reverse'} columnGap={1}>
      {row.map(desk => {
        const { source, height } = deskCard(prefs, desk, width)

        return <Svg key={`desk-${desk.id}`} source={source} alt={`${desk.name}. ${desk.sign}. ${desk.line}`} width={width} height={height} />
      })}
    </Box>
  ))

  return more === '' ? rows : [
    <Svg key="more" source={words(width, MORE, `<text x="2" y="13" font-size="12" fill="#8b8b8b">${more}</text>`)} alt={more} width={width} height={MORE} />,
    ...rows,
  ]
}
