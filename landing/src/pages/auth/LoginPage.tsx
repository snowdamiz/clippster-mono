import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { rememberOffer, savedOffer } from '@/lib/subscriptionOffer'
import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { Mail, Lock, Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { getPostAuthPath } from '@/lib/accountRouting'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const {
    loginWithEmail,
    authenticateWithGoogle,
    isAuthenticated,
    user,
    loading,
    error,
    clearError,
    pendingVerificationEmail,
  } = useAuth()

  const [params] = useSearchParams()
  useEffect(() => { rememberOffer(params.get('promo')) }, [params])
  const hasOffer = !!(params.get('promo') || savedOffer())
  const navigate = useNavigate()
  const location = useLocation()

  const getRedirectPath = (u: Parameters<typeof getPostAuthPath>[0]) => {
    const from = (location.state as { from?: string | { pathname?: string; search?: string } } | null)?.from
    const fromPath = typeof from === 'string' ? from : from?.pathname
    if (typeof from === 'object' && from.pathname === '/account/billing' && new URLSearchParams(from.search).has('promo')) {
      return from.pathname + from.search
    }
    if (
      fromPath?.startsWith('/org/apply') ||
      fromPath?.startsWith('/account') ||
      fromPath?.startsWith('/dashboard/org')
    ) {
      return fromPath
    }
    return getPostAuthPath(u)
  }

  // Only auto-redirect if user navigated here while already authenticated
  // (e.g. typing /login in URL bar). Do NOT redirect based on stale
  // localStorage state — the handleEmailLogin handler will redirect after
  // a fresh login completes.
  const [wasAuthOnMount] = useState(() => isAuthenticated)
  useEffect(() => {
    if (wasAuthOnMount && isAuthenticated && user) {
      navigate(getRedirectPath(user), { replace: true })
    }
  }, [isAuthenticated, user]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (pendingVerificationEmail) {
      navigate('/verify-email', { replace: true, state: location.state })
    }
  }, [pendingVerificationEmail, navigate])

  useEffect(() => {
    return () => clearError()
  }, [clearError])

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const result = await loginWithEmail(email, password)
    if (result.success && result.user) {
      navigate(getRedirectPath(result.user), { replace: true })
    }
  }

  const handleGoogleLogin = async () => {
    const result = await authenticateWithGoogle()
    if (result.success && result.user) {
      navigate(getRedirectPath(result.user), { replace: true })
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-3 mb-8">
          <img src="/logo-icon.svg" alt="Clippster" className="w-8 h-8" />
          <img src="/logo.svg" alt="Clippster" className="h-5" />
        </Link>

        {/* Card */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-8">
          <h1 className="text-2xl font-bold text-white text-center mb-2">
            Welcome back
          </h1>
          <p className="text-zinc-500 text-center text-sm mb-8">
            Sign in to your account
          </p>

          {hasOffer && <p className="mb-6 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-sm text-cyan-200">Your offer is saved. Sign in with the email that received it.</p>}
          {/* Error Display */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg p-3 mb-6 flex items-start gap-2 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Email/Password Form */}
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-zinc-400 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  required
                  className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg pl-10 pr-4 py-3 text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-zinc-400">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg pl-10 pr-11 py-3 text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 text-white font-semibold rounded-lg px-4 py-3 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-800" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-3 bg-zinc-900/50 text-zinc-500">or continue with</span>
            </div>
          </div>

          <GoogleSignInButton loading={loading} onClick={handleGoogleLogin} />

          {/* Sign up link */}
          <p className="text-center text-sm text-zinc-500 mt-6">
            Don't have an account?{' '}
            <Link to="/signup" className="text-cyan-400 hover:text-cyan-300 transition-colors font-medium">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
