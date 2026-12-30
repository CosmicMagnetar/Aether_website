// Where the site gets its content (members, projects, events...).
// By default it reads public/content/content.json, which the local admin panel
// (npm run admin) edits. To use a hosted backend later, set VITE_CONTENT_URL in
// .env to any URL that returns the same JSON shape.
const url = import.meta.env.VITE_CONTENT_URL || `${import.meta.env.BASE_URL}content/content.json`

let cache = null
export async function getContent() {
  if (!cache) {
    cache = fetch(url, { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error(`content ${r.status}`); return r.json() })
      .catch((err) => { console.error('[content] could not load', err); return {} })
  }
  return cache
}
