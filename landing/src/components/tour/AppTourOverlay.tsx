import { useLayoutEffect } from 'react'
import { showFrame } from '@clippster/app-tour'
import '../../../../packages/app-tour/src/player.css'
import { useAppTour } from '@/hooks/useAppTour'

export function AppTourOverlay({ admin }: { admin: boolean }) {
  const frame = useAppTour(admin)
  useLayoutEffect(() => {
    if (!frame) return
    const sidebar = document.querySelector('.dashboard-sidebar-wrapper')
    sidebar?.classList.add('show-for-tour')
    const dispose = showFrame(frame)
    return () => {
      dispose()
      sidebar?.classList.remove('show-for-tour')
    }
  }, [frame])
  return null
}
