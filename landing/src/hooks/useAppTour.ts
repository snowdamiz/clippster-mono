import { useEffect, useState } from 'react'
import { guides, TOUR_VERSION, tourTarget, type CompletedTours } from '@clippster/app-tour'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'

type WebTour = 'landing_org' | 'team_shortcuts'
const replayEvent = 'clippster:replay-tour'

export function restartTour(id: WebTour) {
  window.dispatchEvent(new CustomEvent(replayEvent, { detail: id }))
}

export function useAppTour(admin: boolean) {
  const { user } = useAuth()
  const [completed, setCompleted] = useState<CompletedTours>()
  const [active, setActive] = useState<WebTour>()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let cancelled = false
    if (!user) return
    api.get<{success: boolean; preferences?: {completed_tours?: CompletedTours}}>('/user/preferences')
      .then(res => {
        if (cancelled || !res.success) return
        const done = res.preferences?.completed_tours || {}
        setCompleted(done)
        if (!done.landing_org) setActive(current => current ?? 'landing_org')
      }).catch(() => {/* Wait for a successful preferences load before auto-starting. */})
    return () => { cancelled = true }
  }, [user?.id])

  useEffect(() => {
    function replay(event: Event) {
      const id = (event as CustomEvent).detail
      if (id !== 'landing_org' && id !== 'team_shortcuts') return
      setIndex(0)
      setActive(id)
    }
    window.addEventListener(replayEvent, replay)
    return () => window.removeEventListener(replayEvent, replay)
  }, [])

  if (!active || !user) return
  const guide = guides[active]
  const steps = guide.steps.filter(step =>
    (admin || !['nav-members', 'nav-social', 'nav-billing', 'nav-settings'].includes(step.target))
    && tourTarget(step))
  const step = steps[index]
  if (!step) return
  function finish() {
    setActive(undefined)
    if (!completed || !active) return
    const next = { ...completed, [active]: new Date().toISOString().slice(0,10) }
    setCompleted(next)
    void api.patch('/user/preferences', { completed_tours: next, tour_version_seen: TOUR_VERSION })
      .catch(() => console.warn('Could not sync tour progress'))
  }
  return {
    name: guide.name, step, current: index + 1, total: steps.length,
    back: () => setIndex(Math.max(index - 1, 0)),
    next: () => index + 1 === steps.length ? finish() : setIndex(index + 1),
    skip: finish,
  }
}
