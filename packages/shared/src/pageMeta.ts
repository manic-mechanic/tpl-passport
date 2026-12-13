// Titles and descriptions for the public pages: the ones anyone can open
// without a passport, which search engines index. The build writes each
// one into its own static copy of the HTML shell (build/vercelStaticShell),
// app.vue sets the same values once the app runs, and /sitemap.xml lists
// these paths.

import routesData from '../data/routes.json'
import tourData from '../data/library-tour.json'
import { sortedBranches } from './region'

export const SITE_ORIGIN = 'https://www.librarypassport.ca'
export const SITE_NAME = 'Library Passport'
export const SITE_DESCRIPTION = 'Track your trips to the Toronto Public Library. Collect stamps, earn badges, find events, and save memories from your visits.'

export interface PageMeta {
  title: string
  description: string
}

const withSite = (title: string) => `${title} · ${SITE_NAME}`

function buildPages(): Map<string, PageMeta> {
  const pages = new Map<string, PageMeta>([
    ['/', { title: SITE_NAME, description: SITE_DESCRIPTION }],
    ['/explore/branches', {
      title: withSite('Branches'),
      description: 'Hours, events and directions for every Toronto Public Library location.',
    }],
    ['/explore/trips/transit', {
      title: withSite('Day trips by transit'),
      description: 'Curated transit routes to tour the Toronto Public Library by TTC.',
    }],
    ['/explore/trips/walking', {
      title: withSite('Walking day trips'),
      description: 'Curated walking routes to tour the Toronto Public Library on foot.',
    }],
    ['/explore/events', {
      title: withSite('What\'s on'),
      description: 'Explore this week\'s events at Toronto Public Library.',
    }],
    ['/explore/extra', {
      title: withSite('Extra Credit'),
      description: 'Visit libraries, collect stamps, and complete challenges to earn extra credit.',
    }],
  ])
  for (const trip of routesData) {
    pages.set(`/day-trips/${trip.id}`, { title: withSite(trip.name), description: trip.description })
  }
  for (const tour of tourData.routes) {
    pages.set(`/tour/${tour.id}`, {
      title: withSite(tour.title),
      description: `Tour route ${tour.id}: ${tour.branches.length} Toronto Public Library branches by TTC, ${tour.title}.`,
    })
  }
  for (const branch of sortedBranches) {
    const street = branch.Address.split(',')[0]
    pages.set(`/branch/${branch.BranchCode}`, {
      title: withSite(`${branch.BranchName} branch`),
      description: `${branch.BranchName} branch, ${street}. Hours, events and directions.`,
    })
  }
  return pages
}

let pages: Map<string, PageMeta> | undefined
const allPages = () => (pages ??= buildPages())

// The public paths, home first.
export function publicPaths(): string[] {
  return [...allPages().keys()]
}

// The page's title and description, or undefined for a page that isn't
// public (passport, history, settings, ...).
export function pageMeta(path: string): PageMeta | undefined {
  return allPages().get(path === '/' ? '/' : path.replace(/\/+$/, ''))
}
