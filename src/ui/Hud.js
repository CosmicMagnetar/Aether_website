// Small HUD helpers: toasts and the rune shard counter.
export class Hud {
  constructor() {
    this.toastEl = document.getElementById('toast')
    this.shardsEl = document.getElementById('shards')
  }
  toast(text, ms = 3200) {
    if (!this.toastEl) return
    this.toastEl.textContent = text
    this.toastEl.classList.add('visible')
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.toastEl.classList.remove('visible'), ms)
  }
  setShards(n, total) { if (this.shardsEl) this.shardsEl.textContent = `◆ ${n}/${total}` }
}
