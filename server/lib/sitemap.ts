// /sitemap.xml: the public pages (packages/shared/src/pageMeta.ts). Personal
// pages and redirect-only paths aren't public, so they're left out.
import { publicPaths, SITE_ORIGIN } from '@tpl-passport/shared'

const escapeXml = (text: string) => text
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

export function sitemapXml(paths: string[] = publicPaths()): string {
  const urls = paths.map(path => `  <url><loc>${escapeXml(SITE_ORIGIN + path)}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
