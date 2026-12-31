// PLACE: the settings tabs with pictures, Behavior and Tokens, in the desktop
// app. Elsewhere the panel shows its plain menus, since only the desktop app
// draws a picture on a button. A setting that has no card here keeps its menu.
import type { Habits, Prefs } from '../../types'
import { JOBS } from '../jobs'
import { hexOf } from '../scene'
import { choice, SETTINGS } from '../settings'
import { TIPS, tipKey } from '../tokens/tips'
import type { Tally } from '../tokens/saved'
import { about, TOKEN_KINDS } from '../tokens/words'
import { PLAY } from '../visuals/index'
import { SAMPLE, sample, signPicture, SWITCH, switchPicture } from './samples'

type Ui = Record<'Box' | 'Button' | 'Select' | 'Svg' | 'Text', any>
type Page = { ui: Ui; saved: Prefs; kept: Habits; tally: Tally; color: string; pick: (key: string, value: string) => Promise<void>; forget: () => Promise<void> }

// THE CARDS. Each choice is: its value, its short name, and a few words about it.
type Choice = readonly [value: string, name: string, note: string]
type Card = { key: string; title: string; note: string; choices: readonly Choice[] }

const PICTURED: readonly Card[] = [
  { key: 'meaning', title: 'What should the cube act out?', note: 'Click the one you like.', choices: [
    ['real', 'The real work', 'A desk for each step'], ['both', 'Loosely', 'In fun pictures'], ['fun', 'Just for fun', 'Anything goes'], ['one', 'My favorite', 'Always the same one']] },
  { key: 'desks', title: 'Helpers (agents)', note: 'How they show while they work.', choices: [
    ['desks', 'A workstation each', 'See what each does'], ['faces', 'One small cube each', 'Just who is there']] },
  { key: 'path', title: 'Claude’s step list', note: 'For bigger jobs, above the message box.', choices: [
    ['walk', 'The cube walks it', 'A light for each step'], ['off', 'Leave it to the app', 'Only the plain list']] },
  { key: 'house', title: 'While you wait', note: 'When work goes on in the background.', choices: [
    ['grow', 'Build a house', 'Bit by bit'], ['nap', 'Take a nap', 'Quiet and calm']] },
  { key: 'tasks', title: 'Background tasks', note: 'How they show up next to the cube.', choices: [
    ['cubes', 'Small cubes', 'One for each task'], ['count', 'A number', 'Just the count'], ['off', 'Nothing', 'Only the big cube']] },
  { key: 'step', title: 'Text under the cube', note: 'What it says while Claude works.', choices: [
    ['real', 'The real step', 'With file names'], ['kind', 'Kind of step', 'No file names'], ['off', 'Only the word', 'Nothing below it']] },
]
const TIP_NOTES: Record<string, string> = {
  break: 'Go on, or start fresh?', long: 'Save, then make it shorter', limit: 'Before you run out',
  small: 'A lighter one may do', search: 'Naming the file helps', setup: 'They count in every chat',
}
const CARD_KEYS = new Set([...PICTURED.map(one => one.key), 'job', 'pace', 'numbers', 'nudge', 'safe', 'remember', ...TIPS.map(one => tipKey(one.id))])
export const hasCard = (key: string): boolean => CARD_KEYS.has(key)

const LINE = 'rgba(128,128,128,.24)'
const FILL = 'rgba(128,128,128,.07)'

// The frame around one group of choices. Two stand side by side when there is room.
function section({ ui }: Page, title: string, note: string, inside: unknown, isWide = false) {
  const { Box, Text } = ui

  return (
    <Box flexDirection="column" gap="sm" width={isWide ? '100%' : 48} flexGrow={1} flexShrink={1} borderStyle="round" borderColor={LINE} padding="md">
      <Box flexDirection="column">
        <Text size="heading" weight="semibold">{title}</Text>
        <Text dimColor size="footnote">{note}</Text>
      </Box>
      {inside}
    </Box>
  )
}

function tiles(page: Page, card: Card) {
  const { Box, Button, Svg, Text } = page.ui
  const picked = choice(page.saved, card.key)

  return (
    <Box gap="xs" flexWrap="wrap">
      {card.choices.map(([value, name, note]) => {
        const isOn = value === picked

        return (
          <Box flexDirection="column" width={17} flexGrow={1} flexShrink={1}>
            <Button key={`set-${card.key}:${value}`} plain label={`${name}. ${note}${isOn ? '. Chosen' : ''}`} onPress={() => page.pick(card.key, value)}>
              <Box flexDirection="column" alignItems="center" gap="xs" borderStyle="round" padding="sm" borderColor={isOn ? page.color : LINE} backgroundColor={isOn ? `${page.color}24` : FILL}>
                <Svg source={sample(page.saved, card.key, value, isOn)} alt="" width={SAMPLE.width} height={SAMPLE.height} />
                <Box flexDirection="column" alignItems="center" minHeight={2}>
                  <Text weight="semibold">{isOn ? `✓ ${name}` : name}</Text>
                  <Text dimColor size="footnote">{note}</Text>
                </Box>
              </Box>
            </Button>
          </Box>
        )
      })}
    </Box>
  )
}

function chips(page: Page, key: string) {
  const { Box, Button, Text } = page.ui
  const picked = choice(page.saved, key)

  return (
    <Box gap="xs" flexWrap="wrap">
      {(SETTINGS.find(one => one.key === key)?.options ?? []).map(({ value, label }) => {
        const isOn = value === picked

        return (
          <Button key={`set-${key}:${value}`} plain label={`${label}${isOn ? '. Chosen' : ''}`} onPress={() => page.pick(key, value)}>
            <Box borderStyle="round" paddingX="md" paddingY="xs" borderColor={isOn ? page.color : LINE} backgroundColor={isOn ? `${page.color}24` : FILL}>
              <Text weight={isOn ? 'semibold' : 'regular'}>{isOn ? `✓ ${label}` : label}</Text>
            </Box>
          </Button>
        )
      })}
    </Box>
  )
}

function lever(page: Page, key: string, name: string, note: string, tip = '') {
  const { Box, Button, Svg, Text } = page.ui
  const isOn = choice(page.saved, key) === 'on'

  return (
    <Button key={`set-${key}`} plain label={`${name}. ${isOn ? 'On' : 'Off'}`} onPress={() => page.pick(key, isOn ? 'off' : 'on')}>
      <Box alignItems="center" gap="sm" borderStyle="round" padding="sm" borderColor={LINE} backgroundColor={isOn ? `${page.color}14` : FILL}>
        {tip !== '' && <Box flexShrink={0}><Svg source={signPicture(page.color, tip, isOn)} alt="" width={40} height={40} /></Box>}
        <Box flexDirection="column" justifyContent="center" flexGrow={1} flexShrink={1} width={12} minHeight={tip === '' ? 2 : 3}>
          <Text weight="semibold" dimColor={!isOn}>{name}</Text>
          <Text dimColor size="footnote">{note}</Text>
        </Box>
        <Box flexShrink={0}><Svg source={switchPicture(page.color, isOn)} alt="" width={SWITCH.width} height={SWITCH.height} /></Box>
      </Box>
    </Button>
  )
}

function wordsOf({ ui, saved, color }: Page) {
  const { Box, Text } = ui
  const job = choice(saved, 'job')
  const words = job === 'made' ? saved.job?.words : JOBS[job]?.words
  const shown = (words?.map(one => one.word) ?? (job === 'made' ? [] : PLAY.flatMap(one => one.words.slice(0, 1)))).slice(0, 8)

  return shown.length === 0
    ? <Text dimColor>Ask Claude in the chat: “Make cube words for a baker.”</Text>
    : <Box columnGap="sm" flexWrap="wrap">{shown.map(word => <Text color={color} weight="semibold">{word}</Text>)}</Box>
}

function behavior(page: Page) {
  const { Box, Select } = page.ui
  const { saved, pick } = page

  return (
    <Box gap="sm" flexWrap="wrap">
      {PICTURED.map(card => section(page, card.title, card.note, (
        <Box flexDirection="column" gap="sm">
          {tiles(page, card)}
          {card.key === 'meaning' && choice(saved, 'meaning') === 'one' && (
            <Select key="set-favorite" label="My favorite" options={PLAY.map(one => ({ value: one.id, label: one.name }))} value={choice(saved, 'favorite') || 'cooking'} onSelect={(picked: string) => pick('favorite', picked)} />
          )}
        </Box>
      )))}
      {section(page, 'A new word every…', 'Slower is calmer.', chips(page, 'pace'))}
      {section(page, 'Words for your kind of work', 'The cube picks from words like these.', (
        <Box flexDirection="column" gap="sm">{chips(page, 'job')}{wordsOf(page)}</Box>
      ), true)}
    </Box>
  )
}

// What the numbers in the four cards are about.
export const tallyNote = ({ jobs, isBusy, isPart }: Tally): string =>
  jobs === 0
    ? 'No job counted in this chat yet. The numbers come with the next one.'
    : `Big number: ${isBusy ? 'this job so far' : 'your last job'}. Below it: ${isPart ? `the last ${jobs} jobs in this chat` : `this chat, ${jobs} ${jobs === 1 ? 'job' : 'jobs'} counted`}.`

function four({ ui, tally, color }: Page) {
  const { Box, Svg, Text } = ui

  return (
    <Box flexDirection="column" gap="xs">
      <Box gap="xs" flexWrap="wrap">
        {TOKEN_KINDS.map(({ key, name, note, price }) => (
          <Box flexDirection="column" gap="xs" width={20} flexGrow={1} flexShrink={1} borderStyle="round" padding="sm" borderColor={`${color}40`} backgroundColor={`${color}14`}>
            <Box alignItems="center" gap="xs">
              <Box flexShrink={0}><Svg source={signPicture(color, key, true)} alt="" width={32} height={32} /></Box>
              <Text weight="semibold">{name}</Text>
            </Box>
            <Box flexDirection="column">
              <Text size="title" weight="bold" color={color}>{about(tally.last[key])}</Text>
              <Text size="footnote">{`This chat: ${about(tally.all[key])}`}</Text>
            </Box>
            <Box flexDirection="column">
              <Text dimColor size="footnote">{note}</Text>
              <Text weight="semibold" size="footnote">{price}</Text>
            </Box>
          </Box>
        ))}
      </Box>
      <Text dimColor size="footnote">The prices compare one token of each kind, for people who pay per token. With a Claude plan this is not a bill.</Text>
    </Box>
  )
}

function tokens(page: Page) {
  const { Box, Button, Text } = page.ui
  const { kept, color } = page
  const numbers = [[kept.jobs, kept.jobs === 1 ? 'job' : 'jobs'], [kept.chats, kept.chats === 1 ? 'chat' : 'chats'], [30, 'days, then it forgets']] as const

  return (
    <Box gap="sm" flexWrap="wrap">
      {section(page, 'Your tokens', tallyNote(page.tally), four(page), true)}
      {section(page, 'What the cube remembers', 'For each job: numbers, the time, and which model and effort were used. Only on this computer. Never what you type, and no file names.', (
        <Box flexDirection="column" gap="xs">
          <Box gap="xs">
            {numbers.map(([count, name]) => (
              <Box flexDirection="column" width={10} flexGrow={1} flexShrink={1} borderStyle="round" padding="sm" borderColor={`${color}40`} backgroundColor={`${color}14`}>
                <Text size="title" weight="bold" color={color}>{`${count}`}</Text>
                <Text dimColor size="footnote">{name}</Text>
              </Box>
            ))}
          </Box>
          {lever(page, 'remember', 'Learn from all my chats', 'So the tips fit you better')}
          {kept.jobs > 0 && <Box><Button key="forget" label="Delete my numbers" dimColor onPress={page.forget} /></Box>}
        </Box>
      ))}
      {section(page, 'In the chat', 'What the cube may tell you by itself. It uses none of your Claude limit.', (
        <Box flexDirection="column" gap="xs">
          {lever(page, 'nudge', 'Show a tip', 'At most one in each chat')}
          {lever(page, 'safe', 'Say when it’s safe to clear', 'After your notes and files are saved')}
          <Text weight="semibold">All the numbers in the work report</Text>
          {chips(page, 'numbers')}
        </Box>
      ))}
      {section(page, 'Which tips do you want?', 'Switch off what you don’t need. The little cube falls asleep.', (
        <Box gap="xs" flexWrap="wrap">
          {TIPS.map(tip => (
            <Box flexDirection="column" width={38} flexGrow={1} flexShrink={1}>
              {lever(page, tipKey(tip.id), tip.name, TIP_NOTES[tip.id] ?? 'A way to use less', tip.id)}
            </Box>
          ))}
        </Box>
      ), true)}
    </Box>
  )
}

// The page for a tab, or nothing when that tab has no pictures yet.
export function cards(tab: string, page: Omit<Page, 'color'>) {
  const color = hexOf(page.saved, { mode: 'working', tool: 'Bash', step: '', word: '', visual: 'computer', floor: 0 })

  return tab === 'Behavior' ? behavior({ ...page, color }) : tab === 'Tokens' ? tokens({ ...page, color }) : undefined
}
