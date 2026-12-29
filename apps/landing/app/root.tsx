import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from 'react-router'
import { getLanguageFromPath } from './lib/languages'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './app.css'

export function Layout({ children }: { children: React.ReactNode }) {
  const language = getLanguageFromPath(useLocation().pathname)

  return (
    <html lang={language} className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#1c1c1a" />
        <link rel="icon" href="/favicon.ico" />
        <Meta />
        <Links />
        <script defer src="https://analytics.nomelie.fr/assets.js" data-website-id="354b91d5-b84a-49d5-8633-642c1e2cda88" />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}
