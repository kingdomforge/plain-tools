// THE NUDGE. A chat may show one tip by itself, above the message box. It goes
// away when the person uses it, says "Not now", or sends the next message.
import type { EngineInterface } from 'claude-code'

import { safeToShow } from '../safe/check'
import { getNudge, getPrefs, setNudge } from '../memory'
import { choice } from '../settings'
import { factsOf } from './count'
import { readChat, saveNudged } from './saved'
import { TIPS, tipsFor, type Do, type Facts, type Tip } from './tips'

// Limits belong to the person, not to one chat: say it once, not in every chat.
async function isNews($: EngineInterface, tip: Tip, facts: Facts): Promise<boolean> {
  if (tip.once === undefined) {
    return true
  }
  const told = ((await $.store.get('toldLimits')) as string[] | undefined) ?? []
  const mark = tip.once(facts)

  if (told.includes(mark)) {
    return false
  }
  await $.store.set('toldLimits', [...told, mark].slice(-10))

  return true
}

// `finish`: Claude is done. `back`: the chat has been quiet for a long time.
export async function maybeNudge($: EngineInterface, when: 'finish' | 'back'): Promise<void> {
  const now = await getNudge($)
  // A tip on the screen may still change into the one for a long break.
  const mayChange = now.state === 'none' || (when === 'back' && now.state === 'showing' && now.tip !== 'break')

  if (!mayChange || choice(await getPrefs($), 'nudge') === 'off') {
    return
  }
  // "Safe to clear" already stands there. The tip can wait for another job.
  if (when === 'finish' && (await safeToShow($)) !== undefined) {
    return
  }
  const facts = await factsOf($)
  const fitting = tipsFor(facts).filter(one => one.tip.nudge === when)

  if (fitting.length === 0) {
    return
  }
  if (now.state === 'none' && (await readChat($)).saved.isNudged) {
    await setNudge($, () => ({ tip: '', state: 'over' }))

    return
  }
  for (const { tip } of fitting) {
    if (await isNews($, tip, facts)) {
      await setNudge($, () => ({ tip: tip.id, state: 'showing' }))
      await saveNudged($)

      return
    }
  }
}

export async function endNudge($: EngineInterface): Promise<void> {
  if ((await getNudge($)).state === 'showing') {
    await setNudge($, was => ({ ...was, state: 'over' }))
  }
}

// The tip on the screen, in words that are true right now.
export async function nudgeToShow($: EngineInterface): Promise<{ does: readonly Do[]; text: string; note: string } | undefined> {
  const { tip: id, state } = await getNudge($)
  const tip = TIPS.find(one => one.id === id)

  if (state !== 'showing' || tip === undefined) {
    return undefined
  }
  const facts = await factsOf($)
  const found = facts.isOn(tip.id) && choice(await getPrefs($), 'nudge') === 'on' ? tip.find(facts) : undefined

  return found === undefined ? undefined : { does: tip.does, ...found }
}

// Puts a command in the message box. It never sends it, and it never wipes what
// the person was typing.
export async function putInBox($: EngineInterface, { command, isAsk }: Do): Promise<boolean> {
  const { text } = await $.prompt.read()

  if (text.trim() !== '' && text.trim() !== command) {
    $.ui.toast('Your message box has text in it. Send it or clear it, then press the button again.')

    return false
  }
  const { isFilled } = await $.prompt.fill({ text: command })
  const what = isAsk === true ? 'The request' : command
  $.ui.toast(isFilled ? `${what} is in your message box. Press Enter to ${isAsk === true ? 'send' : 'use'} it.`
    : isAsk === true ? 'Ask Claude: save our notes, commit, and tell me if it is safe to clear.' : `Type ${command} in the message box, then press Enter.`)

  return isFilled
}
