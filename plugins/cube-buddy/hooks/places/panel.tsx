// PLACE: the settings panel. It draws itself from the list in settings.ts.
import type { EngineInterface, On } from 'claude-code'

import type { Prefs } from '../../types'
import { getDraft, getHabits, getMessage, getMine, getOffice, getPrefs, getPreview, getRoomAt, getTab, loadPrefs, setDraft, setMessage, setPrefs, setPreview, setRoomAt, setTab } from '../memory'
import { lookAgain, setUpFolder, folderOf } from '../mine'
import { lookAtOffice } from '../office/facts'
import { office } from '../office/panel'
import { openReport } from '../report/facts'
import { card } from '../scene'
import { choice, motionKey, MOTIONS, SETTINGS, START } from '../settings'
import { ownTab, refresh } from '../signals'
import { forgetNumbers, loadHabits, NO_TALLY, tallyChat } from '../tokens/saved'
import { about, TOKEN_KINDS } from '../tokens/words'
import { DESKS, MOMENTS, PLAY, visualOf } from '../visuals/index'
import { cards, hasCard, tallyNote } from './cards'
import { takeShot } from './shot'

const PANEL = { id: 'cube-settings', title: 'Cube settings' } as const
const TABS = ['Look', 'Place', 'Behavior', 'Report', 'Tokens', 'Visuals', 'Words', 'My own', 'Office'] as const
// These tabs are long already, so the office doesn't stand below them.
const FULL = ['Behavior', 'Tokens']
// A thin line between the settings and the office.
const RULE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 1" width="2000" height="1" preserveAspectRatio="none"><rect width="2000" height="1" fill="#808080" fill-opacity=".35"/></svg>'
const CHOICES = PLAY.map(one => ({ value: one.id, label: one.name }))

export async function openSettings($: EngineInterface): Promise<void> {
  await lookAtOffice($)
  await $.ui.open(PANEL)
}

// Brings a hidden cube back to its usual place.
export async function showCube($: EngineInterface): Promise<void> {
  await change($, saved => ({ ...saved, choices: { ...saved.choices, place: 'auto' } }))
}

// Every change is saved for all chats, then shown right away.
async function change($: EngineInterface, edit: (saved: Prefs) => Prefs): Promise<void> {
  await loadPrefs($)
  await setPrefs($, edit)
  await $.store.set('prefs', await getPrefs($))
  await setMessage($, () => '')
  await refresh($)
}

async function set($: EngineInterface, key: string, value: string): Promise<void> {
  await change($, saved => ({ ...saved, choices: { ...saved.choices, [key]: value } }))

  if (key === 'remember') {
    await loadHabits($)
  }
}

async function surprise($: EngineInterface): Promise<void> {
  const choices: Record<string, string> = {}

  for (const setting of SETTINGS.filter(one => one.tab === 'Look' && one.key !== 'size')) {
    const options = setting.options.filter(one => one.value !== 'own' && one.value !== 'still')
    choices[setting.key] = options[Math.floor(Math.random() * options.length)]?.value ?? ''
  }
  await change($, saved => ({ ...saved, choices: { ...saved.choices, ...choices } }))
}

async function addWord($: EngineInterface, text: string): Promise<void> {
  const word = text.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 24)
  const visual = await getDraft($)

  if (word === '') {
    await setMessage($, () => 'Type a word first.')

    return
  }
  await change($, saved => ({ ...saved, words: [...saved.words.filter(one => one.word !== word), { word, visual }] }))
  await setMessage($, () => `Added "${word}". It shows "${visualOf(visual).name}".`)
}

async function setColor($: EngineInterface, text: string): Promise<void> {
  const hex = /^#?([0-9a-f]{6})$/i.exec(text.trim())?.[1]

  if (hex === undefined) {
    await setMessage($, () => 'Use six letters or numbers, such as #ff8800.')

    return
  }
  await set($, 'ownColor', `#${hex.toLowerCase()}`)
}

async function forget($: EngineInterface): Promise<void> {
  await forgetNumbers($)
  await setMessage($, () => 'Deleted.')
}

export function drawPanel(on: On): void {
  on('command.run', { command: 'cube' }, async ($, e) => {
    if (/report/i.test(e.args)) {
      await openReport($)

      return { text: 'Work report opened.' }
    }
    await openSettings($)

    return { text: 'Cube settings opened.' }
  })

  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    if (e.props.link !== undefined || e.props.selection !== undefined) {
      return next(e)
    }
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        <Button key="cube" label="Cube settings" onPress={() => openSettings($)} />
        <Button key="report" label="Work report" onPress={() => openReport($)} />
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANEL.id }, async ($, e) => {
    const [saved, open, note, showing, list, shot, kept] = await Promise.all([
      getPrefs($), getTab($), getMessage($), getPreview($), getMine($), takeShot($, e.surface), getHabits($),
    ])
    const ui = $.ui.resolve(e)
    const { Box, Button, Input, Select, Text } = ui
    const seen = showing === '' ? shot : {
      prefs: saved, tasks: shot.tasks, step: visualOf(showing).note,
      now: { ...shot.now, visual: showing, word: visualOf(showing).name, floor: 8 },
    }
    const drawn = card(seen)
    const width = 300
    // The tab with pictures, where the app can draw it.
    const tally = open === 'Tokens' ? await tallyChat($) : NO_TALLY
    const page = e.surface === 'desktop' && 'Svg' in ui
      ? cards(open, { ui, saved, kept, tally, pick: (key, value) => set($, key, value), forget: () => forget($) })
      : undefined

    // The office: a tab of its own, and below the shorter tabs.
    const isBelow = open !== 'Office' && !FULL.includes(open) && choice(saved, 'office') === 'on'
    const rooms = open === 'Office' || isBelow
      ? office({
          ui, prefs: saved, office: await getOffice($), open: await getRoomAt($),
          hasPictures: e.surface === 'desktop' && 'Svg' in ui, columns: e.props.bodyColumns,
          press: id => setRoomAt($, was => (was === id ? '' : id)),
        })
      : undefined

    const mine = open === 'My own' ? ownTab(saved, list) : undefined

    const picker = (key: string, label: string, options: readonly { value: string; label: string }[], value: string) => (
      <Box justifyContent="space-between" alignItems="center" gap="md">
        <Text>{label}</Text>
        <Select key={`set-${key}`} options={[...options]} value={value} onSelect={picked => set($, key, picked)} />
      </Box>
    )

    return (
      <Box flexDirection="column" gap="md">
        {'Svg' in ui && e.surface !== 'terminal' && (
          <Box justifyContent="center">
            <ui.Svg source={drawn.source} alt={drawn.alt} width={width} height={Math.round(width * drawn.ratio)} isInteractive />
          </Box>
        )}
        {showing !== '' && <Button key="live" label="Back to what Claude is doing" onPress={() => setPreview($, () => '')} />}
        <Box gap="xs" flexWrap="wrap">
          {TABS.map(name => (
            <Button key={`tab-${name}`} label={name === open ? `● ${name}` : name} dimColor={name !== open} onPress={async () => {
              await setTab($, () => name)
              await setMessage($, () => '')
            }} />
          ))}
        </Box>
        {note !== '' && <Text color="warning">{note}</Text>}

        {page}
        {SETTINGS.filter(one => one.tab === open && one.options.length > 0 && !(page && hasCard(one.key))).map(one => picker(one.key, one.label, one.options, choice(saved, one.key)))}

        {open === 'Look' && choice(saved, 'color') === 'own' && (
          <Input key="own-color" label="My color" placeholder="#ff8800" value={saved.choices['ownColor'] ?? ''} submitLabel="use" onSubmit={text => setColor($, text)} />
        )}
        {open === 'Look' && <Button key="surprise" label="Surprise me" onPress={() => surprise($)} />}
        {open === 'Report' && <Text dimColor>The cube counts what Claude did by itself. It sends the report nowhere, and it uses none of your Claude limit.</Text>}
        {open === 'Report' && <Button key="open-report" label="Open the newest report" onPress={() => openReport($)} />}
        {!page && open === 'Tokens' && <Text dimColor>{tallyNote(tally)}</Text>}
        {!page && open === 'Tokens' && TOKEN_KINDS.map(({ key, name, note }) => <Text>{`${name}: ${about(tally.last[key])}. This chat: ${about(tally.all[key])}. ${note}.`}</Text>)}
        {!page && open === 'Tokens' && <Text dimColor>The cube counts by itself, and uses none of your Claude limit. For each job it keeps numbers, the time, and which model and effort were used, only on this computer. Never what you type, and no file names.</Text>}
        {!page && open === 'Tokens' && <Text dimColor>{`Kept now: ${kept.jobs} ${kept.jobs === 1 ? 'job' : 'jobs'} in ${kept.chats} ${kept.chats === 1 ? 'chat' : 'chats'}. Anything older than 30 days goes away by itself.`}</Text>}
        {!page && open === 'Tokens' && kept.jobs > 0 && <Button key="forget" label="Delete my numbers" onPress={() => forget($)} />}
        {!page && open === 'Behavior' && choice(saved, 'meaning') === 'one' && picker('favorite', 'My favorite', CHOICES, choice(saved, 'favorite') || 'cooking')}

        {open === 'Visuals' && <Text dimColor>The desks are what "The real work" shows. A desk that is off makes way for a fitting visual from above.</Text>}
        {open === 'Visuals' && [...PLAY, ...MOMENTS, ...DESKS].map(one => {
          // The moments can't be turned off.
          const isPlay = !MOMENTS.includes(one)
          const isOff = saved.off.includes(one.id)

          return (
            <Box justifyContent="space-between" alignItems="center" gap="md">
              <Box flexDirection="column" flexShrink={1}>
                <Text dimColor={isOff}>{one.name}</Text>
                <Text dimColor size="caption">{one.note}</Text>
              </Box>
              <Box gap="xs" alignItems="center">
                <Select key={`motion-${one.id}`} options={[...MOTIONS]} value={saved.choices[motionKey(one.id)] ?? ''} onSelect={picked => set($, motionKey(one.id), picked)} />
                <Button key={`see-${one.id}`} label="See it" onPress={() => setPreview($, () => one.id)} />
                {isPlay && <Button key={`turn-${one.id}`} label={isOff ? 'Turn on' : 'Turn off'} dimColor onPress={() => change($, was => ({
                  ...was, off: was.off.includes(one.id) ? was.off.filter(id => id !== one.id) : [...was.off, one.id],
                }))} />}
              </Box>
            </Box>
          )
        })}

        {open === 'Words' && (
          <Box flexDirection="column" gap="sm">
            <Text dimColor>{`${PLAY.reduce((sum, one) => sum + one.words.length, 0)} words are built in. Add your own and choose what the cube does.`}</Text>
            <Select key="new-visual" label="The cube does" options={CHOICES} value={await getDraft($)} onSelect={picked => setDraft($, () => picked)} />
            <Input key="new-word" label="New word" placeholder="Scheming" submitLabel="add" onSubmit={text => addWord($, text)} />
            {choice(saved, 'meaning') === 'real' && <Text dimColor>With "The real work" (tab Behavior) a word you add here shows only while a desk is switched off.</Text>}
            <Text dimColor>{saved.job === undefined
              ? 'For words about your own kind of work, ask Claude in the chat: "Make cube words for a baker."'
              : `Made by Claude for ${saved.job.name}: ${saved.job.words.map(one => one.word).join(', ')}`}</Text>
            {saved.words.map(one => (
              <Box justifyContent="space-between" alignItems="center" gap="md">
                <Text>{`${one.word}: ${visualOf(one.visual).name}`}</Text>
                <Button key={`drop-${one.word}`} label="Remove" dimColor onPress={() => change($, was => ({ ...was, words: was.words.filter(own => own.word !== one.word) }))} />
              </Box>
            ))}
          </Box>
        )}

        {mine !== undefined && (
          <Box flexDirection="column" gap="sm">
            <Text>Use your own pictures (PNG) or drawings (SVG).</Text>
            <Text dimColor>{`Folder: ${await folderOf($)}`}</Text>
            <Text dimColor>{`Name a file after a word or a moment, such as ${mine.example}.png, waiting.png or any.svg.`}</Text>
            <Box gap="xs">
              <Button key="folder" label="Make my folder" onPress={async () => {
                const folder = await setUpFolder($)
                await setMessage($, () => `Ready: ${folder}`)
              }} />
              <Button key="again" label="Look again" onPress={async () => {
                await lookAgain($)
                await setMessage($, () => 'Looked for your files.')
              }} />
            </Box>
            {list.length === 0 && <Text dimColor>No files yet.</Text>}
            {list.map((one, at) => <Text dimColor={one.problem !== ''}>{`${one.name}.${one.kind}${mine.why[at] === '' ? ' is ready' : `: ${mine.why[at]}`}`}</Text>)}
          </Box>
        )}

        {open === 'Office' && rooms}

        <Button key="reset" label="Start over with the first settings" dimColor onPress={() => change($, () => START)} />
        {isBelow && ('Svg' in ui && e.surface !== 'terminal'
          ? <ui.Svg source={RULE} alt="" height={1} />
          : <Text dimColor>{'─'.repeat(Math.max(8, Math.min(60, e.props.bodyColumns)))}</Text>)}
        {isBelow && rooms}
      </Box>
    )
  })
}

