// PLACE: behind the chat. The cube in the corner, and the soft lights.
import type { EngineInterface, On } from 'claude-code'

import { sawPlace } from '../assistant'
import { getRoom, setRoom } from '../memory'
import { backdrop, card, underneath } from '../scene'
import { choice } from '../settings'
import { DESKS } from '../visuals/desks'
import { desksBeside } from './desks'
import { openSettings, showCube } from './panel'
import { takeShot } from './shot'
import { BUTTON } from './where'

// One column's width in points.
const CELL = 7.4
// The room under the cube is for the settings button, as in scene.ts.
const UNDER = 46
const SPACER = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="${UNDER}"></svg>`

let measured = -1

async function remember($: EngineInterface, columns: number): Promise<void> {
  if ((await getRoom($)) !== columns) {
    await setRoom($, () => columns)
  }
}

export function drawBackground(on: On): void {
  // The app says here how much room is free beside the message box. The settings
  // button goes there too, under the cube.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface === 'desktop' && e.props.maxColumns !== measured) {
      measured = e.props.maxColumns
      void $.clock.after(50, () => remember($, measured))
    }
    const { corner, prefs, path } = await takeShot($)
    const room = e.props.maxColumns

    const isHidden = choice(prefs, 'place') === 'off'

    // On the path the cube is above the message box, and so is this button.
    if (e.surface !== 'desktop' || path !== undefined || (corner === 0 && !isHidden) || room < BUTTON) {
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    const isLeft = choice(prefs, 'side') === 'left'
    const inset = Math.min(room - BUTTON, Math.max(0, Math.round((14 + corner / 2) / CELL - BUTTON / 2)))

    return (
      <Box width={room} justifyContent={isLeft ? 'flex-start' : 'flex-end'} paddingRight={isLeft ? 0 : inset}>
        <Client key="settings" module="./button.tsx" props={isHidden ? { label: 'Show cube', act: 'show' } : { label: 'Cube settings', act: 'open' }} />
      </Box>
    )
  })

  on('ui.message', { element: 'settings' }, async ($, e, next) => {
    const act = (e.data as { act?: string } | null)?.act

    if (act === 'open') {
      await openSettings($)
    } else if (act === 'show') {
      await showCube($)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.plugin !== 'cube-buddy' || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    sawPlace(e.surface, 'background')
    const { Box, Svg } = $.ui.resolve(e)
    const shot = await takeShot($, e.surface)

    if (e.surface === 'mobile') {
      // On the phone the cube stands in the chat, so only the lights go here.
      const hidden = { ...shot.prefs, choices: { ...shot.prefs.choices, lights: choice(shot.prefs, 'phone') === 'off' ? 'off' : choice(shot.prefs, 'lights') } }

      return <Svg source={backdrop({ ...shot, prefs: hidden }, 0).source} alt="Soft lights" isInteractive />
    }
    // At a desk, or with helpers at work: the cube's picture, its words and each
    // workstation are drawings of their own, stacked from the bottom corner up, so
    // a new word or step restarts no desk. The app fills the whole window with
    // this box. The soft lights lie behind them.
    const isDesk = DESKS.some(one => one.id === shot.now.visual)

    if (shot.path === undefined && shot.corner > 0 && (isDesk || shot.desks.length > 0)) {
      const isLeft = choice(shot.prefs, 'side') === 'left'
      const cube = card({ ...shot, tasks: [] }, false)
      const height = Math.round(shot.corner * cube.ratio)
      const words = underneath(shot)
      const under = words === undefined ? 0 : Math.round(shot.corner * words.ratio)

      return (
        <Box flexDirection="column" width="100%" height="100%" justifyContent="flex-end" alignItems={isLeft ? 'flex-start' : 'flex-end'} paddingX={2}>
          {choice(shot.prefs, 'lights') === 'on' && (
            <Box key="lights" position="absolute" top={0} bottom={0} left={0} right={0}>
              <Svg source={backdrop(shot, 0).source} alt="Soft lights" isInteractive />
            </Box>
          )}
          {desksBeside({ Box, Svg } as never, shot.prefs, shot.desks, shot.free, UNDER + height + under, isLeft)}
          <Svg key="cube" source={cube.source} alt={cube.alt} width={shot.corner} height={height} isInteractive />
          {words !== undefined && <Svg key="words" source={words.source} alt={shot.now.word || 'Background tasks'} width={shot.corner} height={under} isInteractive />}
          <Svg key="under" source={SPACER} alt="" width={1} height={UNDER} />
        </Box>
      )
    }
    const { source, alt } = backdrop(shot, shot.path === undefined ? shot.corner : 0)

    return <Svg source={source} alt={alt} isInteractive />
  })
}
