import { describe, expect, it } from 'vitest'
import { physicalBranches } from '@tpl-passport/shared'
import { sitemapPaths, sitemapXml } from '../server/lib/sitemap'

describe('sitemap', () => {
  it('lists the public pages once each, and no personal ones', () => {
    const paths = sitemapPaths()
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toContain('/')
    expect(paths).toContain('/explore/branches')
    expect(paths).toContain('/day-trips/junction-high-park')
    expect(paths.filter(p => p.startsWith('/branch/'))).toHaveLength(physicalBranches.length)
    for (const personal of ['/passport', '/history', '/settings', '/login', '/check-in', '/explore', '/branches']) {
      expect(paths).not.toContain(personal)
    }
  })

  it('writes absolute URLs on the site address', () => {
    const xml = sitemapXml(['/', '/branch/AB'])
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/)
    expect(xml).toContain('<loc>https://www.librarypassport.ca/</loc>')
    expect(xml).toContain('<loc>https://www.librarypassport.ca/branch/AB</loc>')
  })
})
