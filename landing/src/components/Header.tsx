import { SUPPORT_URL } from '@/lib/support'
import { DownloadLink } from './marketing/DownloadLink'
import {marketingNavigation} from './marketing/navigation'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Building2, ChevronDown, LogOut, Menu, Monitor, User, X } from 'lucide-react'
import { useDownloads } from '../hooks/usePlatform'
import { trackDownloadClick, trackLandingEvent } from '@/services/landingAnalytics'
import { getPagesByType } from '@/seo/content'
import { useAuth } from '@/hooks/useAuth'
import { useAuthDialog } from '@/context/AuthDialogContext'
import { getOrgDashboardPath } from '@/lib/accountRouting'

const navLinks = marketingNavigation.map(link => ({...link,isPage:true}))

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const { primaryDownload } = useDownloads()
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, user, logout, authChecked } = useAuth()
  const { openAuthDialog } = useAuthDialog()

  const orgPath = getOrgDashboardPath(user)

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!accountMenuRef.current?.contains(e.target as Node)) {
        setAccountMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const handleNavClick = (href: string, isPage?: boolean) => {
    if (isPage) return
    if (location.pathname !== '/') {
      navigate('/' + href)
      return
    }
    const element = document.querySelector(href)
    if (element) element.scrollIntoView({ behavior: 'smooth' })
  }

  const trackNavClick = (href: string, label: string, source: string) => {
    trackLandingEvent(href === '/pricing' ? 'landing_pricing_click' : 'landing_nav_click', {
      source,
      button_label: label,
      path: href,
    })
  }

  const authButtons = (
    <>
      {authChecked && isAuthenticated && user ? (
        <div className="relative" ref={accountMenuRef}>
          <button
            type="button"
            onClick={() => setAccountMenuOpen((v) => !v)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#1f1f23] bg-[#141416] text-sm text-zinc-200 hover:border-cyan-500/40"
          >
            <User className="w-4 h-4 text-cyan-400" />
            <span className="max-w-[120px] truncate">{user.name || user.email}</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
          </button>
          {accountMenuOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-lg border border-[#1f1f23] bg-[#141416] shadow-xl py-1 z-50">
              <Link
                to="/account"
                className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5"
                onClick={() => setAccountMenuOpen(false)}
              >
                <User className="w-4 h-4" />
                Account
              </Link>
              {orgPath && (
                <Link
                  to={orgPath}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5"
                  onClick={() => setAccountMenuOpen(false)}
                >
                  <Building2 className="w-4 h-4" />
                  Organization
                </Link>
              )}
              {primaryDownload && (
                <a
                  href={primaryDownload.downloadUrl}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5"
                  onClick={() => {
                    setAccountMenuOpen(false)
                    trackDownloadClick(primaryDownload, 'header_account_menu', 'Download app')
                  }}
                >
                  <Monitor className="w-4 h-4" />
                  Download app
                </a>
              )}
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-white/5"
                onClick={() => {
                  setAccountMenuOpen(false)
                  logout()
                  navigate('/')
                }}
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            trackLandingEvent('landing_signin_click', { source: 'header' })
            openAuthDialog()
          }}
          className="px-3 py-2 text-sm rounded-lg border border-[#1f1f23] text-zinc-200 hover:border-cyan-500/40 hover:text-white transition-colors"
        >
          Sign in
        </button>
      )}
    </>
  )

  return (
    <header
      className={`marketing-header fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        isScrolled ? 'bg-[#0a0a0b]/80 backdrop-blur-lg border-b border-[#1f1f23]' : 'border-b border-transparent'
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src="/logo-icon.svg" alt="Clippster" className="w-6 h-6" />
            <img src="/logo.svg" alt="Clippster" className="h-5 mt-1" />
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            <a className="px-3 py-2 text-zinc-400 text-sm" href={SUPPORT_URL}>Support</a>
            {navLinks.map((link) =>
              link.isPage ? (
                <Link
                  key={link.href}
                  to={link.href}
                  className="px-3 py-2 text-zinc-400 hover:text-white transition-colors text-sm"
                  onClick={() => trackNavClick(link.href, link.label, 'header_desktop_nav')}
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault()
                    trackNavClick(link.href, link.label, 'header_desktop_nav')
                    handleNavClick(link.href)
                  }}
                  className="px-3 py-2 text-zinc-400 hover:text-white transition-colors text-sm"
                >
                  {link.label}
                </a>
              ),
            )}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {authButtons}
            <DownloadLink compact source="header_desktop_primary" className="cta primary" />
            <button
              type="button"
              className="lg:hidden p-2 text-zinc-400"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label="Menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          <button
            type="button"
            className="md:hidden p-2 text-zinc-400"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            aria-label="Menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="border-t border-[#1f1f23] bg-[#0a0a0b] lg:hidden">
          <nav className="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-1">
            <a className="px-4 py-3 text-zinc-400 text-sm" href={SUPPORT_URL}>Support</a>
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className="px-4 py-3 text-zinc-300 hover:text-white hover:bg-[rgba(255,255,255,0.05)] rounded-lg transition-colors"
                onClick={() => {
                  trackNavClick(link.href, link.label, 'header_mobile_nav')
                  setIsMobileMenuOpen(false)
                }}
              >
                {link.label}
              </Link>
            ))}
            <div className="px-4 py-3 flex flex-col gap-2 border-t border-[#1f1f23] mt-2 pt-4">
              {authChecked && isAuthenticated && user ? (
                <>
                  <Link
                    to="/account"
                    className="px-4 py-2 rounded-lg bg-[#141416] text-zinc-200 text-sm"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Account
                  </Link>
                  <button
                    type="button"
                    className="px-4 py-2 text-left text-sm text-red-400"
                    onClick={() => {
                      setIsMobileMenuOpen(false)
                      logout()
                      navigate('/')
                    }}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="px-4 py-2 rounded-lg border border-[#1f1f23] text-sm text-zinc-200"
                  onClick={() => {
                    setIsMobileMenuOpen(false)
                    openAuthDialog()
                  }}
                >
                  Sign in
                </button>
              )}
            </div>
            {getPagesByType('platform')
              .slice(0, 3)
              .map((page) => (
                <Link
                  key={page.path}
                  to={page.path}
                  className="px-4 py-3 text-zinc-400 text-sm"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {page.title.split('|')[0].trim()}
                </Link>
              ))}
          </nav>
        </div>
      )}
    </header>
  )
}
