import { getSitemap } from '../lib/sitemap'

export function loader() {
  return new Response(getSitemap(), {
    headers: { 'Content-Type': 'application/xml' },
  })
}
