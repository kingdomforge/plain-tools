// THE OFFICE, part 4: how it stands in Cube settings. The desktop app gets a
// room with a picture for each helper; other apps get the same facts as a list.
import type { Office, Prefs, Room } from '../../types'
import { emptyPicture, roomPicture, tintOf } from './picture'

type Ui = Record<'Box' | 'Button' | 'Text', any> & { Svg?: any }
export type Page = {
  ui: Ui; office: Office; prefs: Prefs; open: string
  // Pictures only where a room can show one, two rooms side by side if wide.
  hasPictures: boolean; columns: number
  press: (id: string) => Promise<void>
}

const TWO_FROM = 56
const LINE = 'rgba(128,128,128,.24)'
const FILL = 'rgba(128,128,128,.07)'
const NONE = 'No helpers right now. Rooms appear when Claude gives part of a job to a helper.'

const short = (text: string, most: number): string => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text)

// Everything about one helper, under its opened room.
function details({ ui }: Page, room: Room) {
  const { Box, Text } = ui
  const first = room.steps - room.last.length + 1

  return (
    <Box key={`about-${room.id}`} flexDirection="column" gap="xs" borderStyle="round" borderColor={LINE} padding="sm">
      <Text weight="semibold" wrap="wrap">{room.task}</Text>
      <Text size="footnote">{`Kind of helper: ${room.kind || 'not said'}`}</Text>
      <Text size="footnote">{`Has worked: ${room.worked}`}</Text>
      <Text size="footnote">{`Steps: ${room.steps}`}</Text>
      {room.quiet !== '' && <Text size="footnote" color="warning">{room.quiet}</Text>}
      <Box flexDirection="column">
        <Text dimColor size="footnote">{room.last.length === 0 ? 'No step yet.' : 'Last steps, newest first:'}</Text>
        {[...room.last].reverse().map((step, at) => <Text size="footnote" wrap="wrap">{`${first + room.last.length - 1 - at}. ${step}`}</Text>)}
      </Box>
    </Box>
  )
}

function pictured(page: Page, room: Room) {
  const { Box, Button, Svg, Text } = page.ui
  const isOpen = page.open === room.id

  return (
    <Box flexDirection="column" gap="xs" width={24} flexGrow={1} flexShrink={1}>
      <Button key={`room-${room.id}`} plain label={`${short(room.task, 60)}. ${room.sign}. ${room.line}`} onPress={() => page.press(room.id)}>
        <Box flexDirection="column" borderStyle="round" borderColor={isOpen ? tintOf(room.tint) : LINE} backgroundColor={FILL}>
          <Svg source={roomPicture(page.prefs, room)} alt={`${room.sign}. ${room.line}`} />
          <Box flexDirection="column" paddingX="sm" paddingY="xs">
            <Text weight="semibold" wrap="truncate-end">{short(room.task, 60)}</Text>
            <Text dimColor size="footnote" wrap="truncate-end">{room.line}</Text>
          </Box>
        </Box>
      </Button>
      {isOpen && details(page, room)}
    </Box>
  )
}

function listed(page: Page, room: Room) {
  const { Box, Button, Text } = page.ui

  return (
    <Box flexDirection="column">
      <Button key={`room-${room.id}`} plain label={`${short(room.task, 60)}: ${room.sign}`} onPress={() => page.press(room.id)} />
      <Text dimColor>{room.line}</Text>
      {page.open === room.id && details(page, room)}
    </Box>
  )
}

export function office(page: Page) {
  const { Box, Svg, Text } = page.ui
  const { rooms, counts, hidden } = page.office
  const perRow = page.hasPictures && page.columns >= TWO_FROM ? 2 : 1
  const rows = rooms.flatMap((_, at) => (at % perRow === 0 ? [rooms.slice(at, at + perRow)] : []))

  return (
    <Box flexDirection="column" gap="sm">
      <Box gap="sm" alignItems="flex-end" flexWrap="wrap">
        <Text size="heading" weight="semibold">Office</Text>
        {counts !== '' && <Text dimColor>{counts}</Text>}
      </Box>
      {rooms.length === 0 && page.hasPictures && Svg && (
        <Box justifyContent="center">
          <Svg source={emptyPicture(page.prefs)} alt="An empty office" />
        </Box>
      )}
      {rooms.length === 0 && <Text dimColor>{NONE}</Text>}
      {!page.hasPictures && rooms.map(room => listed(page, room))}
      {page.hasPictures && rows.map(row => (
        <Box gap="sm" alignItems="flex-start">
          {row.map(room => pictured(page, room))}
          {row.length < perRow && <Box width={24} flexGrow={1} flexShrink={1} />}
        </Box>
      ))}
      {hidden !== '' && <Text dimColor>{hidden}</Text>}
      {rooms.length > 0 && <Text dimColor size="footnote">Press a room to see more about that helper.</Text>}
    </Box>
  )
}
