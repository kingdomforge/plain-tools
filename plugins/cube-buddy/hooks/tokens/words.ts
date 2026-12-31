// NUMBERS AND TIMES IN PLAIN WORDS.
import type { Tokens } from '../../types'

// 2941528 becomes "2,941,528".
export const exact = (count: number): string => String(Math.round(count)).replace(/\B(?=(\d{3})+$)/g, ',')

// 2941528 becomes "2.9 million", and 335211 becomes "335,000".
export function about(count: number): string {
  if (count >= 999_500) {
    return `${String(Math.round(count / 100_000) / 10)} million`
  }
  const step = count >= 10_000 ? 1000 : count >= 1000 ? 100 : 1

  return exact(Math.round(count / step) * step)
}

const hour = (at: number): string => new Date(at).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' })
const isToday = (at: number, now: number): boolean => new Date(at).toDateString() === new Date(now).toDateString()
// A day name is only clear within the next days; after that the date goes along.
const day = (at: number, now: number): string =>
  new Date(at).toLocaleString('en-US', at - now < 6 * 86_400_000 ? { weekday: 'long' } : { weekday: 'long', month: 'short', day: 'numeric' })

// "3:45 PM" today, "Friday at 3:45 PM" on another day.
export const timeOf = (at: number, now: number): string => (isToday(at, now) ? hour(at) : `${day(at, now)} at ${hour(at)}`)
// "at 3:45 PM" today, "on Friday at 3:45 PM" on another day.
export const whenOf = (at: number, now: number): string => `${isToday(at, now) ? 'at' : 'on'} ${timeOf(at, now)}`

export const NONE: Tokens = { requests: 0, fresh: 0, saved: 0, reread: 0, written: 0 }
export const plus = (one: Tokens, two: Tokens): Tokens => ({
  requests: one.requests + two.requests, fresh: one.fresh + two.fresh, saved: one.saved + two.saved,
  reread: one.reread + two.reread, written: one.written + two.written,
})
// THE FOUR TOKEN_KINDS, with the names Anthropic uses. What they are and how their prices
// compare comes from Anthropic's own pages, read on December 24, 2026:
//   https://platform.claude.com/docs/en/about-claude/pricing
//   https://platform.claude.com/docs/en/build-with-claude/prompt-caching
//   https://platform.claude.com/docs/en/build-with-claude/thinking/pricing
// No amounts of money here: they differ per model, they change, and a plan has none.
type Kind = { key: 'fresh' | 'written' | 'saved' | 'reread'; name: string; note: string; price: string }
export const TOKEN_KINDS: readonly Kind[] = [
  { key: 'fresh', name: 'Input', note: 'New text that is not saved for reuse', price: 'Normal price' },
  { key: 'written', name: 'Output', note: 'What Claude writes, and its thinking', price: 'Highest price' },
  { key: 'saved', name: 'Cache write', note: 'New text, saved for reuse', price: 'Higher than input' },
  { key: 'reread', name: 'Cache read', note: 'Saved text, used again', price: 'Lowest price' },
]

// Everything Claude went over, and everything together.
export const readIn = (one: Tokens): number => one.fresh + one.saved + one.reread
export const total = (one: Tokens): number => readIn(one) + one.written
