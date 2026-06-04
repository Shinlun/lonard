import type { UIMatch } from 'react-router'
import { ChevronRight, House } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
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

interface BreadcrumbProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Breadcrumbs({ className, ...props }: BreadcrumbProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'breadcrumbs' })
  const matches = useMatches()

  const crumbs = matches
    .filter(hasBreadcrumbHandle)
    .map((match) => {
      const { href, label, i18nKey } = match.handle.breadcrumb(match)

      if (!label && !i18nKey) {
        return null
      }

      return { href, label, i18nKey }
    })
    .filter(crumb => crumb !== null)

  return crumbs.length > 0
    ? (
        <nav className={cn('flex items-center gap-2 text-sm text-muted-foreground', className)} {...props}>
          <span key="home" className="flex items-center gap-2">
            <Link to="/" className="hover:underline"><House className="w-4 h-4" /></Link>
          </span>
          {crumbs.map(({ href, label, i18nKey }, i) => (
            <span key={`${label ?? i18nKey}`} className="flex items-center gap-2">
              <ChevronRight className="w-4 h-4" />
              <span className={i === crumbs.length - 1 ? 'text-primary' : ''}>
                {
                  href && i < crumbs.length - 1
                    ? <Link to={href} className="hover:underline">{label ?? t(i18nKey!) }</Link>
                    : <span>{label ?? t(i18nKey!)}</span>
                }
              </span>
            </span>
          ))}
        </nav>
      )
    : null
}
