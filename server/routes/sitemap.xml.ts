import { sitemapXml } from '../lib/sitemap'

// Prerendered to a static file on Vercel (routeRules in nuxt.config.ts).
export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return sitemapXml()
})
