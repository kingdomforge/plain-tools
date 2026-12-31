// The small button beside the message box: "Cube settings" under the cube, or
// "Show cube" when the cube is hidden, so there is always a way back.
// The app allows no normal button there, only this small clickable part.
import type { ClientModule } from 'claude-code'

const SettingsButton: ClientModule<{ label: string; act: string }, boolean> = ({ label, act }, surface) => {
  const { Box, Text } = surface.elements
  surface.onPointer(({ type, button }) => {
    if (type === 'enter' || type === 'leave') {
      surface.setState(type === 'enter')
    } else if (type === 'down' && button === 'left') {
      surface.post({ act })
    }
  })
  const isOver = surface.state === true

  return <Box paddingX={1} backgroundColor={isOver ? '#80808066' : '#80808033'}><Text dimColor={!isOver}>{label}</Text></Box>
}

export default SettingsButton
