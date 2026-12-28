import { Header } from '@lonestone/ui/components/layout/Header'
import { Menu } from '@lonestone/ui/components/layout/Menu'
import { MenuLink } from '@lonestone/ui/components/layout/MenuLink'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@lonestone/ui/components/primitives/dropdown-menu'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@lonestone/ui/components/primitives/select'
import { Toaster } from '@lonestone/ui/components/primitives/sonner'
import { Switch } from '@lonestone/ui/components/primitives/switch'
import {
  Bell,
  Calendar,
  ChartGantt,
  House,
  LogOut,
  Menu as MenuIcon,
  MoonStar,
  Network,
  Settings,
  Sun,
  Trash2,
  TriangleAlert,
  UserCog,
  Users,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { AssistantLauncher } from '@/features/assistant/components/assistant-launcher'
import { useLogout } from '@/hooks/use-logout'
import { useSession } from '@/hooks/use-session'
import { useLanguageStore, useThemeStore } from '@/hooks/useLocalStore'
import { DEFAULT_PRIMARY_COLOR, PRIMARY_COLOR_OKLCH } from '@/lib/primary-colors'
import { useArchiveNotifications, useGetNotifications, useNotificationsSocket } from '@/queries/notifications'
import { useGetUiPreferences, useUpdateUiPreferences } from '@/queries/users'
import { Breadcrumbs } from './components/breadcrumbs'
import { MobileMenu } from './components/mobile-menu'
import Notification from './components/notification'
import { SessionLoadError } from './components/session-load-error'

export default function MainLayout() {
  const { data: sessionData, isPending, hasLoadFailed, refetch } = useSession()

  if (hasLoadFailed) {
    return <SessionLoadError isRetrying={isPending} onRetry={refetch} />
  }

  if (!isPending && !sessionData) {
    return <Navigate to="/login" />
  }

  return <MainLayoutContent />
}

function MainLayoutContent() {
  const { data: sessionData } = useSession()
  const logout = useLogout()
  const location = useLocation()
  const mainContentRef = useRef<HTMLDivElement>(null)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const { t } = useTranslation('translation', { keyPrefix: 'main-layout' })

  const user = sessionData?.user

  useNotificationsSocket(user?.member?.id)

  const { data: uiPreferences } = useGetUiPreferences()

  const [storeTheme, setStoreTheme] = useThemeStore()
  const [storeLanguage, setStoreLanguage] = useLanguageStore()

  // Until the preferences are loaded, keep the last known ones: the session error screen uses them
  const theme = uiPreferences ? uiPreferences.theme || 'dark' : storeTheme
  const language = uiPreferences ? uiPreferences.language || 'fr' : storeLanguage
  const primaryColor = uiPreferences?.primaryColor ?? DEFAULT_PRIMARY_COLOR

  const { i18n: { language: i18nLanguage } } = useTranslation()

  const { mutate: updateUiPreferences } = useUpdateUiPreferences(user?.id ?? '')

  const { mutate: archiveNotifications } = useArchiveNotifications()

  useEffect(() => {
    document.body.classList.toggle('dark', theme === 'dark')
    setStoreTheme(theme)
  }, [theme, setStoreTheme])

  useEffect(() => {
    document.body.style.setProperty('--primary', PRIMARY_COLOR_OKLCH[primaryColor])
  }, [primaryColor])

  useEffect(() => {
    setStoreLanguage(language)
  }, [language, setStoreLanguage])

  useEffect(() => {
    mainContentRef.current?.scrollTo(0, 0)
  }, [location.pathname, location.key])

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1)
      requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: 'start' })
      })
    }
  }, [location.pathname, location.key, location.hash])

  const { data: notifications } = useGetNotifications()

  return (
    <>
      <Header className="bg-background">
        <div className="w-full flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setIsMobileMenuOpen(prev => !prev)}
              aria-label={t('open-menu')}
              aria-expanded={isMobileMenuOpen}
              data-tour="menu-button"
            >
              <MenuIcon className="h-5 w-5" />
            </Button>
            <Link
              to="/"
              className="flex items-center gap-2 font-bold hover:text-primary"
            >
              <span>{t('header-title')}</span>
            </Link>
            <Breadcrumbs className="hidden lg:flex bg-gradient-to-br from-muted-foreground/10 to-muted-foreground/2 rounded-md px-4 py-1" />
          </div>

          <div className="flex items-center gap-2">
            <div className="relative" data-tour="notifications">
              {(notifications || []).length > 0
                && (
                  <div className="absolute -top-0.5 right-0 w-5 h-5 bg-primary rounded-full grid place-items-center overflow-hidden border-2 border-background">
                    <span className="text-xs text-background font-bold">
                      {(notifications || []).length > 99 ? '...' : notifications?.length}
                    </span>
                  </div>
                )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="rounded-full">
                    <Bell className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-84">
                  <DropdownMenuLabel className="flex items-center justify-between">
                    <span className="whitespace-nowrap">
                      {t('notifications')}
                    </span>
                    {((notifications || []).length > 0) && (
                      <div className="flex w-full items-center justify-end text-foreground">
                        <Button
                          variant="outline"
                          onClick={() => archiveNotifications()}
                          className="hover:bg-transparent hover:text-destructive-foreground"
                        >
                          <Trash2 className="size-4" />
                          <span className="text-xs">{t('archive-notifications')}</span>
                        </Button>
                      </div>
                    )}
                  </DropdownMenuLabel>
                  {(notifications || []).length === 0 && (
                    <DropdownMenuItem>
                      <span className="text-xs">{t('no-notifications')}</span>
                    </DropdownMenuItem>
                  )}
                  <div className="max-h-96 overflow-y-auto">
                    {(notifications || []).map(notification => (
                      <DropdownMenuItem key={notification.id}>
                        <Notification notification={notification} />
                      </DropdownMenuItem>
                    ))}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="hover:bg-transparent focus-visible:border-0 focus-visible:ring-0 rounded-full"
                  data-tour="user-menu"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user?.member?.avatar} />
                    <AvatarFallback>
                      {user?.member?.firstName.charAt(0)}
                      {user?.member?.lastName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="sr-only">{t('open-user-menu')}</span>
                </Button>
              </DropdownMenuTrigger>
              <p>
                {user?.member?.nickname || user?.member?.firstName || t('user')}
              </p>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <span>{t('my-account')}</span>
                </DropdownMenuLabel>

                <DropdownMenuItem asChild>
                  <Link
                    to={`/members/${user?.member?.id}`}
                    className="flex w-full items-center hover:cursor-pointer"
                  >
                    <UserCog className="h-4 w-4" />
                    <span>{t('profile')}</span>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild>
                  <Link
                    to="/settings"
                    className="flex w-full items-center hover:cursor-pointer"
                  >
                    <Settings className="h-4 w-4" />
                    <span>{t('settings')}</span>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuLabel>
                  <span>{t('theme')}</span>
                </DropdownMenuLabel>

                <DropdownMenuItem asChild onSelect={e => e.preventDefault()} className="hover:!bg-transparent">
                  <div className="flex items-center gap-2">
                    <Sun className={theme === 'dark' ? 'text-foreground/50' : 'text-foreground'} />
                    <Switch
                      checked={theme === 'dark'}
                      onCheckedChange={checked => updateUiPreferences({ theme: checked ? 'dark' : 'light' })}
                    />
                    <MoonStar className={theme === 'light' ? 'text-foreground/50' : 'text-foreground'} />
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem asChild onSelect={e => e.preventDefault()} className="hover:!bg-transparent">
                  <div className="flex items-center gap-2">
                    <Select
                      value={i18nLanguage}
                      onValueChange={value => updateUiPreferences({ language: value as 'en' | 'fr' })}
                    >
                      <SelectTrigger className="hover:cursor-pointer">
                        <SelectValue placeholder={t('language')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel className="font-normal text-xs text-muted-foreground">{t('language')}</SelectLabel>
                          <SelectItem className="hover:cursor-pointer" value="fr">
                            <span className="text-lg mr-2">🇫🇷</span>
                            <span>Français</span>
                          </SelectItem>

                          <SelectItem className="hover:cursor-pointer" value="en">
                            <span className="mr-2">🇬🇧</span>
                            <span>English</span>
                          </SelectItem>

                          <SelectItem className="hover:cursor-pointer" value="it">
                            <span className="mr-2">🇮🇹</span>
                            <span>Italiano</span>
                          </SelectItem>

                          <SelectItem className="hover:cursor-pointer" value="kr">
                            <span className="mr-2">🇰🇷</span>
                            <span>한국어</span>
                          </SelectItem>

                          <SelectItem className="hover:cursor-pointer" value="pl">
                            <span className="mr-2">🇵🇱</span>
                            <span>Polski</span>
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  className="flex items-center !text-destructive-foreground hover:!text-foreground hover:!bg-destructive hover:cursor-pointer"
                  onClick={logout}
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t('logout')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </Header>

      <MobileMenu open={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      <main className="flex w-full h-[calc(100vh-var(--header-height))]">
        <Menu className="bg-background">
          <MenuLink to="/">
            <House className="w-4 h-4" />
            <span>{t('menu.home')}</span>
          </MenuLink>
          <MenuLink to="/posts" data-tour="menu-timeline">
            <ChartGantt className="w-4 h-4" />
            <span>{t('menu.timeline')}</span>
          </MenuLink>
          <MenuLink to="/calendar" data-tour="menu-calendar">
            <Calendar className="w-4 h-4" />
            <span>{t('menu.calendar')}</span>
          </MenuLink>
          <MenuLink to="/members" data-tour="menu-members">
            <Users className="w-4 h-4" />
            <span>{t('menu.members')}</span>
          </MenuLink>
          <MenuLink to="/genealogy" data-tour="menu-genealogy">
            <Network className="w-4 h-4" />
            <span>{t('menu.genealogy')}</span>
          </MenuLink>
        </Menu>

        <div ref={mainContentRef} className="flex-1 p-4 pb-20 overflow-y-auto">
          {sessionData?.user && sessionData.user.passwordModified === false && (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-md border border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <TriangleAlert className="size-4 shrink-0" />
                <span>{t('change-password-warning')}</span>
              </div>
              <Link to="/settings" className="font-medium underline whitespace-nowrap">
                {t('change-password-cta')}
              </Link>
            </div>
          )}
          <Outlet />
        </div>
      </main>
      <AssistantLauncher isEnabled={Boolean(user)} />
      {/* Above the assistant button */}
      <Toaster richColors offset={{ bottom: 80 }} mobileOffset={{ bottom: 76 }} />
    </>
  )
}
