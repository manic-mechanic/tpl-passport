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
      description: `All ${sortedBranches.length} Toronto Public Library branches with hours, events, directions and phone numbers. Search by name or find the nearest, and check in to collect each stamp.`,
    }],
    ['/explore/trips/transit', {
      title: withSite('Day trips by transit'),
      description: `Day trips by TTC: all ${tourData.routes.length} Your Library Tour routes between Toronto Public Library branches, with every ride and where to board it.`,
    }],
    ['/explore/trips/walking', {
      title: withSite('Walking day trips'),
      description: 'Walking day trips through Toronto neighbourhoods, each linking four or five Toronto Public Library branches, with time estimates and directions.',
    }],
    ['/explore/events', {
      title: withSite('What\'s on'),
      description: 'What\'s on at Toronto Public Library branches this week. Filter by branch, time of day and age, or see what\'s nearest you.',
    }],
    ['/explore/extra', {
      title: withSite('Extra Credit'),
      description: 'The Library Passport badges you\'re closest to earning, and the branches that would earn them.',
    }],
  ])
  for (const trip of routesData) {
    pages.set(`/day-trips/${trip.id}`, { title: withSite(trip.name), description: trip.description })
  }
  for (const tour of tourData.routes) {
    pages.set(`/tour/${tour.id}`, {
      title: withSite(tour.title),
      description: `${tour.title}: ${tour.branches.length} Toronto Public Library branches by TTC, with every ride and where to board it. Part of the Your Library Tour.`,
    })
  }
  for (const branch of sortedBranches) {
    const street = branch.Address.split(',')[0]
    pages.set(`/branch/${branch.BranchCode}`, {
      title: withSite(`${branch.BranchName} branch`),
      description: `${branch.BranchName} branch, ${street}: today's hours, upcoming events, directions and phone number. Check in to collect its stamp on your Library Passport.`,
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
