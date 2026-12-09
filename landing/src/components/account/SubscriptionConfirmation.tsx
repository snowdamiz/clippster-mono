import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { subscriptionCoversAccess } from '@/lib/accountRouting'
import { clearOffer } from '@/lib/subscriptionOffer'

export function SubscriptionConfirmation() {
  const { user, refreshUserData } = useAuth()
  const navigate = useNavigate()
  const active = subscriptionCoversAccess(user?.subscription)
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (active) {
      clearOffer()
      return
    }
    let disposed = false
    let attempts = 0
    let timer: ReturnType<typeof setTimeout>
    async function confirm() {
      await refreshUserData()
      if (disposed) return
      if (++attempts >= 30) {
        setTimedOut(true)
        return
      }
      timer = setTimeout(confirm, 2000)
    }
    void confirm()
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [active, refreshUserData])

  return (
    <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-6 text-white" role="status">
      <h1 className="text-2xl font-semibold">
        {active
          ? 'Your subscription is active'
          : timedOut
            ? 'Your payment is still being confirmed'
            : 'Confirming your subscription…'}
      </h1>
      <p className="mt-3 text-zinc-400">
        {active
          ? `Your account ${user?.email ?? ''} is ready on web and desktop. Sign in with this same account on either.`
          : 'We are checking your account for Stripe confirmation. You do not need to pay again.'}
      </p>
      {active ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={() => navigate('/account')}
            className="rounded-lg bg-cyan-400 px-4 py-3 font-semibold text-black"
          >
            Open workspace
          </button>
          <a href="/download" className="rounded-lg bg-zinc-800 px-4 py-3 text-white">
            Get the desktop app
          </a>
        </div>
      ) : timedOut ? (
        <button onClick={() => window.location.reload()} className="mt-6 rounded-lg bg-cyan-400 px-4 py-3 text-black">
          Check account access again
        </button>
      ) : (
        <Loader2 className="mt-6 h-6 w-6 animate-spin text-cyan-400" />
      )}
      <p className="mt-4 text-sm text-zinc-500">Need help? support@clippster.app</p>
    </div>
  )
}
