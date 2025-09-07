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
import { Switch } from '@lonestone/ui/components/primitives/switch'
import {
  Bell,
  Calendar,
  ChartGantt,
  House,
  // LayoutDashboard,
  LogOut,
  MoonStar,
  Settings,
  Sun,
  TreePine,
  UserIcon,
  Users,
} from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useNavigate } from 'react-router'
import useThemeStore from '@/hooks/useThemeStore'
import { authClient } from '@/lib/auth-client'
import { useGetUiPreferences, useUpdateUiPreferences } from '@/queries/users'

export default function MainLayout() {
  const { data: sessionData, isPending } = authClient.useSession()
  const navigate = useNavigate()

  const { t } = useTranslation('translation', { keyPrefix: 'main-layout' })

  const user = sessionData?.user

  useEffect(() => {
    if (!isPending && !sessionData) {
      navigate('/login')
    }
  }, [sessionData, navigate, isPending])

  const { data: uiPreferences } = useGetUiPreferences()

  const theme = uiPreferences?.theme || 'dark'

  const [, setTheme] = useThemeStore()

  const { mutate: updateUiPreferences } = useUpdateUiPreferences()

  useEffect(() => {
    document.body.classList.toggle('dark', theme === 'dark')
    setTheme(theme)
  }, [theme, setTheme])

  return (
    <>
      <Header className="bg-background">
        <div className="w-full flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 font-bold hover:text-primary"
            >
              {/* <LayoutDashboard className="h-5 w-5" /> */}
              <span>lonard</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu>
              <Button type="button" variant="ghost" size="icon" className="rounded-full">
                <Bell className="h-4 w-4" />
              </Button>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="hover:bg-transparent focus-visible:border-0 focus-visible:ring-0 rounded-full"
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
                {user?.member?.firstName}
                {' '}
                {user?.member?.lastName}
              </p>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4" />
                  {t('my-account')}
                </DropdownMenuLabel>

                <DropdownMenuItem asChild>
                  <Link
                    to="/settings"
                    className="flex w-full items-center"
                  >
                    <Settings className="h-4 w-4" />
                    <span>{t('settings')}</span>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild onSelect={e => e.preventDefault()}>
                  <div className="flex items-center gap-2">
                    <Sun className={theme === 'dark' ? 'text-foreground/50' : 'text-foreground'} />
                    <Switch
                      checked={theme === 'dark'}
                      onCheckedChange={checked => updateUiPreferences({ theme: checked ? 'dark' : 'light' })}
                    />
                    <MoonStar className={theme === 'light' ? 'text-foreground/50' : 'text-foreground'} />
                  </div>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  className="flex items-center text-destructive-foreground hover:bg-destructive"
                  onClick={async () => {
                    await authClient.signOut()
                    navigate('/login')
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t('logout')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </Header>

      <main className="flex w-full">
        <Menu className="bg-background">
          <MenuLink to="/">
            <House className="w-4 h-4" />
            <span>{t('menu.home')}</span>
          </MenuLink>
          <MenuLink to="/timeline">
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
            <TreePine className="w-4 h-4" />
            <span>{t('menu.genealogy')}</span>
          </MenuLink>
        </Menu>

        <div className="flex-1 p-4">
          <Outlet />
        </div>
      </main>
    </>
  )
}
