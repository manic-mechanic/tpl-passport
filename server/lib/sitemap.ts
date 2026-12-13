// The public pages Google should index, for /sitemap.xml. Personal pages
// (passport, history, settings, check-in, visits, sign-in) show only the
// visitor's own data, so they're left out, as are redirect-only paths
// (/explore, /explore/trips, /branches).
import { physicalBranches } from '@tpl-passport/shared'
import routesData from '#data/routes.json'
import tourData from '#data/library-tour.json'

export const SITE_ORIGIN = 'https://www.librarypassport.ca'

export function sitemapPaths(): string[] {
  return [
    '/',
    '/explore/branches',
    '/explore/trips/transit',
    '/explore/trips/walking',
    '/explore/events',
    '/explore/extra',
    ...routesData.map(r => `/day-trips/${r.id}`),
    ...tourData.routes.map(r => `/tour/${r.id}`),
    ...physicalBranches.map(b => `/branch/${b.BranchCode}`),
  ]
}

export function sitemapXml(paths: string[] = sitemapPaths()): string {
  const urls = paths.map(path => `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
