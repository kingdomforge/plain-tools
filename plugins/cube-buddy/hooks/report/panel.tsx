// THE REPORT'S LOOK. It draws the parts from parts.ts in their order.
import type { EngineInterface, On } from 'claude-code'

import type { Report } from '../../types'
import { getLogs, getPrefs, getReportAt, getReports, getTableOpen, getTasks, setReportAt, setTab, setTableOpen } from '../memory'
import { openSettings } from '../places/panel'
import { safetyOf } from '../safe/check'
import { card } from '../scene'
import { choice } from '../settings'
import { factsOf } from '../tokens/count'
import { putInBox } from '../tokens/nudge'
import { cardOf, REPORT } from './facts'
import { asText, headline, helperLine, inShort, linesOf, PARTS, partKey, type Line, type More } from './parts'
import { isWarning, LISTS, requestFor } from './rules'

// What goes with a report besides itself. `all`: every line of the card.
export async function moreOf($: EngineInterface, report: Report, all = false): Promise<More> {
  const [saved, tasks, now, isOpen, safety, card, logs] = await Promise.all([getPrefs($), getTasks($), factsOf($), getTableOpen($), safetyOf($), cardOf($, report, all), getLogs($)])
  const changed = logs.find(one => one.job === report.id)?.steps.flatMap(one => (one.changed ?? []).map(file => file.path)) ?? []

  return {
    running: tasks.filter(one => !one.isDone).map(one => one.name), explains: choice(saved, 'reportNotes') === 'on',
    now, safety, isTableOpen: isOpen || choice(saved, 'numbers') === 'open', card, isAll: all, byCommand: new Set(changed).size,
  }
}

// The card's lines in blocks: a list's title with its lines, and each sentence on
// its own. So one list is seen to end before the next begins.
const blocksOf = (lines: readonly Line[]): Line[][] =>
  lines.reduce<Line[][]>((all, line) => (line.as !== undefined || all.length === 0 ? [...all, [line]] : [...all.slice(0, -1), [...all.at(-1)!, line]]), [])

// Puts the request in the message box. Only you send it.
async function askForTheRest($: EngineInterface, report: Report): Promise<void> {
  const request = requestFor(await cardOf($, report, true))
  const { text } = await $.prompt.read()

  if (text.trim() !== '' && text.trim() !== request.trim()) {
    $.ui.toast('Your message box has text in it. Send it or clear it, then press the button again.')

    return
  }
  const { isFilled } = await $.prompt.fill({ text: request })
  $.ui.toast(isFilled ? 'The request is in your message box. Press Enter to send it.' : 'Ask Claude: check the rest of your last job.')
}

export function drawReport(on: On): void {
  on('ui.render', { component: 'Pane', requestId: REPORT.id }, async ($, e) => {
    const [saved, reports, picked] = await Promise.all([getPrefs($), getReports($), getReportAt($)])
    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const found = reports.findIndex(one => one.id === picked)
    const at = found < 0 ? reports.length - 1 : found
    const report = reports[at]

    if (report === undefined) {
      return <Text dimColor>No work yet. Ask Claude for something, and the report fills in.</Text>
    }
    const isNewest = at === reports.length - 1
    const more = await moreOf($, report)
    const mode = report.state === 'working' ? 'working' : 'done'
    const isOn = (id: string): boolean => choice(saved, partKey(id)) === 'on'
    // The cube cheers only when the card under it has nothing open.
    const isOpen = isOn('checks') && more.card !== undefined && !more.card.isQuiet && more.card.level !== 'clear'
    const drawn = card({ prefs: saved, tasks: [], step: '', now: { mode, tool: '', step: '', word: '', floor: 0, visual: { working: 'working', done: isOpen ? 'resting' : 'done', stopped: 'resting', broken: 'asking' }[report.state] } }, false)
    // What is true right now only goes with the newest report.
    const shown: More = isNewest ? more : { running: [], explains: more.explains, isTableOpen: more.isTableOpen === true, ...(more.card === undefined ? {} : { card: more.card }), byCommand: more.byCommand ?? 0 }
    const parts = PARTS.filter(part => isOn(part.id)).map(part => ({ part, lines: linesOf(part, report, shown) })).filter(one => one.lines.length > 0)

    return (
      <Box flexDirection="column" gap="lg">
        <Box gap="md" alignItems="center">
          {'Svg' in ui && e.surface !== 'terminal' && <ui.Svg source={drawn.source} alt={drawn.alt} width={130} height={Math.round(130 * drawn.ratio)} isInteractive />}
          <Box flexDirection="column" flexShrink={1}>
            <Text weight="bold" size="heading">{headline(report, isOn('checks') ? more.card : undefined)}</Text>
            <Text dimColor>{[inShort(report), helperLine(report)].filter(Boolean).join(' · ')}</Text>
          </Box>
        </Box>
        {report.ask !== '' && <Text dimColor>{`You asked: ${report.ask}`}</Text>}

        {parts.map(({ part, lines }) => part.id === 'checks' ? (
          <Box flexDirection="column" gap="lg">
            <Text weight="bold" size="heading">{part.title}</Text>
            {blocksOf(lines).map(block => <Box flexDirection="column" gap="sm">{block.map((line: Line) => {
              const list = LISTS.find(one => one.id === line.list)

              if (line.as === 'say') {
                const isWorst = line === lines[0] && shown.card !== undefined && report.state !== 'working' && isWarning(shown.card)

                return <Text {...(isWorst ? { color: 'warning' } : { dimColor: true })}>{line.text}</Text>
              }

              // No tick over an empty "Checked": a dash, about as wide.
              const mark = line.isFaint === true && list?.id === 'checked' ? '−' : list?.mark ?? ''

              return line.as === 'head'
                ? <Text weight="bold" {...(line.isFaint === true ? { dimColor: true } : list === undefined ? {} : { color: list.color })}>{`${mark} ${line.text}`}</Text>
                : (
                  <Box flexDirection="column" gap="xs" paddingLeft={2}>
                    <Text {...(line.isFaint === true ? { dimColor: true } : {})}>{line.text}</Text>
                    {line.note !== undefined && <Text dimColor size="caption">{line.note}</Text>}
                  </Box>
                )
            })}</Box>)}
            {isNewest && report.state !== 'working' && shown.card !== undefined && requestFor(shown.card) !== '' && (
              <Box><Button key="ask-rest" label="Ask Claude to check the rest" onPress={async () => { await askForTheRest($, report) }} /></Box>
            )}
          </Box>
        ) : (
          <Box flexDirection="column" gap="sm">
            <Text weight="bold">{part.title}</Text>
            {lines.map(line => (
              <Box flexDirection="column" gap="xs">
                <Box justifyContent="space-between" gap="md">
                  <Text>{line.text}</Text>
                  {line.side !== undefined && line.side !== '' && <Text dimColor>{line.side}</Text>}
                </Box>
                {line.share !== undefined && (
                  <Box width="100%" height={0.3} backgroundColor="promptBorder">
                    <Box width={`${Math.max(2, Math.round(line.share * 100))}%`} height={0.3} backgroundColor="warning" />
                  </Box>
                )}
                {line.note !== undefined && <Text dimColor size="caption">{line.note}</Text>}
                {line.does !== undefined && line.does.some(one => one.only === undefined || one.only === e.surface) && (
                  <Box gap="xs" flexWrap="wrap">
                    {line.does.filter(one => one.only === undefined || one.only === e.surface).map(one => (
                      <Button key={`do-${one.key}`} label={one.label} onPress={async () => { await putInBox($, one) }} />
                    ))}
                  </Box>
                )}
              </Box>
            ))}
            {part.table !== undefined && choice(saved, 'numbers') === 'button' && (
              <Box><Button key="numbers" label={shown.isTableOpen === true ? 'Hide numbers' : 'Show numbers'} dimColor onPress={() => setTableOpen($, was => !was)} /></Box>
            )}
          </Box>
        ))}

        <Box gap="xs" flexWrap="wrap">
          <Button key="copy" label="Copy" onPress={async press => {
            const full: More = { ...shown, card: await cardOf($, report, true), isAll: true }
            const { isCopied } = await $.ui.copy({ text: asText(report, full, isOn), surface: press.surface })
            $.ui.toast(isCopied ? 'Report copied.' : 'This window can’t copy.')
          }} />
          {at > 0 && <Button key="older" label="Older" onPress={() => setReportAt($, () => reports[at - 1]?.id ?? '')} />}
          {!isNewest && <Button key="newer" label="Newer" onPress={() => setReportAt($, () => (at + 2 >= reports.length ? '' : reports[at + 1]?.id ?? ''))} />}
          <Button key="change" label="Change this report" dimColor onPress={async () => {
            await setTab($, () => 'Report')
            await openSettings($)
          }} />
        </Box>
      </Box>
    )
  })
}
