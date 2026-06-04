import { MenuLink } from '@lonestone/ui/components/layout/MenuLink'
import { Calendar, ChartGantt, House, Network, Users } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'

interface MobileMenuProps {
  open: boolean
  onClose: () => void
}

export function MobileMenu({ open, onClose }: MobileMenuProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'main-layout' })
  const location = useLocation()

  useEffect(() => {
    if (!open) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  useEffect(() => {
    onClose()
    // Close on route change; intentionally only depending on the path/key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.key])

  if (!open) {
    return null
  }

  return (
    <div className="lg:hidden fixed inset-x-0 top-[var(--header-height)] bottom-0 z-40 bg-background">
      <nav className="flex flex-col gap-2 p-4 w-full">
        <MenuLink to="/">
          <House className="w-4 h-4" />
          <span>{t('menu.home')}</span>
        </MenuLink>
        <MenuLink to="/posts">
          <ChartGantt className="w-4 h-4" />
          <span>{t('menu.timeline')}</span>
        </MenuLink>
        <MenuLink to="/calendar">
          <Calendar className="w-4 h-4" />
          <span>{t('menu.calendar')}</span>
        </MenuLink>
        <MenuLink to="/members">
          <Users className="w-4 h-4" />
          <span>{t('menu.members')}</span>
        </MenuLink>
        <MenuLink to="/genealogy">
          <Network className="w-4 h-4" />
          <span>{t('menu.genealogy')}</span>
        </MenuLink>
      </nav>
    </div>
  )
}
