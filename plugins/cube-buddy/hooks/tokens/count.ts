// TOKENS: THE COUNTING. The numbers come from the app itself: it says after each
// request what Claude read and wrote. Counting asks no AI and uses no tokens.
import type { EngineInterface } from 'claude-code'

import type { Chat } from '../../types'
import { getChat, getHabits, getPrefs, setChat } from '../memory'
import { note } from '../report/facts'
import { safetyOf } from '../safe/check'
import { choice } from '../settings'
import { tipKey, type Facts } from './tips'
import { NONE, plus, total } from './words'

type Used = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null; model?: string }
type Asked = { model: string; effort?: unknown; agentId?: string }

// One request to Claude. Helpers count too: they use the same plan.
export async function countRequest($: EngineInterface, asked: Asked, used: Used | null | undefined): Promise<void> {
  if (used === null || used === undefined) {
    return
  }
  const one = { requests: 1, fresh: used.input_tokens, saved: used.cache_creation_input_tokens ?? 0, reread: used.cache_read_input_tokens ?? 0, written: used.output_tokens }
  const isHelper = asked.agentId !== undefined
  await note($, was => ({
    ...was, tokens: plus(was.tokens ?? NONE, one),
    ...(isHelper ? { helperTokens: (was.helperTokens ?? 0) + total(one) } : { model: used.model ?? asked.model, effort: String(asked.effort ?? '') }),
  }))
}

type Measured = {
  context: { tokens?: number; window: number }
  rateLimits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]
  promptCache?: { expiresAt?: number; recacheTokens?: number }
}

// How the chat stands. The app says it each time something moved.
export async function measure($: EngineInterface, { context, rateLimits, promptCache }: Measured): Promise<void> {
  await setChat($, was => ({
    ...was, used: context.tokens ?? 0, window: context.window,
    limits: rateLimits.map(one => ({ kind: one.kind, percent: one.percentUsed, resetsAt: Date.parse(one.resetsAt ?? '') || 0 })),
    freshUntil: promptCache?.expiresAt ?? 0, redo: promptCache?.recacheTokens ?? 0,
  }))
}

// What every step carries along: instructions and connected tools. The app
// estimates it on this computer. Once in a chat is enough, and again after a
// change to a model with another window.
export async function weighSetup($: EngineInterface): Promise<void> {
  const { setup: before, window } = await getChat($)

  if (before !== undefined && before.window === window) {
    return
  }
  const parts = (await $.session.usage({ breakdown: 'summary' })).context.breakdown

  if (parts === undefined) {
    return
  }
  const files = parts.memoryFiles.filter(one => one.type !== 'Managed')
  const longest = [...files].sort((a, b) => b.tokens - a.tokens)[0]
  const setup: Chat['setup'] = {
    window, room: parts.rawMaxTokens || window,
    instructions: files.reduce((sum, one) => sum + one.tokens, 0),
    longest: longest?.path.split(/[\\/]/).pop() ?? '', longestTokens: longest?.tokens ?? 0,
    tools: parts.categories.filter(one => one.kind === 'used' && (one.id ?? '').startsWith('mcp_')).reduce((sum, one) => sum + one.tokens, 0),
  }
  await setChat($, was => ({ ...was, setup }))
}

// Everything the tips look at.
export async function factsOf($: EngineInterface): Promise<Facts> {
  const [chat, habits, saved, now, safety] = await Promise.all([getChat($), getHabits($), getPrefs($), $.clock.now(), safetyOf($)])

  return { isSaved: safety?.level === 'safe', chat, habits, now, isOn: tip => choice(saved, tipKey(tip)) === 'on' }
}
