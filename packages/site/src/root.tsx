import { useEffect, useRef, useState } from 'react'
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteError,
} from 'react-router'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { TAB_MARK_SIDE, brandMarkSvg } from '@europe-historical-atlas/core/utils/brandMark'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'
import { SiteFooter } from '@europe-historical-atlas/ui/components/SiteFooter'
import { SiteNav } from '@europe-historical-atlas/ui/components/SiteNav'
import { useTranslation } from '@europe-historical-atlas/ui/hooks/useTranslation'
import '@europe-historical-atlas/ui/styles/sheets'

import { RouterLink } from './components/RouterLink'
import { useFocusOnNavigation } from './hooks/useFocusOnNavigation'
import { SITE_MESSAGES } from './i18n'
import { SITE_LOCALE } from './i18n/siteLocale'
import { pageOf } from './utils/pageOf'

import type { ReactNode } from 'react'

/**
 * The tab's icon: the atlas's mark, the one the atlas, the Cartographer and the CMS show (the dev, 2026-12-03) — drawn
 * by core (`utils/brandMark`), inline, so no file of its own to keep in step.
 * @returns the document's links
 */
export function links() {
  return [
    {
      rel: 'icon',
      type: 'image/svg+xml',
      href: `data:image/svg+xml,${encodeURIComponent(brandMarkSvg(TAB_MARK_SIDE))}`,
    },
  ]
}

/**
 * The document every page of the site is rendered into — at the build for each pre-rendered page, then in the
 * browser (React Router's `Layout` convention).
 * @param props - the page
 * @param props.children - the page, or the error shown in its place
 * @returns the HTML document
 */
export function Layout({ children }: Readonly<{ children: ReactNode }>) {
  // Render
  return (
    <html lang={SITE_LOCALE}>
      <head>
        <title>Europe historical Atlas</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="atlas-page-body">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

/**
 * The site's frame around each page: its language, the site's bar — its current page read from the path —, the page,
 * and the site's foot, their links the router's (`RouterLink`); the focus goes to the page's content after each
 * navigation (`useFocusOnNavigation`). **The foot is always at the bottom of the window** (the dev, 2026-12-03): the
 * frame is a column at least the window's height (`100dvh`), the page grows in it, the foot comes last — pushed down by
 * a long page, never laid over it (`ui/styles/page.css`, `.atlas-page`).
 * @param props - the page
 * @param props.children - the page's content
 * @returns the page in the site's frame
 */
function SiteFrame({ children }: Readonly<{ children: ReactNode }>) {
  // Context
  const location = useLocation()

  // Refs
  const main = useRef<HTMLElement>(null)

  // State
  const [localeStore] = useState(() => createLocaleStore(SITE_LOCALE))

  // Effects
  useFocusOnNavigation(main, location.key)

  // Render
  return (
    <LocaleProvider store={localeStore}>
      <div className="atlas-page">
        <header className="atlas-page__header">
          <SiteNav current={pageOf(location.pathname)} link={RouterLink} />
        </header>
        <main ref={main} className="atlas-page__main" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter link={RouterLink} />
      </div>
    </LocaleProvider>
  )
}

/**
 * The site: its frame, and the page of the path.
 * @returns the site
 */
export default function App() {
  // Render
  return (
    <SiteFrame>
      <Outlet />
    </SiteFrame>
  )
}

/**
 * What a page that failed to render shows in its place (`rules/error-handling.md`: an error reaches the screen, and
 * the console keeps it): a plain sentence, the technical text in development only.
 * @returns the message, in the site's frame
 */
export function ErrorBoundary() {
  // Context
  const error = useRouteError()

  // Render
  return (
    <SiteFrame>
      <ErrorMessage error={error} />
    </SiteFrame>
  )
}

/**
 * The words of {@link ErrorBoundary}, inside the frame's language.
 * @param props - the error caught
 * @param props.error - what was thrown
 * @returns the message
 */
function ErrorMessage({ error }: Readonly<{ error: unknown }>) {
  // Context
  const t = useTranslation(SITE_MESSAGES)

  // Effects
  useEffect(() => {
    console.error('[Site] a page failed to render', error)
  }, [error])

  // Render
  return (
    <section className="site-error" role="alert">
      <h1>{t('errorTitle')}</h1>
      <p>{t('errorBody')}</p>
      {import.meta.env.DEV && error instanceof Error ? <pre>{error.stack}</pre> : null}
    </section>
  )
}
