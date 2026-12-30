import '@fontsource-variable/grenze-gotisch/wght.css'
import '@fontsource-variable/figtree/wght.css'
import './ui/style.css'
import { Game } from './game/Game.js'
import { isDebug } from './game/Debug.js'

const loader = document.getElementById('loader')
const bar = loader.querySelector('.bar span')
const label = loader.querySelector('.label')

const game = new Game(document.getElementById('app'))
window.__aether = game // handy in the console while developing

game.start((text, p) => {
  label.textContent = text
  bar.style.transform = `scaleX(${p})`
}).then(() => {
  document.body.classList.replace('loading', 'ready')
  if (isDebug) document.body.classList.add('debug')
}).catch((err) => {
  console.error(err)
  label.textContent = 'The island did not load. Refresh the page to try again.'
})

// The admin link only exists on the local dev server, never in the built site.
if (import.meta.env.DEV) {
  const a = document.getElementById('admin-link')
  a.hidden = false
  a.href = 'http://127.0.0.1:5174/'
}
