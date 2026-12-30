// Themed screens that open when you enter a zone. Each zone has its own look:
// the World Tree is a guild roster, the Magic Tower a parchment timeline,
// the Portal a glowing gateway, and so on. Content comes from content.json.
import { getContent } from '../content/api.js'

const root = () => document.getElementById('screen')
let open = false
const closedListeners = []
export const isScreenOpen = () => open
export const onScreenClosed = (fn) => closedListeners.push(fn)

// tiny DOM helper: h('div.class', { attrs }, children...)
function h(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split('.')
  const el = document.createElement(name || 'div')
  if (classes.length) el.className = classes.join(' ')
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue
    if (k === 'style') el.style.cssText = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else el.setAttribute(k, v)
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)))
  return el
}
const safeUrl = (u) => (typeof u === 'string' && /^(https?:|mailto:|\/|\.\/)/i.test(u.trim()) ? u.trim() : null)
const link = (url, label, cls = 'btn') => safeUrl(url) && h(`a.${cls}`, { href: safeUrl(url), target: '_blank', rel: 'noopener' }, label)
const initials = (name = '?') => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const empty = (text) => h('p.empty', {}, text)
const fmtDate = (d) => { const x = new Date(d); return isNaN(x) ? d || '' : x.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }

const RENDERERS = {
  about(c) {
    const s = c.site || {}
    return [
      h('p.lead', {}, s.tagline || ''),
      h('p', {}, s.about || ''),
      s.stats?.length && h('div.stats', {}, s.stats.map((st) => h('div.stat', {}, h('strong', {}, st.value), h('span', {}, st.label)))),
      h('p.hint', {}, 'Walk the island to find members at the World Tree, projects at the Ancient Stones, our story in the Magic Tower and a way in through the Portal.'),
    ]
  },
  members(c) {
    const list = c.members || []
    if (!list.length) return [empty('No members yet. Add them in the admin panel.')]
    const grid = h('div.grid')
    const count = h('p.meta')
    const draw = (q = '') => {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean)
      const match = list.filter((m) => {
        const hay = [m.name, m.role, m.team, m.years, m.bio].join(' ').toLowerCase()
        return words.every((w) => hay.includes(w))
      })
      count.textContent = `${match.length} of ${list.length} members`
      grid.replaceChildren(...match.map((m) => h('article.card.member', {},
        h('div.avatar', {}, safeUrl(m.avatar) ? h('img', { src: safeUrl(m.avatar), alt: '' }) : initials(m.name)),
        h('div', {}, h('h4', {}, m.name), h('p.role', {}, [m.role, m.years].filter(Boolean).join(' · ')), m.team && h('span.chip', {}, m.team), m.bio && h('p.small', {}, m.bio),
          h('div.links', {}, link(m.github, 'GitHub', 'chip'), link(m.linkedin, 'LinkedIn', 'chip'), link(m.portfolio, 'Portfolio', 'chip'))),
      )))
    }
    const input = h('input.search', { type: 'search', placeholder: 'Search by name, role, team or year', 'aria-label': 'Search members', oninput: (e) => draw(e.target.value) })
    draw()
    return [h('p', {}, 'Everyone who built AETHER, past and present.'), input, count, grid]
  },
  lounge(c) {
    const today = new Date().toISOString().slice(0, 10)
    const next = [...(c.events || [])].filter((e) => (e.date || '') >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0]
    return [
      h('p.lead', {}, c.lounge?.text || 'Pull up a log. This is where the guild hangs out between quests.'),
      next && h('div.card', {}, h('p.kicker', {}, 'Next gathering'), h('h4', {}, next.title), h('p.meta', {}, `${fmtDate(next.date)} · ${next.location || ''}`), h('p', {}, next.description || '')),
      link(c.contact?.discord, 'Join the Discord', 'btn big'),
    ]
  },
  training() {
    return [
      h('p.lead', {}, 'Practice your swordplay here.'),
      h('p', {}, 'Pull the Sword of Legends from the stone under the World Tree, then press F (or tap ⚔) to swing. Crates and pumpkins break; barrels, balls and dummies just go flying.'),
      h('p.hint', {}, 'Tip: hold Shift to run, Space to jump, Q to wave at villagers.'),
    ]
  },
  projects(c) {
    const list = c.projects || []
    if (!list.length) return [empty('No projects yet.')]
    return [h('div.grid', {}, list.map((p) => h('article.card.project', {},
      safeUrl(p.image) && h('img.cover', { src: safeUrl(p.image), alt: '' }),
      h('div.rune', {}, '◆'),
      h('h4', {}, p.title), h('p.meta', {}, [p.year, p.team].filter(Boolean).join(' · ')),
      h('p', {}, p.description || ''),
      p.tags?.length && h('div.tags', {}, p.tags.map((t) => h('span.chip', {}, t))),
      h('div.links', {}, link(p.link, 'Play / view'), link(p.repo, 'Source', 'btn ghost')),
    )))]
  },
  history(c) {
    const list = [...(c.history || [])].sort((a, b) => String(a.year).localeCompare(String(b.year)))
    if (!list.length) return [empty('Our story is still being written.')]
    return [h('ol.timeline', {}, list.map((e) => h('li', {}, h('span.year', {}, e.year), h('div', {}, h('h4', {}, e.title), h('p', {}, e.description || '')))))]
  },
  events(c) {
    const today = new Date().toISOString().slice(0, 10)
    const list = [...(c.events || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)))
    const up = list.filter((e) => (e.date || '') >= today), past = list.filter((e) => (e.date || '') < today).reverse()
    const row = (e) => h('article.event', {}, h('div.date', {}, fmtDate(e.date)), h('div', {}, h('h4', {}, e.title), h('p.meta', {}, e.location || ''), h('p', {}, e.description || ''), link(e.link, 'Details')))
    return [
      h('h3', {}, 'Brewing next'), up.length ? up.map(row) : empty('Nothing scheduled right now.'),
      past.length && h('h3', {}, 'Already brewed'), past.map(row),
    ]
  },
  achievements(c) {
    const list = c.achievements || []
    if (!list.length) return [empty('The forge is warming up.')]
    return [h('div.grid', {}, list.map((a) => h('article.card.trophy', {}, h('div.icon', {}, a.kind === 'build' ? '⚒' : '🏆'), h('h4', {}, a.title), h('p.meta', {}, fmtDate(a.date)), h('p', {}, a.description || ''), link(a.link, 'More'))))]
  },
  sponsors(c) {
    const list = c.sponsors || []
    const tiers = ['platinum', 'gold', 'silver', 'partner']
    if (!list.length) return [empty('Want to support AETHER? Reach us through the Portal.')]
    return tiers.filter((t) => list.some((s) => (s.tier || 'partner') === t)).map((t) => h('section', {},
      h('h3', {}, t[0].toUpperCase() + t.slice(1)),
      h('div.grid', {}, list.filter((s) => (s.tier || 'partner') === t).map((s) => h(`article.card.sponsor.${t}`, {},
        safeUrl(s.logo) ? h('img.logo', { src: safeUrl(s.logo), alt: s.name }) : h('div.logo-text', {}, s.name),
        h('h4', {}, s.name), h('p', {}, s.description || ''), link(s.link, 'Visit')))),
    ))
  },
  contact(c) {
    const k = c.contact || {}
    const items = [['Discord', k.discord], ['Instagram', k.instagram], ['YouTube', k.youtube], ['GitHub', k.github], ['LinkedIn', k.linkedin], ['Email', k.email && `mailto:${k.email}`]]
    const links = items.filter(([, u]) => safeUrl(u))
    return [
      h('p.lead', {}, k.joinText || 'Step through the portal and join the guild.'),
      links.length ? h('div.portal-links', {}, links.map(([label, url]) => link(url, label, 'btn big'))) : empty('Contact links will appear here.'),
      safeUrl(k.joinForm) && h('p', {}, link(k.joinForm, 'Join AETHER', 'btn big primary')),
    ]
  },
}

export async function openScreen(zone) {
  const el = root()
  const content = await getContent()
  const body = (RENDERERS[zone.screen] || (() => [empty('Coming soon')]))(content)
  el.replaceChildren(h(`div.panel.theme-${zone.screen}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': zone.title },
    h('header', {}, h('div', {}, h('p.kicker', {}, zone.subtitle), h('h2', {}, zone.title)),
      h('button.close', { 'aria-label': 'Close', onclick: closeScreen }, '✕')),
    h('div.body', {}, body),
  ))
  el.classList.add('visible')
  open = true
  el.querySelector('.close')?.focus()
  el.onclick = (e) => { if (e.target === el) closeScreen() }
}

export function closeScreen() {
  const el = root()
  el.classList.remove('visible')
  open = false
  closedListeners.forEach((fn) => fn())
}
