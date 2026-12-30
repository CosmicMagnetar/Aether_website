// AETHER admin panel. Talks only to the local admin server (same origin).
const SECTIONS = {
  overview: { title: 'Overview', hint: 'What is on the island right now.', custom: overview },
  settings: { title: 'Island mood', hint: 'How the island looks and sounds for every visitor.', object: true, fields: [
    ['time', 'Time of day', 'select:twilight,night,dawn,day'], ['intro', 'Play the arrival film on the first visit', 'check'], ['fog', 'Fog (1 is normal)', 'range:0,3,0.1,1'], ['music', 'Music volume', 'range:0,1,0.05,0.6'] ] },
  places: { title: 'Places', hint: 'The name, text and pictures in each place’s panel. Leave a field empty to keep the built-in one.', custom: places },
  site: { title: 'Site', hint: 'Shown at the World Tree.', object: true, fields: [
    ['name', 'Club name'], ['tagline', 'Tagline', 'wide'], ['about', 'About', 'textarea'], ['stats', 'Stats (one per line: value | label)', 'stats'] ] },
  members: { title: 'Members', hint: 'Everyone who built AETHER. Shown when the sword is pulled; searchable.', label: (m) => m.name, sub: (m) => [m.role, m.team, m.years].filter(Boolean).join(' · '), fields: [
    ['name', 'Name'], ['role', 'Designation / role'], ['team', 'Team (e.g. Core team, Alumni)'], ['years', 'Years (e.g. 2024–2026)'], ['avatar', 'Photo', 'image'], ['bio', 'Short bio', 'textarea'],
    ['github', 'GitHub URL'], ['linkedin', 'LinkedIn URL'], ['portfolio', 'Portfolio URL'] ] },
  villagers: { title: 'Villagers', hint: 'The first 14 appear, in this order: fountain, village green, village hall, potion house, north house, blacksmith, tower, portal, campfire, training, magician’s camp, ruins, meadow path, east bank. Whoever has the magician look teaches the spells.', label: (v) => v.name, sub: (v) => v.role, fields: [
    ['name', 'Name'], ['role', 'Role'], ['look', 'Look', 'look'], ['lines', 'Dialogue (one line per row)', 'lines'] ] },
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
  lounge: { title: 'Lounge', hint: 'Shown at the Adventure Lounge, above the next event.', object: true, fields: [['text', 'Welcome text', 'textarea']] },
  contact: { title: 'Contact', hint: 'Shown at the Portal.', object: true, fields: [
    ['joinText', 'Join message', 'wide'], ['email', 'Email'], ['discord', 'Discord invite URL'], ['instagram', 'Instagram URL'], ['youtube', 'YouTube URL'], ['github', 'GitHub URL'], ['linkedin', 'LinkedIn URL'], ['joinForm', 'Join form URL'] ] },
}


const PLACES = { members: ['Sword of Legends', 'Pull the sword: every member of AETHER'], about: ['World Tree', 'The heart of AETHER'], sponsors: ['Fountain of Patrons', 'Our sponsors & partners'], events: ['Potion House', 'Events & activities'], projects: ['Ancient Ruins', 'Games & projects we built'], history: ['Magic Tower', 'Our story so far'], contact: ['Portal', 'Connect with us'], achievements: ['Blacksmith', 'Builds & achievements'], lounge: ['Adventure Lounge', 'Hang out, jams & meetups'], training: ['Training Grounds', 'Swing your sword, knock things over'] }
const LOOKS = ['farmer', 'witch', 'elder', 'smith', 'artist', 'guard', 'bard', 'scholar', 'ranger', 'trainer', 'magician']
const goodUrl = (u) => !u || /^(https?:\/\/|mailto:|\/)/i.test(u)

let token = sessionStorage.getItem('aether-admin-token') || ''
let data = null, saved = '', current = 'overview', place = null, dirty = false
const $ = (s) => document.querySelector(s)
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k != null && k !== false)); return e }

async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.headers || {}) } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(body.error || res.statusText), { status: res.status })
  return body
}

async function unlock(t) {
  token = t
  try {
    data = await api('/api/content'); saved = JSON.stringify(data)
    sessionStorage.setItem('aether-admin-token', token)
    $('#login').hidden = true; $('#app').hidden = false
    render()
  } catch (err) {
    sessionStorage.removeItem('aether-admin-token')
    $('#login-error').textContent = err.status === 401 ? 'That token does not match. Check for extra spaces.' : err.message
  }
}
$('#login-form').addEventListener('submit', (e) => { e.preventDefault(); unlock($('#token').value.trim()) })
$('#logout').addEventListener('click', () => { sessionStorage.removeItem('aether-admin-token'); location.reload() })
if (token) unlock(token)

let hide
function say(text, kind = 'dirty') {
  clearTimeout(hide)
  $('#status').textContent = text
  $('#savebar').className = `show ${kind}`
  if (kind === 'done') hide = setTimeout(() => { $('#savebar').className = '' }, 4500)
}
function markDirty() { dirty = JSON.stringify(data) !== saved; if (dirty) say('Unsaved changes'); else $('#savebar').className = ''; renderNav() }
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = '' } })
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save() } })

/** First thing that would look wrong on the island, or null */
function problem() {
  for (const [key, sec] of Object.entries(SECTIONS)) {
    if (sec.custom) continue
    for (const item of sec.object ? [data[key] || {}] : data[key] || []) {
      if (!sec.object && !(item.name || item.title)) return { key, text: `An entry in ${sec.title} has no ${sec.fields.some((f) => f[0] === 'name') ? 'name' : 'title'}.` }
      for (const [k, label] of sec.fields) if (/url|link|website|photo|image|logo/i.test(label) && !goodUrl(item[k])) return { key, text: `${sec.title}: "${label}" of ${item.name || item.title || sec.title} should start with https://` }
    }
  }
  return null
}
async function save() {
  if (!dirty) return
  const p = problem()
  if (p) { if (current !== p.key) { current = p.key; render() } return say(p.text) }
  try {
    const sent = JSON.stringify(data)
    await api('/api/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: sent })
    saved = sent; dirty = false
    say('Saved. Reload the island to see it, and commit public/content/content.json to publish.', 'done')
  } catch (err) { say(`Not saved: ${err.message}`) }
}
$('#save').addEventListener('click', save)
$('#discard').addEventListener('click', () => { if (confirm('Discard every change since the last save?')) { data = JSON.parse(saved); markDirty(); render() } })

function renderNav() {
  $('#nav').replaceChildren(...Object.entries(SECTIONS).flatMap(([key, sec]) => [
    key === 'site' && el('hr'),
    el('button', { type: 'button', className: key === current ? 'active' : '', onclick: () => { current = key; place = null; $('#filter').value = ''; render(); scrollTo(0, 0) } }, sec.title, sec.object || sec.custom ? null : el('span', { className: 'count' }, String((data[key] || []).length))),
  ].filter(Boolean)))
}

function imagePicker(obj, key, onChange, extra) {
  const text = el('input', { value: obj[key] || '', placeholder: 'https://… or upload', ariaLabel: 'Picture address' })
  const preview = el('img', { alt: '' }), show = () => { preview.style.visibility = obj[key] ? '' : 'hidden'; if (obj[key]) preview.src = obj[key] }
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true })
  text.addEventListener('input', () => { obj[key] = text.value.trim(); show(); onChange() })
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return
    if (f.size > 3_000_000) return say('That picture is over 3 MB. Export a smaller one and try again.')
    try { const { url } = await api(`/api/upload?name=${encodeURIComponent(obj.name || obj.title || place || key)}`, { method: 'POST', headers: { 'Content-Type': f.type }, body: f }); obj[key] = url; text.value = url; show(); onChange() } catch (err) { say(`Upload failed: ${err.message}`) }
  })
  show()
  return el('div', { className: 'img-row' }, preview, text, extra, el('button', { type: 'button', onclick: () => file.click() }, 'Upload'), file)
}

function fieldInput(obj, [key, label, type = 'text'], onChange) {
  const wide = ['textarea', 'lines', 'stats', 'wide', 'image', 'tags', 'look', 'gallery'].includes(type)
  const box = el('div', { className: `field${wide ? ' wide' : ''}` }), id = `f${Math.random().toString(36).slice(2)}`
  let input
  if (['textarea', 'lines', 'stats'].includes(type)) {
    const value = type === 'lines' ? (obj[key] || []).join('\n') : type === 'stats' ? (obj[key] || []).map((s) => `${s.value} | ${s.label}`).join('\n') : obj[key] ?? ''
    input = el('textarea', { value })
    input.addEventListener('input', () => {
      if (type === 'lines') obj[key] = input.value.split('\n').map((l) => l.trim()).filter(Boolean)
      else if (type === 'stats') obj[key] = input.value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0]).map(([value, label = '']) => ({ value, label }))
      else obj[key] = input.value
      onChange()
    })
  } else if (type.startsWith('select:')) {
    input = el('select', {}, type.slice(7).split(',').map((o) => el('option', { value: o, textContent: o[0].toUpperCase() + o.slice(1), selected: obj[key] === o })))
    input.addEventListener('change', () => { obj[key] = input.value; onChange() })
  } else if (type === 'check') {
    input = el('input', { type: 'checkbox', checked: obj[key] !== false })
    input.addEventListener('change', () => { obj[key] = input.checked; onChange() })
  } else if (type.startsWith('range:')) {
    const [min, max, step, normal] = type.slice(6).split(','), out = el('span', { className: 'help' })
    input = el('input', { type: 'range', min, max, step }); input.value = obj[key] ?? normal
    const show = () => { out.textContent = ` ${input.value}` }
    input.addEventListener('input', () => { obj[key] = Number(input.value); show(); onChange() }); show()
    label = [label, out]
  } else if (type === 'look') {
    input = el('div', { className: 'looks' }, LOOKS.map((name, i) => el('button', { type: 'button', className: Number(obj[key]) === i ? 'on' : '', onclick: (e) => { obj[key] = i; input.querySelector('.on')?.classList.remove('on'); e.currentTarget.classList.add('on'); onChange() } }, el('img', { src: `/images/people/${name}.webp`, alt: '' }), name)))
  } else if (type === 'image') input = imagePicker(obj, key, onChange)
  else if (type === 'gallery') {
    input = el('div', { className: 'gallery-edit' })
    const draw = () => input.replaceChildren(...(obj[key] || []).map((pic, i) => {
      const cap = el('input', { value: pic.caption || '', placeholder: 'Caption', ariaLabel: 'Caption' })
      cap.addEventListener('input', () => { pic.caption = cap.value; onChange() })
      const row = imagePicker(pic, 'src', onChange, cap)
      row.append(el('button', { type: 'button', className: 'danger', onclick: () => { obj[key].splice(i, 1); onChange(); draw() } }, 'Remove'))
      return row
    }), el('div', {}, el('button', { type: 'button', onclick: () => { (obj[key] ||= []).push({ src: '', caption: '' }); draw() } }, 'Add a picture')))
    draw()
  } else {
    input = el('input', { type: type === 'wide' || type === 'tags' ? 'text' : type, value: type === 'tags' ? (obj[key] || []).join(', ') : obj[key] ?? '' })
    const isUrl = typeof label === 'string' && /url|link|website/i.test(label), bad = el('p', { className: 'bad' })
    const check = () => { const ok = !isUrl || goodUrl(input.value); box.classList.toggle('invalid', !ok); bad.textContent = ok ? '' : 'Start with https://' }
    input.addEventListener('input', () => { obj[key] = type === 'tags' ? input.value.split(',').map((t) => t.trim()).filter(Boolean) : input.value; check(); onChange() })
    if (isUrl) { queueMicrotask(() => { box.append(bad); check() }) }
  }
  input.id = id
  box.append(el('label', { htmlFor: id }, label), input)
  return box
}

const picture = (key, item) => {
  const src = key === 'villagers' ? `/images/people/${LOOKS[item.look] || LOOKS[0]}.webp` : item.avatar || item.image || item.logo
  return src && goodUrl(src) ? el('img', { className: 'thumb', src, alt: '' }) : el('span', { className: 'thumb' }, String(item.name || item.title || '?')[0].toUpperCase())
}

function render() {
  renderNav()
  const sec = SECTIONS[current], ed = $('#editor')
  $('#title').textContent = sec.title; $('#hint').textContent = sec.hint
  $('#add').hidden = $('#filter').hidden = !!(sec.object || sec.custom)
  ed.replaceChildren()
  if (sec.custom) return sec.custom(ed)
  if (sec.object) { data[current] ||= {}; return ed.append(el('div', { className: 'item plain' }, el('div', { className: 'fields' }, sec.fields.map((f) => fieldInput(data[current], f, markDirty))))) }
  const list = (data[current] ||= []), q = $('#filter').value.toLowerCase()
  if (!list.length) ed.append(el('p', { className: 'empty' }, `Nothing in ${sec.title} yet. Press Add to make the first one.`))
  list.forEach((item, i) => {
    if (q && !JSON.stringify(item).toLowerCase().includes(q)) return
    const name = el('span', { className: 'name' }), sub = el('span', { className: 'sub' }), title = () => { name.textContent = item.name || item.title ? sec.label(item) : 'Untitled'; sub.textContent = sec.sub?.(item) || '' }
    title()
    let pic = picture(current, item)
    const refresh = () => { title(); const n = picture(current, item); pic.replaceWith(n); pic = n; markDirty() }
    const move = (to) => { if (to < 0 || to >= list.length || to === i) return; list.splice(to, 0, list.splice(i, 1)[0]); markDirty(); render() }
    const tool = (text, fn, cls = '') => el('button', { type: 'button', className: cls, onclick: (e) => { e.preventDefault(); fn() } }, text)
    const grip = el('span', { className: 'grip', title: 'Drag to reorder' }, '⋮⋮')
    const row = el('details', { className: 'item', open: !(item.name || item.title) }, el('summary', {}, grip, pic, el('span', {}, name, sub), el('span', { className: 'tools' },
      tool('Up', () => move(i - 1)), tool('Down', () => move(i + 1)), tool('Copy', () => { list.splice(i + 1, 0, { ...structuredClone(item), id: `${current[0]}${Date.now().toString(36)}` }); markDirty(); render() }),
      tool('Delete', () => { if (confirm(`Delete "${sec.label(item) || 'this entry'}"? It is only gone for good once you save.`)) { list.splice(i, 1); markDirty(); render() } }, 'danger'))))
    let filled = false
    const fill = () => { if (!filled) { filled = true; row.append(el('div', { className: 'fields' }, sec.fields.map((f) => fieldInput(item, f, refresh)))) } }
    row.addEventListener('toggle', () => row.open && fill()); if (row.open) fill()
    grip.addEventListener('mousedown', () => { row.draggable = !q })
    row.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; row.classList.add('dragging') })
    row.addEventListener('dragend', () => { row.draggable = false; row.classList.remove('dragging') })
    row.addEventListener('dragover', (e) => { e.preventDefault(); row.classList.add('over') }); row.addEventListener('dragleave', () => row.classList.remove('over'))
    row.addEventListener('drop', (e) => { e.preventDefault(); const from = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(from) && list[from] && from !== i) { const [x] = list.splice(from, 1); list.splice(from < i ? i - 1 : i, 0, x); markDirty() } render() })
    ed.append(row)
  })
}
$('#filter').addEventListener('input', render)
$('#add').addEventListener('click', () => {
  const list = (data[current] ||= [])
  list.unshift({ id: `${current[0]}${Date.now().toString(36)}` })
  $('#filter').value = ''
  markDirty(); render()
})

function places(ed) {
  data.places ||= {}
  if (!place) return ed.append(el('div', { className: 'cols' }, Object.entries(PLACES).map(([id, [t, s]]) => { const p = data.places[id] || {}; return el('button', { type: 'button', className: 'place', onclick: () => { place = id; render() } }, el('img', { src: p.images?.[0]?.src || `/images/zones/${id}-1.webp`, alt: '' }), el('div', {}, el('b', {}, p.title || t), el('span', {}, p.subtitle || s))) })))
  const p = (data.places[place] ||= {})
  $('#title').textContent = PLACES[place][0]
  ed.append(el('div', {}, el('button', { type: 'button', onclick: () => { place = null; render() } }, 'All places')),
    el('div', { className: 'item plain' }, el('div', { className: 'fields' }, [['title', `Name (built in: ${PLACES[place][0]})`], ['subtitle', `Line under the name (built in: ${PLACES[place][1]})`], ['text', 'Extra text at the top of the panel', 'textarea'], ['images', 'Pictures (none: two screenshots of the place)', 'gallery']].map((f) => fieldInput(p, f, markDirty)))))
}

async function overview(ed) {
  const today = new Date().toISOString().slice(0, 10), next = (data.events || []).filter((e) => (e.date || '') >= today).sort((a, b) => a.date.localeCompare(b.date))[0]
  const go = (key) => () => { current = key; render() }, todo = []
  if (!next) todo.push(['No upcoming event. The Potion House says "Nothing scheduled".', 'events'])
  const noPhoto = (data.members || []).filter((m) => !m.avatar).length; if (noPhoto) todo.push([`${noPhoto} of ${data.members.length} members have no photo. Their initials show instead.`, 'members'])
  const noCover = (data.projects || []).filter((p) => !p.image).length; if (noCover) todo.push([`${noCover} of ${data.projects.length} projects have no cover picture.`, 'projects'])
  if (!data.contact?.discord) todo.push(['No Discord invite at the Portal.', 'contact'])
  const p = problem(); if (p) todo.push([p.text, p.key])
  ed.append(el('div', { className: 'block' }, el('h2', {}, 'Next event'), el('div', { className: 'row' }, next ? `${next.title}, ${next.date}${next.location ? `, ${next.location}` : ''}` : 'None planned', el('button', { type: 'button', onclick: go('events') }, 'Events')),
    todo.length ? [el('h2', {}, 'Worth fixing'), ...todo.map(([t, k]) => el('div', { className: 'row' }, t, el('button', { type: 'button', onclick: go(k) }, SECTIONS[k].title)))] : null, el('h2', {}, 'Earlier versions')))
  const box = el('div'); ed.append(box)
  try {
    const list = await api('/api/backups')
    box.replaceChildren(...(list.length ? list.slice(0, 12).map((b) => { const d = new Date(b.file.slice(8, -5).replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, 'T$1:$2:$3.$4Z')); return el('div', { className: 'row' }, isNaN(d) ? b.file : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }), el('button', { type: 'button', onclick: async () => { if (!confirm('Bring this version back? What is there now is kept as a backup.')) return; try { await api('/api/restore', { method: 'POST', body: JSON.stringify({ file: b.file }) }); data = await api('/api/content'); saved = JSON.stringify(data); dirty = false; render(); say('Restored. Reload the island to see it.', 'done') } catch (err) { say(`Not restored: ${err.message}`) } } }, 'Restore')) }) : [el('p', { className: 'empty' }, 'Every save keeps the version before it. They will be listed here.')]))
  } catch (err) { box.append(el('p', { className: 'bad' }, err.message)) }
}
