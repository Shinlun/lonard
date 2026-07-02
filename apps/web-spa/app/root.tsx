import type { Route } from './+types/root'
import { client } from '@lonestone/openapi-generator'
import { ArrowLeft } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { QueryClientProvider } from '@tanstack/react-query'
import { changeLanguage } from 'i18next'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from 'react-router'
import { queryClient } from '@/lib/query-client'
import { useLanguageStore, useThemeStore } from './hooks/useLocalStore'
import { browserLanguage, supportedLanguages } from './lib/i18n'
import '@fontsource/source-sans-pro'
import '@lonestone/ui/globals.css'

client.setConfig({
  baseUrl: import.meta.env.VITE_API_URL,
  credentials: 'include',
})

export const links: Route.LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap',
  },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const [storeTheme] = useThemeStore()
  const [storeLanguage] = useLanguageStore()

  const { t } = useTranslation('translation')

  useEffect(() => {
    if (storeLanguage) {
      const lng = storeLanguage === 'system'
        ? supportedLanguages.includes(browserLanguage) ? browserLanguage : 'fr'
        : storeLanguage
      changeLanguage(lng)
    }
  }, [storeLanguage])

  return (
    <html lang="en">
      <head>
        <title>{t('site-title')}</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="author" content="James" />
        <meta
          name="keywords"
          content="Lonard, social network, family"
        />

        <meta
          name="description"
          content="Lonard is a private family social network."
        />

        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet" />

        <script
          defer
          src={`${import.meta.env.VITE_UMAMI_SCRIPT_URL}`}
          data-website-id={`${import.meta.env.VITE_UMAMI_WEBSITE_ID}`}
        >
        </script>

        <Meta />
        <Links />
      </head>
      <body className={cn('bg-gradient-bg', storeTheme === 'dark' && 'dark')}>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'error-boundary' })
  let message = t('message.default')
  let details = t('details.default')
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? t('message.404') : t('message.error')
    details
      = error.status === 404
        ? t('details.404')
        : error.statusText || details
  }
  else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message
    stack = error.stack
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1 className="text-2xl font-bold">{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
      <p className="mt-4">
        <Link to="/" className="text-sm text-muted-foreground hover:text-primary flex items-center center gap-2">
          <ArrowLeft className="h-4 w-4" />
          {t('back-to-home')}
        </Link>
      </p>
    </main>
  )
}
