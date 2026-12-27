import type { RouteConfig } from '@react-router/dev/routes'
import { route } from '@react-router/dev/routes'
import { languages } from './lib/languages'

// One route per language rather than `:language`, so that any other URL is a 404.
// `/` has no route: nginx redirects it (see nginx.conf).
export default [
  ...languages.map(language => route(language, 'routes/landing-page.tsx', { id: language })),
  route('sitemap.xml', 'routes/sitemap.ts'),
] satisfies RouteConfig
