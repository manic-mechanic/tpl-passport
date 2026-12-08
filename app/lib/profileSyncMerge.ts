import type { SyncedProfile } from '~/types/passport'

interface InputProfile {
  name: string
  homeBranch: string
  profilePending?: boolean
}

// The server's profile wins, except over an edit on this device that never
// reached it (profilePending): that edit is kept and pushed.
export function reconcileProfile(
  localProfile: InputProfile,
  serverProfile: SyncedProfile | null,
  fallbackName = '',
) {
  if (localProfile.profilePending) {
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
