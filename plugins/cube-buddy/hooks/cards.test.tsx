import { expect, test } from 'claude-code/testing'
import { SETTINGS } from './settings'

const panel = (surface: string) => ({ plugin: 'cube-buddy', component: 'Pane', requestId: 'cube-settings', surface, props: { title: 'Cube settings', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } }) as any
const TABS = ['Behavior', 'Tokens']
const inTabs = SETTINGS.filter(one => TABS.includes(one.tab) && one.options.length > 0)

function app(on: any) {
  const kept = new Map<string, any>()
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => { kept.set(e.key, e.value); return { value: undefined } })
  on('store.keys', () => ({ value: [...kept.keys()] }))
  on('clock.every', () => ({ value: { stop: () => undefined } }))
  on('session.id', () => ({ value: 'one' }))
  on('env.get', () => ({ value: 'C:\\\\Users\\\\YourName' }))
  on('fs.exists', () => ({ value: false }))
  on('theme.set', () => ({ value: { isDrawn: true } }))
  on('command.register', () => ({ value: { command: 'cube' } }))
  on('tool.register', (_: any, e: any) => ({ value: { tool: e.name } }))
  on('ui.toast', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))

  return { kept, saved: (key: string) => kept.get('prefs')?.choices?.[key] }
}
const begin = ($: any) => $.session.start({ cwd: 'C:\\\\Users\\\\YourName\\\\Test' })

test('every choice on the picture tabs can be made, and is saved', async ($, on) => {
  const world = app(on)
  await begin($)
  for (const tab of TABS) {
    const ui = await $.ui.mount(panel('desktop'))
    await ui.press({ key: `tab-${tab}` })
    for (const { key, options } of inTabs.filter(one => one.tab === tab)) {
      for (const { value } of [...options.slice(1), options[0]!]) {
        const isCard = await ui.find({ type: 'Button', key: `set-${key}:${value}` })
        await ui.press({ key: isCard ? `set-${key}:${value}` : `set-${key}` })
        expect(`${key}=${world.saved(key)}`).toBe(`${key}=${value}`)
      }
    }
    await ui.unmount()
  }
})

test('only the picked card says so, and a switch says on or off', async ($, on) => {
  app(on)
  await begin($)
  const ui = await $.ui.mount(panel('desktop'))
  const label = async (key: string) => ((await ui.find({ type: 'Button', key }))?.props as any)?.label
  await ui.press({ key: 'tab-Behavior' })
  await ui.press({ key: 'set-house:nap' })
  expect(await label('set-house:nap')).toMatch(/Chosen$/)
  expect(await label('set-house:grow')).not.toMatch(/Chosen/)
  await ui.press({ key: 'set-meaning:one' })
  await ui.select({ key: 'set-favorite', value: 'dancing' })
  expect((await ui.find({ type: 'Select', key: 'set-favorite' }))?.props?.value).toBe('dancing')
  await ui.press({ key: 'tab-Tokens' })
  expect(await label('set-nudge')).toMatch(/On$/)
  await ui.press({ key: 'set-nudge' })
  expect(await label('set-nudge')).toMatch(/Off$/)
  await ui.unmount()
})

test('the phone and VS Code keep a menu for every choice', async ($, on) => {
  app(on)
  await begin($)
  for (const surface of ['mobile', 'vscode']) {
    const ui = await $.ui.mount(panel(surface))
    for (const tab of TABS) {
      await ui.press({ key: `tab-${tab}` })
      for (const { key } of inTabs.filter(one => one.tab === tab)) {
        expect(await ui.find({ type: 'Select', key: `set-${key}` })).toBeDefined()
      }
    }
    await ui.unmount()
  }
})
