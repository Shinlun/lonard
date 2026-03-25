import type { UIMatch } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Link, useMatches } from 'react-router'

interface BreadcrumbHandle {
  breadcrumb: (match: UIMatch) => { href?: string, label?: string, i18nKey?: string }
}
function hasBreadcrumbHandle(match: UIMatch): match is UIMatch<unknown, BreadcrumbHandle> {
  return (
    typeof match.handle === 'object'
    && match.handle !== null
    && 'breadcrumb' in match.handle
    && typeof (match.handle as { breadcrumb?: unknown }).breadcrumb === 'function'
  )
}

export function Breadcrumbs() {
  const { t } = useTranslation('translation', { keyPrefix: 'breadcrumbs' })
  const matches = useMatches()

  const crumbs = matches
    .filter(hasBreadcrumbHandle)
    .map((match) => {
      const { href, label, i18nKey } = match.handle.breadcrumb(match)

      if (!label && !i18nKey) {
        return null
      }

      return href ? <Link to={href} className="hover:underline">{label ?? t(i18nKey!) }</Link> : <span>{label ?? t(i18nKey!)}</span>
    })
    .filter(crumb => crumb !== null)

  return crumbs.length > 1
    ? (
        <nav className="flex items-center gap-2 text-sm text-muted-foreground">
          {crumbs.map((crumb, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={i} className="flex items-center gap-2">
              <span className={i === crumbs.length - 1 ? 'text-primary' : ''}>
                {crumb}
              </span>
              {i < crumbs.length - 1 && (
                <span>
                  {' '}
                  {'>'}
                  {' '}
                </span>
              )}
            </span>
          ))}
        </nav>
      )
    : null
}
