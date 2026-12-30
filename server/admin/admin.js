// AETHER admin panel. Talks only to the local admin server (same origin).
const SECTIONS = {
  site: { title: 'Site', hint: 'Shown at the World Tree.', object: true, fields: [
    ['name', 'Club name'], ['tagline', 'Tagline', 'wide'], ['about', 'About', 'textarea'], ['stats', 'Stats (one per line: value | label)', 'stats'] ] },
  members: { title: 'Members', hint: 'Everyone who built AETHER. Shown when the sword is pulled; searchable.', label: (m) => m.name, sub: (m) => [m.role, m.team, m.years].filter(Boolean).join(' · '), fields: [
    ['name', 'Name'], ['role', 'Designation / role'], ['team', 'Team (e.g. Core team, Alumni)'], ['years', 'Years (e.g. 2024–2026)'], ['avatar', 'Photo', 'image'], ['bio', 'Short bio', 'textarea'],
    ['github', 'GitHub URL'], ['linkedin', 'LinkedIn URL'], ['portfolio', 'Portfolio URL'] ] },
  villagers: { title: 'Villagers', hint: 'Characters on the island. Villager 1 stands by the fountain, then village houses, potion house, blacksmith, tower, portal, lounge, training grounds (10 spots).', label: (v) => v.name, sub: (v) => v.role, fields: [
    ['name', 'Name'], ['role', 'Role'], ['look', 'Look (0–5)', 'number'], ['lines', 'Dialogue (one line per row)', 'lines'] ] },
  projects: { title: 'Projects', hint: 'Shown at the Ancient Ruins.', label: (p) => p.title, sub: (p) => [p.year, (p.tags || []).join(', ')].filter(Boolean).join(' · '), fields: [
    ['title', 'Title'], ['year', 'Year'], ['team', 'Team / authors'], ['tags', 'Tags (comma separated)', 'tags'], ['link', 'Play / view URL'], ['repo', 'Source URL'], ['image', 'Cover image', 'image'], ['description', 'Description', 'textarea'] ] },
  events: { title: 'Events', hint: 'Shown at the Potion House and the Adventure Lounge. Future dates show as upcoming.', label: (e) => e.title, sub: (e) => [e.date, e.location].filter(Boolean).join(' · '), fields: [
    ['title', 'Title'], ['date', 'Date', 'date'], ['location', 'Location'], ['link', 'Link'], ['description', 'Description', 'textarea'] ] },
  history: { title: 'History', hint: 'Timeline in the Magic Tower.', label: (h) => `${h.year} · ${h.title}`, fields: [
    ['year', 'Year'], ['title', 'Title'], ['description', 'Description', 'textarea'] ] },
  achievements: { title: 'Achievements', hint: 'Shown at the Blacksmith.', label: (a) => a.title, sub: (a) => [a.kind, a.date].filter(Boolean).join(' · '), fields: [
    ['title', 'Title'], ['kind', 'Kind', 'select:award,build'], ['date', 'Date', 'date'], ['link', 'Link'], ['description', 'Description', 'textarea'] ] },
  sponsors: { title: 'Sponsors', hint: 'Shown at the Fountain of Patrons in the village.', label: (s) => s.name, sub: (s) => s.tier, fields: [
    ['name', 'Name'], ['tier', 'Tier', 'select:platinum,gold,silver,partner'], ['link', 'Website'], ['logo', 'Logo', 'image'], ['description', 'Description', 'textarea'] ] },
  contact: { title: 'Contact', hint: 'Shown at the Portal.', object: true, fields: [
    ['joinText', 'Join message', 'wide'], ['email', 'Email'], ['discord', 'Discord invite URL'], ['instagram', 'Instagram URL'], ['youtube', 'YouTube URL'], ['github', 'GitHub URL'], ['linkedin', 'LinkedIn URL'], ['joinForm', 'Join form URL'] ] },
}

let token = sessionStorage.getItem('aether-admin-token') || ''
let data = null, current = 'members', dirty = false
const $ = (s) => document.querySelector(s)
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k != null)); return e }

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.headers || {}) } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(body.error || res.statusText), { status: res.status })
  return body
}

async function unlock(t) {
  token = t
  try {
    data = await api('/api/content')
    sessionStorage.setItem('aether-admin-token', token)
    $('#login').hidden = true; $('#app').hidden = false
    render()
  } catch (err) {
    sessionStorage.removeItem('aether-admin-token')
    $('#login-error').textContent = err.status === 401 ? 'That token is not right.' : err.message
  }
}
$('#login-form').addEventListener('submit', (e) => { e.preventDefault(); unlock($('#token').value.trim()) })
$('#logout').addEventListener('click', () => { sessionStorage.removeItem('aether-admin-token'); location.reload() })
if (token) unlock(token)

function setStatus(text, cls = '') { const s = $('#status'); s.textContent = text; s.className = `status ${cls}` }
function markDirty() { dirty = true; setStatus('Unsaved changes', 'dirty'); renderNav() }
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = '' } })
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save() } })

async function save() {
  try {
    await api('/api/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    dirty = false
    setStatus(`Saved at ${new Date().toLocaleTimeString()}. Reload the island to see it. Commit public/content/content.json to publish.`, 'ok')
  } catch (err) { setStatus(`Not saved: ${err.message}`, 'err') }
}
$('#save').addEventListener('click', save)

function renderNav() {
  const nav = $('#nav'); nav.replaceChildren()
  for (const [key, sec] of Object.entries(SECTIONS)) {
    const n = sec.object ? '' : (data[key] || []).length
    nav.append(el('button', { className: key === current ? 'active' : '', onclick: () => { current = key; render() } }, sec.title, el('span', { className: 'count' }, String(n))))
  }
}

function fieldInput(obj, [key, label, type = 'text'], onChange) {
  const wide = ['textarea', 'lines', 'stats', 'wide', 'image'].includes(type) || type === 'tags'
  let input
  if (type === 'textarea' || type === 'lines' || type === 'stats') {
    let value = obj[key] ?? ''
    if (type === 'lines') value = (obj[key] || []).join('\n')
    if (type === 'stats') value = (obj[key] || []).map((s) => `${s.value} | ${s.label}`).join('\n')
    input = el('textarea', { value })
    input.addEventListener('input', () => {
      if (type === 'lines') obj[key] = input.value.split('\n').map((l) => l.trim()).filter(Boolean)
      else if (type === 'stats') obj[key] = input.value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0]).map(([value, label = '']) => ({ value, label }))
      else obj[key] = input.value
      onChange()
    })
  } else if (type.startsWith('select:')) {
    input = el('select', {}, type.slice(7).split(',').map((o) => el('option', { value: o, textContent: o, selected: obj[key] === o })))
    input.addEventListener('change', () => { obj[key] = input.value; onChange() })
  } else if (type === 'image') {
    const text = el('input', { value: obj[key] || '', placeholder: 'https://… or upload' })
    const preview = el('img', { src: obj[key] || '', alt: '' })
    const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true })
    text.addEventListener('input', () => { obj[key] = text.value.trim(); preview.src = obj[key]; onChange() })
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return
      try {
        const { url } = await api(`/api/upload?name=${encodeURIComponent(obj.name || obj.title || key)}`, { method: 'POST', headers: { 'Content-Type': f.type }, body: f })
        obj[key] = url; text.value = url; preview.src = url; onChange()
      } catch (err) { setStatus(`Upload failed: ${err.message}`, 'err') }
    })
    input = el('div', { className: 'img-row' }, preview, text, el('button', { type: 'button', onclick: () => file.click() }, 'Upload'), file)
  } else {
    input = el('input', { type: type === 'wide' ? 'text' : type === 'tags' ? 'text' : type, value: type === 'tags' ? (obj[key] || []).join(', ') : obj[key] ?? '' })
    input.addEventListener('input', () => {
      obj[key] = type === 'tags' ? input.value.split(',').map((t) => t.trim()).filter(Boolean) : type === 'number' ? Number(input.value) : input.value
      onChange()
    })
  }
  return el('label', { className: wide ? 'wide' : '' }, label, input)
}

function render() {
  renderNav()
  const sec = SECTIONS[current]
  $('#title').textContent = sec.title
  $('#hint').textContent = sec.hint
  $('#add').hidden = !!sec.object
  $('#filter').hidden = !!sec.object
  const ed = $('#editor'); ed.replaceChildren()
  if (sec.object) {
    data[current] ||= {}
    ed.append(el('div', { className: 'item' }, el('div', { className: 'fields', style: 'padding-top:14px' }, sec.fields.map((f) => fieldInput(data[current], f, markDirty)))))
    return
  }
  const list = (data[current] ||= [])
  const q = $('#filter').value.toLowerCase()
  list.forEach((item, i) => {
    if (q && !JSON.stringify(item).toLowerCase().includes(q)) return
    const name = el('span', { className: 'name', textContent: sec.label(item) || '(untitled)' })
    const sub = el('span', { className: 'sub', textContent: sec.sub?.(item) || '' })
    const refresh = () => { name.textContent = sec.label(item) || '(untitled)'; sub.textContent = sec.sub?.(item) || ''; markDirty() }
    const move = (d) => (e) => { e.preventDefault(); const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; markDirty(); render() }
    const tools = el('span', { className: 'tools' },
      el('button', { type: 'button', title: 'Move up', onclick: move(-1) }, '↑'),
      el('button', { type: 'button', title: 'Move down', onclick: move(1) }, '↓'),
      el('button', { type: 'button', className: 'danger', title: 'Delete', onclick: (e) => { e.preventDefault(); if (confirm(`Delete "${sec.label(item) || 'this entry'}"?`)) { list.splice(i, 1); markDirty(); render() } } }, 'Delete'))
    ed.append(el('details', { className: 'item', open: !sec.label(item) }, el('summary', {}, name, sub, tools), el('div', { className: 'fields' }, sec.fields.map((f) => fieldInput(item, f, refresh)))))
  })
}
$('#filter').addEventListener('input', render)
$('#add').addEventListener('click', () => {
  const list = (data[current] ||= [])
  list.unshift({ id: `${current[0]}${Date.now().toString(36)}` })
  $('#filter').value = ''
  markDirty(); render()
})
