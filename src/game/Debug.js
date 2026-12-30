// Bruno Simon style debug panel. It only loads when the URL has #debug (or ?debug, or
// /debug). The controls themselves are in debugPanel.js.
export const isDebug = /(^|[#?&/])debug\b/.test(location.hash + location.search + location.pathname)

export class Debug {
  constructor() {
    this.active = isDebug
    this.gui = null
    this.ready = this.active ? import('lil-gui').then(({ default: GUI }) => { this.GUI = GUI }) : Promise.resolve()
    this.frames = 0; this.elapsed = 0
  }
  /** Called once per frame; the panel replaces this with its stats update */
  frame() {}
}
