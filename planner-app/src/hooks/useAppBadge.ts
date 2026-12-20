import { useEffect } from 'react'

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

export function useAppBadge(count: number) {
  useEffect(() => {
    const nav = navigator as BadgeNavigator
    if (typeof nav.setAppBadge !== 'function') return
    if (count > 0) void nav.setAppBadge(count).catch(() => {})
    else if (typeof nav.clearAppBadge === 'function') void nav.clearAppBadge().catch(() => {})

    return () => {
      if (typeof nav.clearAppBadge === 'function') void nav.clearAppBadge().catch(() => {})
    }
  }, [count])
}
