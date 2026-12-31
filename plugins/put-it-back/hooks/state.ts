// What the mod keeps for this chat.
import { atom, read, update, type EngineInterface } from 'claude-code'

import type { At, Notes, Panel, View } from '../types'

export const atAtom = atom({ plugin: 'put-it-back', key: 'at' } as const, null as At | null, { shape: 'at-1' })
export const viewAtom = atom({ plugin: 'put-it-back', key: 'view' } as const, { points: [], older: 0, kept: [] } as View, { shape: 'view-3' })
export const notesAtom = atom(
  { plugin: 'put-it-back', key: 'notes' } as const,
  { folder: '', broken: '', big: [], over: [], notLooked: [], leftOut: [], links: [], failed: [], outside: [], late: false, cut: false, open: false, inside: false, list: '' } as Notes,
  { shape: 'notes-2' },
)
export const panelAtom = atom(
  { plugin: 'put-it-back', key: 'panel' } as const,
  { open: [], page: 0, shown: 8, ask: null, said: '', space: '', copies: '' } as Panel,
  { shape: 'panel-1' },
)

export function getAt($: EngineInterface) {
  return read($, atAtom)
}
export async function setAt($: EngineInterface, at: At | null): Promise<void> {
  await update($, atAtom, () => at)
}
export function getNotes($: EngineInterface) {
  return read($, notesAtom)
}
export async function setNotes($: EngineInterface, notes: Notes): Promise<void> {
  await update($, notesAtom, () => notes)
}
export function getPanel($: EngineInterface) {
  return read($, panelAtom)
}
export async function setPanel($: EngineInterface, change: Partial<Panel>): Promise<void> {
  await update($, panelAtom, old => ({ ...old, ...change }))
}
export function getView($: EngineInterface) {
  return read($, viewAtom)
}
export async function setView($: EngineInterface, view: View): Promise<void> {
  await update($, viewAtom, () => view)
}
