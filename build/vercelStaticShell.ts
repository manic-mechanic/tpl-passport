// Points the app's page routes at static copies of index.html in Vercel's build
// output, in place of the Nitro server function.
//
// The app is a SPA (ssr: false), so every page is the same HTML shell. The
// Vercel preset still routes each page to a function (and writes one
// explore.func, settings.func, ... per page, linked to __fallback.func),
// which meant a cold start on the first visit after any idle period. This
// runs after the preset has written its output (Nitro's `compiled` hook):
//
// - routes whose destination is a page function now go to /_shell.html, a
//   copy of the prerendered index.html
// - the final catch-all goes to /_shell.html too, except under the build
//   assets dir: a missing chunk there (e.g. an old one after a deploy) is
//   a plain, uncached 404. Without this it got the HTML shell with a 200
//   and the dir's year-long immutable cache header, from the function as
//   well as from the static shell, so the browser cached HTML as JS.
// - the per-page functions are removed, since Vercel matches them before
//   any route
//
// Pages are identified from Nuxt's own page list (nitro.options.ssrRoutes),
// so server routes (/api and anything else in server/) keep their functions.
//
// Each public page (packages/shared/src/pageMeta.ts) also gets its own copy
// of the shell, with its title, description and canonical URL written in,
// so crawlers and link previews see them without running the app. /branch/AB
// is served from static/branch/AB.html, and so on, and index.html becomes
// Home's. The shared shell names no canonical URL: pages served from it
// aren't public, and it shouldn't claim they're Home.

import { access, mkdir, readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

type Route = { src?: string, dest?: string, handle?: string, status?: number, headers?: Record<string, string>, caseSensitive?: boolean }

const FALLBACK = '/__fallback'
// The prerendered page; it becomes Home's copy when there are public pages.
const PRERENDERED = '/index.html'
// The shared shell every other page is served from: the prerendered page
// as built, with the site's title and description and no canonical URL.
const SHELL = '/_shell.html'

export interface PageMeta { title: string, description: string }

const escapeHtml = (text: string) => text
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// The shell with a page's title, description and canonical URL in place of
// the site's. Throws if the shell no longer has a tag this replaces, so a
// change to the head in nuxt.config.ts can't silently drop them.
export function withPageMeta(shell: string, url: string, meta: PageMeta): string {
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const replacements: [RegExp, string][] = [
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
    [/<meta name="description" content="[^"]*">/, `<meta name="description" content="${description}">`],
    [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`],
    [/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${description}"><meta property="og:url" content="${escapeHtml(url)}"><link rel="canonical" href="${escapeHtml(url)}">`],
  ]
  let html = shell
  for (const [pattern, replacement] of replacements) {
    if (!pattern.test(html)) throw new Error(`The HTML shell has no ${pattern.source} to fill in for ${url}. Check app.head in nuxt.config.ts.`)
    html = html.replace(pattern, () => replacement)
  }
  return html
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The function path the Vercel preset uses for a route pattern
// (nitropack's normalizeRouteDest): /branch/:id -> /branch/[id].
export function functionPathFor(route: string): string {
  return '/' + route.split('/').slice(1).map((segment) => {
    if (segment.startsWith('**')) return `[...${segment.replace(/[*:]/g, '')}]`
    if (segment === '*') return '[-]'
    if (segment.startsWith(':')) return `[${segment.slice(1)}]`
    if (segment.includes(':')) return `[${segment.replace(/:/g, '_')}]`
    return segment
  }).join('/')
}

export async function routePagesToStaticShell(opts: {
  outputDir: string
  pageRoutes: string[]
  buildAssetsDir: string
  // Public pages by path, and the site's address for their canonical URLs.
  publicPages?: Record<string, PageMeta>
  siteOrigin?: string
}): Promise<{ pageRoutes: number, removedFunctions: number, publicPages: number }> {
  const { outputDir, buildAssetsDir, publicPages = {}, siteOrigin = '' } = opts
  const staticDir = join(outputDir, 'static')
  const functionsDir = join(outputDir, 'functions')

  const shell = await readFile(join(staticDir, PRERENDERED), 'utf8').catch(() => {
    throw new Error(`Vercel output has no static/index.html. Is "/" prerendered (routeRules in nuxt.config.ts)?`)
  })
  await writeFile(join(staticDir, SHELL), shell)

  const pageFunctions = new Set(opts.pageRoutes.map(functionPathFor).filter(path => path !== '/'))
  pageFunctions.add('/index')

  const configPath = join(outputDir, 'config.json')
  const config = JSON.parse(await readFile(configPath, 'utf8')) as { routes: Route[] }

  let pageRoutes = 0
  for (const route of config.routes) {
    if (route.dest && pageFunctions.has(route.dest)) {
      route.dest = SHELL
      pageRoutes++
    }
  }

  const catchAll = config.routes.findIndex(r => r.src === '/(.*)' && r.dest === FALLBACK)
  if (catchAll === -1) {
    throw new Error(`Vercel config.json has no "/(.*)" -> ${FALLBACK} catch-all to rewrite. Check the Nitro Vercel preset output.`)
  }
  const assetsPrefix = '/' + buildAssetsDir.replace(/^\/|\/$/g, '')
  config.routes.splice(catchAll, 1,
    { src: `${assetsPrefix}/(.*)`, status: 404, headers: { 'cache-control': 'no-store' } },
    { src: '/(.*)', dest: SHELL },
  )

  // Public pages' own copies of the shell, routed ahead of the page routes
  // that would send them to the shared one. Case-sensitive, as the app's
  // routes are: Vercel matches src case-insensitively by default, which
  // would give /branch/ab Albion's title while the app shows not-found.
  const pageCopies: Route[] = []
  for (const [path, meta] of Object.entries(publicPages)) {
    const html = withPageMeta(shell, siteOrigin + path, meta)
    if (path === '/') {
      await writeFile(join(staticDir, PRERENDERED), html)
      continue
    }
    const file = `${path}.html`
    await mkdir(dirname(join(staticDir, file)), { recursive: true })
    await writeFile(join(staticDir, file), html)
    pageCopies.push({ src: `^${escapeRegExp(path)}/?$`, dest: file, caseSensitive: true })
  }
  const firstPage = config.routes.findIndex(r => r.dest === SHELL)
  config.routes.splice(firstPage, 0, ...pageCopies)

  await writeFile(configPath, JSON.stringify(config, null, 2))

  let removedFunctions = 0
  for (const path of pageFunctions) {
    const funcPath = join(functionsDir, `${path}.func`)
    const exists = await access(funcPath).then(() => true, () => false)
    if (!exists) continue
    await rm(funcPath, { recursive: true })
    removedFunctions++
    // Remove parents the page function leaves empty (functions/branch/ etc.)
    let dir = dirname(funcPath)
    while (dir !== functionsDir && (await readdir(dir)).length === 0) {
      await rmdir(dir)
      dir = dirname(dir)
    }
  }

  return { pageRoutes, removedFunctions, publicPages: Object.keys(publicPages).length }
}
