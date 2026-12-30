// Everything on screen that isn't a panel: shard counter, toasts, the banner when
// you enter a new land, the spell bar and the "on the way" button.
const $ = (id) => document.getElementById(id)

export class Hud {
  constructor(game) {
    this.game = game
    this.toastEl = $('toast'); this.shards = $('shards').querySelector('b'); this.total = $('shards').querySelector('i')
    this.banner = $('banner'); this.spells = $('spells')
    this.manaBar = this.spells.querySelector('.mana span')
    const help = $('help'), toggle = () => { help.hidden = !help.hidden }
    $('help-toggle').addEventListener('click', toggle)
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea')) return; if (e.code === 'KeyH') toggle(); if (e.code === 'Escape') help.hidden = true })
    addEventListener('pointerdown', (e) => { if (!help.hidden && !e.target.closest('#help, #help-toggle')) help.hidden = true })
    $('travel').addEventListener('click', () => game.player.cancelTravel())
  }
  toast(text, ms = 3400) {
    this.toastEl.textContent = text
    this.toastEl.classList.add('visible')
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.toastEl.classList.remove('visible'), ms)
  }
  setShards(n, total, bump = false) {
    this.shards.textContent = n; this.total.textContent = `/${total}`
    if (bump) this.shards.parentElement.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,1.6,.4,1)' })
  }
  /** Name of the land you just walked into */
  enter(biome) {
    this.banner.querySelector('.name').textContent = biome.name
    this.banner.querySelector('.line').textContent = biome.line
    this.banner.style.setProperty('--tint', biome.color)
    this.banner.classList.remove('show'); void this.banner.offsetWidth; this.banner.classList.add('show')
  }
  titleCard() {
    const el = $('title-card')
    el.querySelector('p').textContent = matchMedia('(pointer: coarse)').matches ? 'Use the stick to walk. Tap a place to run there.' : 'WASD to walk. Click anywhere to run there.'
    el.classList.add('show')
    setTimeout(() => el.classList.remove('show'), 4600)
  }
  travelling(on) { $('travel').hidden = !on }

  showSpells(list, cast) {
    const slots = this.spells.querySelector('.slots')
    slots.replaceChildren(...list.map((s, i) => {
      const b = document.createElement('button')
      b.type = 'button'; b.title = `${s.name}. ${s.hint}`; b.setAttribute('aria-label', s.name)
      b.style.setProperty('--c', s.color)
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${s.icon}"/></svg><kbd>${i + 1}</kbd>` // both come from our own code
      b.addEventListener('click', () => cast(i))
      return b
    }))
    this.slots = [...slots.children]
    this.spells.hidden = false
  }
  setMana(mana, list) {
    if (Math.abs(mana - (this.lastMana ?? -9)) < 0.4) return
    this.lastMana = mana
    this.manaBar.style.transform = `scaleX(${mana / 100})`
    this.slots.forEach((b, i) => b.classList.toggle('dry', mana < list[i].cost))
  }
  pressSpell(i) { this.slots[i].animate([{ transform: 'translateY(-8px) scale(1.12)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.4,.4,1)' }) }
  shakeMana() { this.spells.animate([0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260) }
}
