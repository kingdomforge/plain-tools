// The panel, the small button above the message box, and the text answer.
import type { EngineInterface, RenderInput } from 'claude-code'

import type { Ask, Kept, Notes, ViewFile, ViewPoint } from '../types'
import { answer, askClear, cancel, clearNow, older, press, toggle, turn } from './actions'
import { many, size } from './paths'
import { LIMITS } from './scan'
import { getNotes, getPanel, getView } from './state'
import { alsoUndoes, counted } from './view'

const NAMES = 6
const MOST_NAMES = 100
const PAGE = 40
const KEPT = 6
const some = (names: string[], all: boolean): string =>
{
  const most = all ? MOST_NAMES : NAMES
  return names.length <= most ? names.join(', ') : `${names.slice(0, most).join(', ')} and ${names.length - most} more`
}

export const KEPT_TITLE = "Also kept: versions met between two of Claude's changes"
export function keptLines(kept: Kept[]): string[] {
  const found = kept.filter(one => one.at !== undefined)
  const lines = found.slice(0, KEPT).map(one => `${one.shown} (${one.when}): ${one.at}`)
  if (found.length > KEPT) lines.push(`and ${found.length - KEPT} more, in the folders named "also kept"`)
  return lines
}

// Everything with no copy, in plain words.
export function notCovered(notes: Notes, all = false, kept: Kept[] = []): string[] {
  const folder = notes.folder ? `"${notes.folder}"` : 'the folder Claude works in'
  const lines = [`Files outside ${folder} that a command or an add-on changes have no copy.`]
  if (notes.big.length) lines.push(`Too big to copy (over ${size(LIMITS.fileBytes)} each): ${some(notes.big, all)}`)
  if (notes.over.length) {
    lines.push(`Over the limit of ${LIMITS.files} files or ${size(LIMITS.totalBytes)} together, so ${many(notes.over.length, 'file')} with no copy: ${some(notes.over, all)}`)
  }
  if (notes.notLooked.length) lines.push(`Not looked into (too many files, or not allowed), so nothing there has a copy from commands: ${some(notes.notLooked, all)}`)
  if (notes.failed.length) lines.push(`Could not be copied: ${some(notes.failed, all)}`)
  if (notes.leftOut.length) lines.push(`Left out on purpose: ${some(notes.leftOut, all)}`)
  if (notes.links.length) lines.push(`Shortcuts to other places, not followed: ${some(notes.links, all)}`)
  lines.push(...(all ? notes.outside : notes.outside.slice(-NAMES)))
  for (const one of kept.filter(version => version.why !== undefined)) {
    lines.push(`No copy of a version of ${one.shown} made between two of Claude's changes (${one.when}): ${one.why}`)
  }
  if (notes.late) lines.push('A command was left running. What it changes later is picked up at your next step, and you are asked before it is put back.')
  if (notes.inside) lines.push('The folder of copies is inside the folder Claude works in, so a command could reach it.')
  if (notes.list) lines.push(`Every name is in this file: ${notes.list}`)
  return lines
}

// A command that never reported back: it is said, also when nothing was found.
export const CUT = 'A step was cut off (stopped, or still running elsewhere).'
export function cutLine(found: number): string {
  return found > 0 ? `${CUT} What it has changed so far is listed here; look in the folder if something is missing.` : `${CUT} No changed file has been found so far.`
}

export function emptyLine(notes: Notes): string {
  if (notes.cut) return ''
  if (notes.open) return 'A command has not reported back: it runs in another chat, or it was cut off. No changed file has been found so far.'
  const isMissed = notes.broken !== '' || notes.failed.length > 0 || notes.outside.some(line => line.endsWith(': there is no copy'))
  if (isMissed) return 'Nothing can be put back so far, and some files have no copy.'
  if (notes.late) return 'No changed file has been found so far.'
  return 'Nothing to put back yet. When Claude changes a file, you can put it back here.'
}

export const hasLongList = (notes: Notes): boolean =>
  [notes.big, notes.over, notes.notLooked, notes.failed, notes.leftOut, notes.links, notes.outside].some(list => list.length > NAMES)

const WHAT: Record<ViewFile['what'], string> = { changed: 'changed', deleted: 'deleted', new: 'new', nocopy: 'no copy' }

export async function drawPanel($: EngineInterface, e: RenderInput) {
  const { Box, Text, Button } = $.ui.resolve(e)
  const view = await getView($)
  const notes = await getNotes($)
  const panel = await getPanel($)
  const namesOpen = panel.open.includes('names')
  // Said at the top too: the list itself is below the messages.
  const isMissing = [notes.big, notes.over, notes.notLooked, notes.failed, notes.outside].some(list => list.length > 0) || view.kept.some(one => one.why !== undefined)

  const question = (ask: Ask) =>
    ask.kind === 'clear' ? (
      <Box key="ask" flexDirection="column" borderStyle="round" paddingX={1} gap={1}>
        <Text bold>Remove old copies?</Text>
        <Text>
          This removes the copies made before {ask.before}: {many(ask.messages, 'message')}, {many(ask.files, 'file')}, {size(ask.bytes)}. Newer copies stay. It cannot be undone.
        </Text>
        <Box flexDirection="row" gap={2} flexWrap="wrap">
          <Button key="clear-yes" onPress={() => clearNow($)}>Yes, remove them</Button>
          <Button key="cancel" variant="primary" onPress={() => cancel($)}>Keep them</Button>
        </Box>
      </Box>
    ) : (
      <Box key="ask" flexDirection="column" borderStyle="round" paddingX={1} gap={1}>
        <Text bold color="warning">Look first</Text>
        <Box flexDirection="column">
          {ask.listed.slice(0, 12).map(line => (
            <Text wrap="wrap">{line}</Text>
          ))}
          {ask.listed.length > 12 && <Text>and {ask.listed.length - 12} more</Text>}
        </Box>
        <Text>Putting back replaces these too. How they are now is kept, so you can undo it.</Text>
        <Box flexDirection="row" gap={2} flexWrap="wrap">
          <Button key="yes" onPress={() => answer($, 'all')}>Put back all {ask.files}</Button>
          {ask.files > ask.listed.length && (
            <Button key="leave" onPress={() => answer($, 'leave')}>Only the other {ask.files - ask.listed.length}</Button>
          )}
          <Button key="cancel" variant="primary" onPress={() => cancel($)}>Cancel</Button>
        </Box>
      </Box>
    )

  const message = (point: ViewPoint) => {
    const isOpen = panel.open.includes(point.id)
    return (
      <Box key={point.id} flexDirection="column">
        <Text bold>{point.title}</Text>
        {point.later > 0 && point.changed + point.deleted + point.made > 0 && <Text dimColor wrap="wrap">{alsoUndoes(point)}</Text>}
        <Box flexDirection="row" flexWrap="wrap" columnGap={2} justifyContent="space-between">
          <Text>{counted(point)}</Text>
          <Box flexDirection="row" gap={2}>
            <Button key={`show:${point.id}`} onPress={() => toggle($, point.id)}>{isOpen ? 'Hide files' : 'Show files'}</Button>
            {point.changed + point.deleted + point.made > 0 && (
              <Button key={`back:${point.id}`} variant="primary" onPress={() => press($, point.id)}>Put it back</Button>
            )}
          </Box>
        </Box>
        {isOpen && (
          <Box flexDirection="column" paddingLeft={2} rowGap={1}>
            {point.files.slice(panel.page * PAGE, (panel.page + 1) * PAGE).map(file => (
              <Box key={file.path} flexDirection="row" gap={2} justifyContent="space-between">
                <Text wrap="truncate-middle">
                  {file.shown} - {WHAT[file.what]}{file.why ? ` (${file.why})` : ''}
                </Text>
                {file.what !== 'nocopy' && (
                  <Button key={`file:${point.id}:${file.path}`} onPress={() => press($, point.id, file.path)}>Put it back</Button>
                )}
              </Box>
            ))}
            {point.files.length > PAGE && (
              <Box flexDirection="row" gap={2}>
                <Text dimColor>
                  {panel.page * PAGE + 1} to {Math.min(point.files.length, (panel.page + 1) * PAGE)} of {point.files.length + point.more}
                </Text>
                {panel.page > 0 && <Button key="back-page" onPress={() => turn($, panel.page - 1)}>Earlier files</Button>}
                {(panel.page + 1) * PAGE < point.files.length && <Button key="next-page" onPress={() => turn($, panel.page + 1)}>More files</Button>}
              </Box>
            )}
            {point.more > 0 && <Text dimColor>{many(point.more, 'more file')} not listed here; "Put it back" above takes them all.</Text>}
          </Box>
        )}
      </Box>
    )
  }

  return (
    <Box flexDirection="column" gap={1} paddingX={1}>
      {notes.broken !== '' && <Text color="warning">No copy is being made right now: {notes.broken}.</Text>}
      {isMissing && <Text color="warning">Some files have no copy. See "Not covered" below.</Text>}
      {notes.cut && <Text color="warning" wrap="wrap">{cutLine(view.points.length)}</Text>}
      {panel.said !== '' && <Text bold>{panel.said}</Text>}
      {panel.ask && question(panel.ask)}
      {view.points.length === 0 && emptyLine(notes) !== '' && <Text>{emptyLine(notes)}</Text>}
      {view.points.map(message)}
      {view.older > 0 && <Button key="older" onPress={() => older($)}>Show older</Button>}
      {keptLines(view.kept).length > 0 && (
        <Box flexDirection="column">
          <Text bold>{KEPT_TITLE}</Text>
          {keptLines(view.kept).map(line => (
            <Text wrap="wrap">{line}</Text>
          ))}
        </Box>
      )}
      <Box flexDirection="column">
        <Text bold>Not covered</Text>
        {notCovered(notes, namesOpen, view.kept).map(line => (
          <Text dimColor wrap="wrap">{line}</Text>
        ))}
        {hasLongList(notes) && (
          <Box flexDirection="row">
            <Button key="names" onPress={() => toggle($, 'names')}>{namesOpen ? 'Show fewer names' : 'Show all names'}</Button>
          </Box>
        )}
      </Box>
      <Box flexDirection="column">
        {panel.space !== '' && <Text dimColor>Copies take {panel.space} on this computer, in this folder:</Text>}
        {panel.copies !== '' && <Text dimColor wrap="truncate-middle">{panel.copies}</Text>}
        <Box flexDirection="row">
          <Button key="clear" onPress={() => askClear($)}>Clear copies older than 30 days</Button>
        </Box>
      </Box>
    </Box>
  )
}
