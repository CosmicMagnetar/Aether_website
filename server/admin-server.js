// ---------------------------------------------------------------------------
// AETHER local admin server
//
//   npm run admin   ->  http://127.0.0.1:5174
//
// Runs only on your own computer (bound to 127.0.0.1, refuses other hosts).
// It edits public/content/content.json, the "database" the public site reads.
// Every save keeps a backup in content-backups/. Commit and push the JSON to
// publish the change (or point VITE_CONTENT_URL at a hosted backend later).
// Writes need the admin token: set ADMIN_TOKEN in .env.local, or one is made
// for you in .admin-token on first run. Both files are git-ignored.
// ---------------------------------------------------------------------------
import http from 'node:http'
import fs from 'node:fs/promises'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CONTENT = path.join(ROOT, 'public/content/content.json')
const BACKUPS = path.join(ROOT, 'content-backups')
const UPLOADS = path.join(ROOT, 'public/uploads')
const UI = path.join(ROOT, 'server/admin')
const HOST = '127.0.0.1'
const PORT = Number(process.env.ADMIN_PORT || 5174)

function loadToken() {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN
  const envFile = path.join(ROOT, '.env.local')
  if (existsSync(envFile)) {
    const m = readFileSync(envFile, 'utf8').match(/^ADMIN_TOKEN=(.+)$/m)
    if (m) return m[1].trim()
  }
  const tokenFile = path.join(ROOT, '.admin-token')
  if (existsSync(tokenFile)) return readFileSync(tokenFile, 'utf8').trim()
  const token = crypto.randomBytes(18).toString('base64url')
  writeFileSync(tokenFile, token + '\n', { mode: 0o600 })
  return token
}
const TOKEN = loadToken()

const ARRAYS = ['members', 'villagers', 'projects', 'events', 'history', 'achievements', 'sponsors']
function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'Content must be an object'
  for (const k of ARRAYS) if (data[k] !== undefined && !Array.isArray(data[k])) return `"${k}" must be a list`
  for (const k of ARRAYS) for (const item of data[k] || []) if (!item || typeof item !== 'object') return `Every entry in "${k}" must be an object`
  for (const k of ['site', 'contact', 'lounge', 'places', 'settings']) if (data[k] !== undefined && (typeof data[k] !== 'object' || data[k] === null || Array.isArray(data[k]))) return `"${k}" must be an object`
  if (JSON.stringify(data).length > 2_000_000) return 'Content is too large'
  return null
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const IMAGE_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' }

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' })
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy() } else chunks.push(c) })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function authorized(req) {
  const h = req.headers.authorization || ''
  const given = Buffer.from(h.replace(/^Bearer /, ''))
  const want = Buffer.from(TOKEN)
  return given.length === want.length && crypto.timingSafeEqual(given, want)
}

/** Keep a copy of what is there now, then replace it in one step */
async function store(data) {
  await fs.mkdir(BACKUPS, { recursive: true })
  await fs.copyFile(CONTENT, path.join(BACKUPS, `content-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)).catch(() => {})
  const old = (await fs.readdir(BACKUPS)).filter((f) => BACKUP_NAME.test(f)).sort()
  for (const f of old.slice(0, Math.max(0, old.length - 30))) await fs.unlink(path.join(BACKUPS, f))
  const tmp = CONTENT + '.tmp'
  await fs.writeFile(tmp, JSON.stringify(data, null, 2) + '\n')
  await fs.rename(tmp, CONTENT)
}
const BACKUP_NAME = /^content-[0-9TZ-]+\.json$/

// pictures, logo and fonts the panel shows; read-only and limited to these folders
const STATIC = { '/images/': 'public/images', '/brand/': 'public/brand', '/uploads/': 'public/uploads', '/fonts/': 'node_modules/@fontsource-variable' }

const server = http.createServer(async (req, res) => {
  try {
    // only answer requests made to this machine by this page (blocks DNS rebinding and other sites)
    const host = req.headers.host || ''
    if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(host)) return send(res, 403, { error: 'Local access only' })
    const origin = req.headers.origin
    if (req.method !== 'GET' && origin && origin !== `http://${host}`) return send(res, 403, { error: 'Bad origin' })
    const url = new URL(req.url, `http://${host}`)

    if (url.pathname === '/api/content') {
      if (!authorized(req)) return send(res, 401, { error: 'Wrong or missing admin token' })
      if (req.method === 'GET') return send(res, 200, await fs.readFile(CONTENT, 'utf8'))
      if (req.method === 'PUT') {
        const data = JSON.parse((await readBody(req, 2_500_000)).toString('utf8'))
        const problem = validate(data)
        if (problem) return send(res, 400, { error: problem })
        await store(data)
        return send(res, 200, { ok: true, savedAt: new Date().toISOString() })
      }
      return send(res, 405, { error: 'Method not allowed' })
    }

    if (url.pathname === '/api/upload' && req.method === 'POST') {
      if (!authorized(req)) return send(res, 401, { error: 'Wrong or missing admin token' })
      const ext = IMAGE_EXT[req.headers['content-type']]
      if (!ext) return send(res, 400, { error: 'Only PNG, JPEG or WebP images' })
      const body = await readBody(req, 3_000_000)
      const base = (url.searchParams.get('name') || 'image').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image'
      const file = `${base}-${crypto.randomBytes(3).toString('hex')}${ext}`
      await fs.mkdir(UPLOADS, { recursive: true })
      await fs.writeFile(path.join(UPLOADS, file), body)
      return send(res, 200, { url: `/uploads/${file}` })
    }

    if (url.pathname === '/api/backups' && req.method === 'GET') {
      if (!authorized(req)) return send(res, 401, { error: 'Wrong or missing admin token' })
      const files = existsSync(BACKUPS) ? (await fs.readdir(BACKUPS)).filter((f) => BACKUP_NAME.test(f)).sort().reverse() : []
      return send(res, 200, await Promise.all(files.map(async (f) => { const st = await fs.stat(path.join(BACKUPS, f)); return { file: f, size: st.size } })))
    }
    if (url.pathname === '/api/restore' && req.method === 'POST') {
      if (!authorized(req)) return send(res, 401, { error: 'Wrong or missing admin token' })
      const { file } = JSON.parse((await readBody(req, 1000)).toString('utf8'))
      if (!BACKUP_NAME.test(file || '') || !existsSync(path.join(BACKUPS, file))) return send(res, 404, { error: 'No such backup' })
      const data = JSON.parse(await fs.readFile(path.join(BACKUPS, file), 'utf8')), problem = validate(data)
      if (problem) return send(res, 400, { error: problem })
      await store(data) // the current version is backed up first, so this can be undone too
      return send(res, 200, { ok: true })
    }

    const mount = Object.keys(STATIC).find((m) => url.pathname.startsWith(m))
    if (mount && req.method === 'GET') {
      const base = path.join(ROOT, STATIC[mount]), file = path.normalize(path.join(base, decodeURIComponent(url.pathname.slice(mount.length)))), type = TYPES[path.extname(file)]
      if (!file.startsWith(base + path.sep) || !type || !existsSync(file)) return send(res, 404, { error: 'Not found' })
      return send(res, 200, await fs.readFile(file), type)
    }

    if (req.method === 'GET') {
      const rel = url.pathname === '/' ? 'index.html' : path.basename(url.pathname)
      const file = path.join(UI, rel)
      if (!file.startsWith(UI) || !existsSync(file)) return send(res, 404, 'Not found', 'text/plain')
      return send(res, 200, await fs.readFile(file), TYPES[path.extname(file)] || 'text/plain')
    }
    send(res, 404, { error: 'Not found' })
  } catch (err) {
    send(res, 500, { error: err.message })
  }
})

server.listen(PORT, HOST, () => {
  console.log(`\n  AETHER admin  ->  http://${HOST}:${PORT}`)
  console.log(`  Admin token   ->  ${process.env.ADMIN_TOKEN ? '(from ADMIN_TOKEN)' : 'see .env.local or .admin-token'}`)
  console.log(`  Editing       ->  public/content/content.json\n`)
})
