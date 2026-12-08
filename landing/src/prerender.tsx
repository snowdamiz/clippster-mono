import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { AuthDialogProvider } from './context/AuthDialogContext'
import { ForOrganizationsPage } from './pages/ForOrganizationsPage'
import { PrivacyPage } from './pages/PrivacyPage'
import { TermsPage } from './pages/TermsPage'
import { PricingPage } from './pages/PricingPage'
import { SeoMarketingPage } from './seo/SeoMarketingPage'
import { PAGE_BODIES } from './seo/pageBodies'

export function renderMarketingPages() {
  const pages = Object.entries(PAGE_BODIES).map(([path, sections]) =>
    [path, <SeoMarketingPage path={path} sections={sections} />] as const)
  return Object.fromEntries([...pages, ['/', <App />], ['/pricing', <PricingPage />],
    ['/for-organizations', <ForOrganizationsPage />], ['/privacy', <PrivacyPage />], ['/terms', <TermsPage />]]
    .map(([path, page]) => [String(path), renderToString(
      <StaticRouter location={String(path)}><AuthProvider><AuthDialogProvider>{page}</AuthDialogProvider></AuthProvider></StaticRouter>
    )]))
}
