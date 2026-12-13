<template>
  <div class="app-shell">
    <NuxtRouteAnnouncer />
    <div class="status-bar-fill" aria-hidden="true" />
    <NuxtPage />
    <BottomNav />
    <TourWelcomeSheet />

    <!-- Passport cover loading screen -->
    <Transition name="cover">
      <div v-if="showCover" class="passport-cover" aria-hidden="true">
        <div class="cover-inner">
          <img src="/tpl-meta-card.png" class="cover-logo" alt="" />
          <p class="cover-title">passport<span class="cover-colon">:</span></p>
          <p class="cover-sub">Toronto Public Library</p>
        </div>
        <!-- Decorative horizontal rule bands like a real passport cover -->
        <div class="cover-band cover-band-top" />
        <div class="cover-band cover-band-bottom" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { pageMeta, SITE_DESCRIPTION, SITE_NAME, SITE_ORIGIN } from '@tpl-passport/shared'
import { usePassportStore } from '~/stores/passport'
import { BADGES, useBadgeCtx } from '~/composables/useBadges'
import { authClient } from '~/lib/auth-client'
import { reportError } from '~/lib/reportError'
import { isAuthReachableFrom } from '~/lib/authReachability'
import { syncAccount } from '~/composables/useAccountSync'
import { routeProgress, tourRoutes } from '~/lib/libraryTour'
import { rememberAuthState, restoreAuthState, useAccount, useAuthKnown, useAuthSettled, useSignedIn } from '~/composables/useAuthState'

const { $posthog } = useNuxtApp()
const passport = usePassportStore()

// ── Canonical URL, title and description ─────────────────────────────
// Every path serves the same SPA shell, and /explore and /branches only
// redirect in the browser, so Google sees several URLs showing one page.
// Name the page's own path (after any redirect) on the site's address,
// without its query or a trailing slash. Not in error.vue: error pages
// should name no canonical.
// Public pages get their title and description from pageMeta, the same
// values the build writes into their static HTML (build/vercelStaticShell),
// so the page says the same thing before and after the app runs. Others
// keep the site's.
const route = useRoute()
const canonicalPath = computed(() => route.path === '/' ? '/' : route.path.replace(/\/+$/, ''))
const meta = computed(() => pageMeta(canonicalPath.value) ?? { title: SITE_NAME, description: SITE_DESCRIPTION })
useHead({
  title: () => meta.value.title,
  link: computed(() => [{ rel: 'canonical', href: `${SITE_ORIGIN}${canonicalPath.value}` }]),
  meta: computed(() => [
    { name: 'description', content: meta.value.description },
    { property: 'og:title', content: meta.value.title },
    { property: 'og:description', content: meta.value.description },
    { property: 'og:url', content: `${SITE_ORIGIN}${canonicalPath.value}` },
  ]),
})

// ── Achievement tracking ─────────────────────────────────────────────
// Report badges earned during this visit. The baseline is taken after the
// initial account sync (below), so badges earned on another device and
// synced in on load aren't reported again.
const badgeCtx = useBadgeCtx()
let earnedOnMount: Set<string> | null = null

watch(badgeCtx, (ctx) => {
  if (!earnedOnMount) return
  for (const badge of BADGES) {
    if (badge.earned(ctx) && !earnedOnMount.has(badge.id)) {
      $posthog?.capture('achievement_unlocked', {
        achievement_id: badge.id,
        achievement_title: badge.title,
      })
      earnedOnMount.add(badge.id)
    }
  }
}, { deep: true })

// ── Library Tour route completion tracking ──────────────────────────
// Report routes completed during this visit. The baseline is taken after the
// initial account sync (below), so routes finished on another device and
// synced in on load aren't reported again.
let routesDoneOnMount: Set<number> | null = null
const routesDone = computed(() => tourRoutes
  .filter(r => routeProgress(r, passport.visitedBranchCodes).complete)
  .map(r => r.id))

watch(routesDone, (ids) => {
  if (!routesDoneOnMount) return
  for (const id of ids) {
    if (routesDoneOnMount.has(id)) continue
    $posthog?.capture('tour_route_completed', { route_id: id })
    routesDoneOnMount.add(id)
  }
})

// ── Home branch change tracking ──────────────────────────────────────
const homeBranchReady = ref(false)

watch(() => passport.profile.homeBranch, () => {
  if (!homeBranchReady.value) return
  $posthog?.capture('home_branch_changed')
})

// Show passport cover until app is mounted and ready
const showCover = ref(false)

// Track session so the homeBranch watcher knows whether to push updates.
const isSignedIn = useSignedIn()
const authKnown = useAuthKnown()
const authSettled = useAuthSettled()
const account = useAccount()

// Start from the last visit's answer so signed-in screens draw at once,
// then keep it up to date for the next visit.
restoreAuthState()
watch([isSignedIn, account], rememberAuthState, { deep: true })

onMounted(async () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
  setTimeout(() => { showCover.value = false }, 900)

  // Sync auth → passport on every app load.
  // Covers: returning signed-in users, Google OAuth redirects (full page reload).
  // If the auth server can't be reached, keep the last visit's answer (signed
  // out on a first visit) rather than replacing it with a guess.
  let data: typeof authClient.$Infer.Session | null = null
  let checked = false
  try {
    const result = await authClient.getSession()
    if (result.error) throw new Error(`getSession failed: ${result.error.message ?? result.error.status}`)
    data = result.data
    checked = true
  } catch (error) {
    if (isAuthReachableFrom(window.location.hostname)) {
      reportError(error, { area: 'auth', operation: 'get_session' })
    }
  }
  if (checked) {
    isSignedIn.value = !!data
    account.value = data
      ? {
          email: data.user.email,
          // Same account as last time: keep what Settings learned about it.
          isGoogle: account.value?.email === data.user.email ? account.value.isGoogle : null,
        }
      : null
  }
  authKnown.value = true
  authSettled.value = true
  const googlePendingTs = sessionStorage.getItem('google_signin_pending')
  if (googlePendingTs) sessionStorage.removeItem('google_signin_pending')
  if (data) {
    Sentry.setUser({ id: data.user.id })
    if (googlePendingTs && (Date.now() - parseInt(googlePendingTs)) < 5 * 60 * 1000) {
      $posthog?.capture('sign_in_completed', { method: 'google' })
    }
    // Server wins on timestamp conflict; local-only records are pushed up.
    await syncAccount()
  }

  // Let auth-synced homeBranch watcher flush before enabling analytics
  await nextTick()
  homeBranchReady.value = true
  routesDoneOnMount = new Set(routesDone.value)
  earnedOnMount = new Set(BADGES.filter(b => b.earned(badgeCtx.value)).map(b => b.id))
})

// homeBranch is pushed by whoever changes it while signed in (Settings and
// syncAccount); the passport card only lets signed-out users edit it.
</script>

<style>
.passport-cover {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  margin: 0 auto;
  width: 100%;
  max-width: 480px;
  z-index: 999;
  background: var(--tpl-navy);
  background-image:
    repeating-linear-gradient(
      45deg,
      transparent,
      transparent 18px,
      rgba(255,255,255,0.018) 18px,
      rgba(255,255,255,0.018) 19px
    );
  display: flex;
  align-items: center;
  justify-content: center;
}

.cover-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  position: relative;
  z-index: 1;
}

.cover-logo {
  width: 88px;
  height: 88px;
  object-fit: contain;
  border-radius: 50%;
  filter: drop-shadow(0 0 16px rgba(0, 95, 192, 0.5));
}

.cover-title {
  font-family: var(--font-display);
  font-size: 2rem;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
  font-optical-sizing: auto;
  line-height: 1;
}

.cover-colon { color: var(--tpl-blue); }

.cover-sub {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.4);
}

/* Decorative passport bands — gold like a real passport cover */
.cover-band {
  position: absolute;
  left: 0;
  right: 0;
  height: 5px;
  background: linear-gradient(90deg,
    transparent 0%,
    rgba(184, 152, 90, 0.5) 20%,
    rgba(220, 190, 120, 0.7) 50%,
    rgba(184, 152, 90, 0.5) 80%,
    transparent 100%
  );
  &.cover-band-top    { top: 0; }
  &.cover-band-bottom { bottom: 0; }
}

/* Cover fade-out transition */
.cover-leave-active {
  transition: opacity 0.4s ease;
}
.cover-leave-to {
  opacity: 0;
}
</style>
