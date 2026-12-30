// Bruno Simon style debug panel: only loads when the URL has #debug (or ?debug, or /debug).
// Everything you change here is live. "Copy settings" puts the current config on your
// clipboard so you can paste it into src/game/config.js.
import { config } from './config.js'

export const isDebug = /(^|[#?&/])debug\b/.test(location.hash + location.search + location.pathname)

export class Debug {
  constructor() {
    this.active = isDebug
    this.gui = null
    this.ready = this.active ? this.init() : Promise.resolve()
  }
  async init() {
    const { default: GUI } = await import('lil-gui')
    this.gui = new GUI({ title: 'AETHER debug', width: 300 })
    this.gui.add({ copy: () => this.copy() }, 'copy').name('Copy settings')
    this.fps = { fps: 0 }
    this.gui.add(this.fps, 'fps').name('FPS').listen().disable()
  }
  folder(name) { return this.gui ? this.gui.addFolder(name).close() : null }
  copy() {
    const text = 'export const config = ' + JSON.stringify(config, null, 2)
    navigator.clipboard?.writeText(text)
    console.log(text)
  }
}
