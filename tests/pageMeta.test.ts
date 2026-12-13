import { describe, expect, it } from 'vitest'
import { pageMeta, physicalBranches, publicPaths, SITE_DESCRIPTION } from '@tpl-passport/shared'
import { sitemapXml } from '../server/lib/sitemap'
import { EXPLORE_TABS, TRIP_MODES } from '../app/lib/exploreRoutes'

describe('public pages', () => {
  it('lists each public page once, and no personal ones', () => {
    const paths = publicPaths()
    expect(paths[0]).toBe('/')
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toContain('/explore/branches')
    expect(paths).toContain('/day-trips/junction-high-park')
    expect(paths).toContain('/tour/1')
    expect(paths.filter(p => p.startsWith('/branch/'))).toHaveLength(physicalBranches.length)
    for (const personal of ['/passport', '/history', '/settings', '/login', '/check-in', '/explore', '/branches']) {
      expect(paths).not.toContain(personal)
      expect(pageMeta(personal)).toBeUndefined()
    }
  })

  it('gives each page its own title and description', () => {
    const metas = publicPaths().map(p => pageMeta(p)!)
    expect(new Set(metas.map(m => m.title)).size).toBe(metas.length)
    expect(new Set(metas.map(m => m.description)).size).toBe(metas.length)
    expect(pageMeta('/')).toEqual({ title: 'Library Passport', description: SITE_DESCRIPTION })
    expect(pageMeta('/branch/AB')?.title).toBe('Albion branch · Library Passport')
    expect(pageMeta('/branch/AB/')).toEqual(pageMeta('/branch/AB'))
  })

  it('names each Explore tab as the tab bar does, and covers every tab', () => {
    const tabPaths = EXPLORE_TABS.flatMap(tab =>
      tab.path === '/explore/trips' ? TRIP_MODES.map(mode => ({ path: `${tab.path}/${mode}`, label: tab.label })) : [tab])
    for (const { path, label } of tabPaths) {
      const title = pageMeta(path)?.title ?? ''
      expect(title.toLowerCase(), path).toContain(label.toLowerCase())
    }
  })
})

describe('sitemap', () => {
  it('writes absolute URLs on the site address', () => {
    const xml = sitemapXml(['/', '/branch/AB'])
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/)
    expect(xml).toContain('<loc>https://www.librarypassport.ca/</loc>')
    expect(xml).toContain('<loc>https://www.librarypassport.ca/branch/AB</loc>')
  })

  it('escapes paths for XML', () => {
    expect(sitemapXml(['/day-trips/a&b'])).toContain('<loc>https://www.librarypassport.ca/day-trips/a&amp;b</loc>')
  })
})
