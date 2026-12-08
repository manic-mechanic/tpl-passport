import type { SyncedProfile } from '~/types/passport'

interface InputProfile {
  name: string
  homeBranch: string
  profilePendingFor?: string
}

// The server's profile wins, except over an edit on this device that never
// reached this account (profilePendingFor): that edit is kept and pushed.
// An edit made under another account never is.
export function reconcileProfile(
  localProfile: InputProfile,
  serverProfile: SyncedProfile | null,
  fallbackName = '',
  accountEmail?: string,
) {
  if (accountEmail && localProfile.profilePendingFor === accountEmail) {
    return {
      nextName: localProfile.name,
      nextHomeBranch: localProfile.homeBranch || '',
      shouldPush: true,
    }
  }

  const nextName = serverProfile?.name || fallbackName || localProfile.name
  const nextHomeBranch = serverProfile?.homeBranch || localProfile.homeBranch || ''

  return {
    nextName,
    nextHomeBranch,
    shouldPush: !serverProfile?.homeBranch && !!localProfile.homeBranch,
  }
}
