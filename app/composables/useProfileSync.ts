// Read/write profile data (name, homeBranch) via the shared auth server.
// user_profile table is the source of truth — do not use authClient.updateUser() for these fields.

import { getAuthBase } from '~/lib/config'
import { reportError } from '~/lib/reportError'
import { readServerProfile } from '~/lib/serverResponses'
import type { SyncedProfile } from '~/types/passport'

export async function fetchProfile(): Promise<SyncedProfile | null> {
  try {
    const res = await fetch(`${getAuthBase()}/api/profile`, { credentials: 'include' })
    if (!res.ok) {
      reportError(new Error(`fetchProfile failed: HTTP ${res.status}`), {
        area: 'sync',
        operation: 'fetch_profile',
        status: res.status,
        endpoint: '/api/profile',
      })
      return null
    }
    const profile = readServerProfile(await res.json())
    if (!profile) {
      reportError(new Error('fetchProfile: response is not an object'), {
        area: 'sync',
        operation: 'fetch_profile',
        endpoint: '/api/profile',
      })
    }
    return profile
  } catch (error) {
    reportError(error, {
      area: 'sync',
      operation: 'fetch_profile',
      endpoint: '/api/profile',
    })
    return null
  }
}

// unauthorized: the server has no session for this device (signed out, or
// the session expired). Not reported: the caller tells the user instead.
export type PushProfileResult = { ok: true } | { ok: false, reason: 'unauthorized' | 'failed' }

export async function pushProfile({ name, homeBranch }: { name: string; homeBranch: string | null }): Promise<PushProfileResult> {
  try {
    const res = await fetch(`${getAuthBase()}/api/profile`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, ...(homeBranch != null ? { homeBranch } : {}) }),
    })
    if (res.status === 401) return { ok: false, reason: 'unauthorized' }
    if (!res.ok) {
      reportError(new Error(`pushProfile failed: HTTP ${res.status}`), {
        area: 'sync',
        operation: 'push_profile',
        status: res.status,
        endpoint: '/api/profile',
      })
      return { ok: false, reason: 'failed' }
    }
    return { ok: true }
  } catch (error) {
    reportError(error, {
      area: 'sync',
      operation: 'push_profile',
      endpoint: '/api/profile',
    })
    return { ok: false, reason: 'failed' }
  }
}

// For callers that have just confirmed the session (sign-up, the sync after
// sign-in): there a 401 points to a bug, such as the session cookie not being
// sent, so it is reported after all.
export function reportUnexpected401(area: 'sync' | 'auth') {
  reportError(new Error('pushProfile failed: HTTP 401'), {
    area,
    operation: 'push_profile',
    status: 401,
    endpoint: '/api/profile',
  })
}

export function useProfileSync() {
  return { fetchProfile, pushProfile }
}
