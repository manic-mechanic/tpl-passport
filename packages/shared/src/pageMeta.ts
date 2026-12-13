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
      description: `All ${sortedBranches.length} Toronto Public Library branches, nearest first, with hours and addresses. Check in at each one to collect its stamp.`,
    }],
    ['/explore/trips/transit', {
      title: withSite('Day trips by transit'),
      description: 'Routes that link Toronto Public Library branches by TTC, including the Your Library Tour. Plan a day of library visits.',
    }],
    ['/explore/trips/walking', {
      title: withSite('Walking day trips'),
      description: 'Walking routes that connect several Toronto Public Library branches in one neighbourhood. Plan a day of library visits on foot.',
    }],
    ['/explore/events', {
      title: withSite('What\'s on'),
      description: 'Events at Toronto Public Library branches today and this week: storytimes, workshops, talks and more.',
    }],
    ['/explore/extra', {
      title: withSite('Extra Credit'),
      description: 'Badges to work toward on your Toronto Public Library passport, and the branches that would earn them.',
    }],
  ])
  for (const trip of routesData) {
    pages.set(`/day-trips/${trip.id}`, { title: withSite(trip.name), description: trip.description })
  }
  for (const tour of tourData.routes) {
    pages.set(`/tour/${tour.id}`, {
      title: withSite(tour.title),
      description: `${tour.title}: a ${tourData.name} route linking ${tour.branches.length} Toronto Public Library branches by transit, with ${tour.walkKm} km of walking.`,
    })
  }
  for (const branch of sortedBranches) {
    const street = branch.Address.split(',')[0]
    pages.set(`/branch/${branch.BranchCode}`, {
      title: withSite(`${branch.BranchName} branch`),
      description: `${branch.BranchName} branch of the Toronto Public Library, ${street}. Hours, events, and a stamp for your passport when you check in.`,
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
