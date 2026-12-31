// PLACES: above the message box, inside the chat, and the working line.
import type { On, RenderNode } from 'claude-code'

import { sawPlace } from '../assistant'
import { getNow, getPrefs, getRoom, getRow, getSeenReport, setRow } from '../memory'
import { pathPicture, WIDEST } from '../path/picture'
import { isFinished } from '../path/steps'
import { cardToShow, openReport, reportToShow } from '../report/facts'
import { inShort, time } from '../report/parts'
import { isWarning, SENTENCE } from '../report/rules'
import { card } from '../scene'
import { hideSafe, safeToShow } from '../safe/check'
import { choice } from '../settings'
import { endNudge, nudgeToShow, putInBox } from '../tokens/nudge'
import { FRESH, SAVE, type Do } from '../tokens/tips'
import { desksAbove } from './desks'
import { openSettings, showCube } from './panel'
import { takeShot } from './shot'
import { BUTTON } from './where'

// One column's width in points, a little less than the app's own, so the path
// never gets wider than its place.
const CELL = 7.2
// Under this many columns the cube (170 points) and "Is it really done?" don't
// fit side by side.
const TIGHT = 50

export function drawFront(on: On): void {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.isCollapsed) {
      return next(e)
    }
    const shot = await takeShot($, e.surface)
    sawPlace(e.surface, 'above the message box')
    const isPhone = e.surface === 'mobile'
    // While the row in the chat is out of sight, the cube stands here.
    const inChat = isPhone && shot.now.mode === 'working' && choice(shot.prefs, 'phone') === 'chat' && (await getRow($)).isSeen
    const shows = isPhone ? choice(shot.prefs, 'phone') !== 'off' && !inChat : shot.isAbove

    const report = await reportToShow($)
    // The button waits here until the person opens the report or asks for more.
    const hasReport = report !== undefined && e.surface !== 'terminal' && (await getSeenReport($)) !== report.id
    // "Is it really done?": the worst news in one sentence, beside the button.
    const really = report !== undefined && (hasReport || e.surface === 'terminal') ? await cardToShow($, report) : undefined
    const button = really === undefined ? 'See work report' : 'Is it really done?'
    const sentence = (): RenderNode | null => {
      if (really === undefined) {
        return null
      }
      const { Text } = $.ui.resolve(e)

      return <Text {...(isWarning(really) ? { color: 'warning' } : { dimColor: true })}>{SENTENCE[really.level]}</Text>
    }

    // One message at a time: "safe to clear" goes before a tip.
    const safety = await safeToShow($)
    const isSafe = safety?.level === 'safe'
    const tip: { title: string; note: string; does: readonly Do[] } | undefined = safety === undefined
      ? await nudgeToShow($).then(one => one && { ...one, title: `Tip: ${one.text}.` })
      : isSafe
        ? { title: 'Safe to clear this chat.', note: safety.checks.map(one => `${one.text}.`).join(' '), does: [FRESH] }
        : { title: 'Not safe to clear yet.', note: `${safety.why}.`, does: safety.level === 'wait' ? [] : [SAVE] }
    // On the PC, buttons here stick out 4 pixels above and below the room the app
    // keeps for them. So "xs" leaves nothing between two rows, and "md" leaves 8.
    const isPc = e.surface === 'desktop'
    const down = isPc ? 'md' : 'xs'
    const put = (): Promise<void> => (safety === undefined ? endNudge($) : hideSafe($))
    const nudge = (): RenderNode | null => {
      if (tip === undefined) {
        return null
      }
      const { Box, Button, Text } = $.ui.resolve(e)

      return (
        <Box flexDirection="column" gap="xs">
          <Text weight="bold" color={isSafe ? 'success' : 'warning'}>{tip.title}</Text>
          <Text dimColor>{tip.note}</Text>
          <Box columnGap="xs" rowGap={down} flexWrap="wrap">
            {tip.does.filter(one => one.only === undefined || one.only === e.surface).map(one => (
              <Button key={`do-${one.key}`} label={one.label} onPress={async () => {
                if (await putInBox($, one)) {
                  await put()
                }
              }} />
            ))}
            <Button key="not-now" label="Not now" dimColor onPress={put} />
          </Box>
        </Box>
      )
    }

    // The helpers' workstations stand under the cube when it is above the box.
    const agents = isPc && (shot.isAbove || shot.path !== undefined) && shot.desks.length > 0
      ? desksAbove($.ui.resolve(e) as never, shot.prefs, shot.desks, e.props.bodyColumns, shot.path !== undefined)
      : undefined
    const over = (tree: RenderNode): RenderNode => {
      if (agents === undefined) {
        return tree
      }
      const { Box } = $.ui.resolve(e)

      return <Box flexDirection="column" gap="md">{tree}{agents}</Box>
    }

    // Claude keeps a step list: the cube walks along it.
    if (isPc && shot.path !== undefined) {
      const { Box, Button, Svg, Text } = $.ui.resolve(e)
      const room = Math.min(WIDEST, Math.floor((e.props.bodyColumns * CELL) / 20) * 20)
      const drawn = pathPicture(shot, shot.path, room, await $.clock.now())
      const { steps } = shot.path
      const behind = shot.running > 0 ? `${shot.running} in the background` : ''
      const words = isFinished(shot.path)
        // Only the steps of the list count here; the report counts smaller ones.
        ? [`${steps.length === 1 ? 'The step is' : `All ${steps.length} steps are`} done${shot.now.mode === 'done' && report !== undefined ? `, in ${time(report.ms)}` : ''}`, behind]
        : [drawn.alt.replace(/:.*/s, ''), shot.now.mode === 'asking' ? shot.now.word : shot.step, behind]

      return (
        <Box flexDirection="column" gap={tip !== undefined ? 'lg' : agents !== undefined ? 'md' : 'xs'}>
          <Box justifyContent="center"><Svg source={drawn.source} alt={drawn.alt} width={drawn.width} height={drawn.height} isInteractive /></Box>
          {agents}
          {nudge()}
          <Box columnGap="md" rowGap="xs" flexWrap="wrap" alignItems="center" justifyContent="space-between">
            <Text dimColor>{words.filter(one => one !== '').join(' · ')}</Text>
            {sentence()}
            <Box columnGap="xs" rowGap={down} flexWrap="wrap">
              {hasReport && <Button key="report" label={button} onPress={() => openReport($)} />}
              <Button key="settings" label="Cube settings" dimColor onPress={() => openSettings($)} />
            </Box>
          </Box>
        </Box>
      )
    }
    if (!shows || shot.now.mode === 'resting') {
      // Hidden in a small window: one button stays, so there is always a way back.
      const room = await getRoom($)
      const isHidden = e.surface === 'desktop' && choice(shot.prefs, 'place') === 'off' && room >= 0 && room < BUTTON

      if (!isHidden && !hasReport && tip === undefined && agents === undefined) {
        return next(e)
      }
      const { Box, Button } = $.ui.resolve(e)

      return (
        <Box flexDirection="column" gap={isPc ? 'lg' : 'sm'}>
          {agents}
          {nudge()}
          {(hasReport || isHidden) && (
            <Box columnGap="xs" rowGap={down} flexWrap="wrap" alignItems="center">
              {sentence()}
              {hasReport && <Button key="report" label={button} onPress={() => openReport($)} />}
              {isHidden && <Button key="show" label="Show cube" dimColor onPress={() => showCube($)} />}
            </Box>
          )}
        </Box>
      )
    }
    const words = shot.now.mode === 'done' && report !== undefined ? inShort(report) : shot.running > 0 && shot.now.mode === 'working' ? `${shot.step} · ${shot.running} in the background` : shot.step

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)

      return (
        <Box flexDirection="column">
          <Box gap={1}><Text bold color="warning">{shot.now.word}</Text><Text dimColor>{words}</Text></Box>
          {really !== undefined && <Box gap={1}>{sentence()}<Text dimColor>Is it really done? Type /cube report</Text></Box>}
          {nudge()}
        </Box>
      )
    }
    const { Box, Button, Image, Svg, Text } = $.ui.resolve(e)
    const drawn = card(shot, false)
    // In a small window the tip gets the full width, under the cube.
    const isNarrow = e.props.bodyColumns < 70

    const picture = shot.picture !== undefined && e.surface === 'desktop'
      ? <Image source={{ png: shot.picture }} columns={22} rows={7} alt={shot.now.word || 'Your picture'} />
      : <Svg source={drawn.source} alt={drawn.alt} width={170} height={Math.round(170 * drawn.ratio)} isInteractive />
    const buttons = (
      <Box columnGap="xs" rowGap={down} flexWrap="wrap">
        {hasReport && <Button key="report" label={button} onPress={() => openReport($)} />}
        {e.surface === 'desktop' && <Button key="settings" label="Cube settings" dimColor onPress={() => openSettings($)} />}
      </Box>
    )

    // Beside the cube there is no room for the card's sentence and button in a
    // narrow window, so they go under it.
    if (really !== undefined && e.props.bodyColumns < TIGHT) {
      return over(
        <Box flexDirection="column" gap={down}>
          <Box gap="md" alignItems="center">
            {picture}
            <Box flexDirection="column" gap="xs" flexShrink={1}>
              <Text weight="bold" size="heading">{shot.now.word}</Text>
              {words !== '' && <Text dimColor>{words}</Text>}
            </Box>
          </Box>
          {sentence()}
          {buttons}
          {nudge()}
        </Box>,
      )
    }

    const cube = (
      <Box gap="md" alignItems="center">
        {picture}
        <Box flexDirection="column" gap={isPc && !isNarrow && tip !== undefined ? 'lg' : 'xs'} flexShrink={1}>
          <Box flexDirection="column" gap="xs">
            <Box columnGap="md" rowGap="xs" flexWrap="wrap" alignItems="center">
              <Text weight="bold" size="heading">{shot.now.word}</Text>
              {sentence()}
            </Box>
            {words !== '' && <Text dimColor>{words}</Text>}
            {!isNarrow && nudge()}
          </Box>
          {buttons}
        </Box>
      </Box>
    )

    return over(isNarrow && tip !== undefined ? <Box flexDirection="column" gap="sm">{cube}{nudge()}</Box> : cube)
  })

  // A row in the chat, under the person's message. Only the phone needs it.
  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    const live = await getRow($)

    if (e.props.plugin !== 'cube-buddy' || e.props.id !== live.id || e.surface !== 'mobile') {
      return next(e)
    }
    const shot = await takeShot($, e.surface)

    if (shot.now.mode !== 'working' || choice(shot.prefs, 'phone') !== 'chat') {
      return next(e)
    }
    sawPlace(e.surface, 'in the chat')
    const isSeen = e.props.onScreen !== undefined && e.props.onScreen !== null

    if (isSeen !== live.isSeen) {
      void $.clock.after(50, () => setRow($, was => (was.id === live.id ? { ...was, isSeen } : was)))
    }
    const { Svg } = $.ui.resolve(e)
    const drawn = card(shot)

    return <Svg source={drawn.source} alt={drawn.alt} width={280} height={Math.round(280 * drawn.ratio)} isInteractive />
  })

  // The line that says what Claude is doing: our word first, then the real step.
  // Words only: the app keeps this line one text line high and cuts off the rest.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const { mode, word } = await getNow($)

    if (mode !== 'working' || word === '' || e.props.message !== null || choice(await getPrefs($), 'line') === 'off') {
      return next(e)
    }
    const ours = word.replace('…', '')

    return next({ ...e, props: { ...e.props, word: e.surface === 'desktop' ? `${ours} · ${e.props.word}` : ours } })
  })
}
