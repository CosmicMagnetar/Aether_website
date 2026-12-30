// What this visitor has already done, kept in their browser.
const KEY = 'aether-progress'
let saved = {}
try { saved = JSON.parse(localStorage.getItem(KEY)) || {} } catch { /* private mode or bad data: start fresh */ }
export const progress = {
  sword: false, spells: false, shards: [], places: [], ...saved,
  save() { try { localStorage.setItem(KEY, JSON.stringify(this)) } catch { /* nothing to do */ } },
  reset() { localStorage.removeItem(KEY); sessionStorage.removeItem('aether-arrived') },
}
