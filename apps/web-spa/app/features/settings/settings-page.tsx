import type { EmailPreferencesSchema } from '@lonestone/openapi-generator'
import type { AuthChangePasswordFormData } from '../auth/forms/auth-change-password-form'
import type { PrimaryColor } from '@/lib/primary-colors'
import type { DemoLanguage } from '@/queries/demo'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Label } from '@lonestone/ui/components/primitives/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@lonestone/ui/components/primitives/select'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Switch } from '@lonestone/ui/components/primitives/switch'
import { KeyRound, Mail, OctagonAlert, Palette, RotateCcw, Settings, Waypoints } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useSession } from '@/hooks/use-session'
import useIsAdmin from '@/hooks/useIsAdmin'
import { DEFAULT_PRIMARY_COLOR, PRIMARY_COLOR_OKLCH, PRIMARY_COLORS } from '@/lib/primary-colors'
import { useChangePassword, useUpdateEmailPreferences, useUpdateUiPreferences } from '@/queries/users'
import { AuthChangePasswordForm } from '../auth/forms/auth-change-password-form'
import { useResetTours } from '../onboarding/utils/onboarding-queries'
import { AssistantApiKeySection } from './components/assistant-api-key-section'
import RestoreDemoForm from './forms/restore-demo-form'

const DEMO_LANGUAGES: { value: DemoLanguage, label: string }[] = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
  { value: 'kr', label: '한국어' },
]

const IS_DEMO = import.meta.env.VITE_DEMO === 'true'

const DEFAULT_EMAIL_PREFERENCES: EmailPreferencesSchema = {
  newContent: true,
  eventsReminders: true,
  recaps: true,
}

const EMAIL_PREFERENCE_OPTIONS: { key: keyof EmailPreferencesSchema, i18nKey: string }[] = [
  { key: 'newContent', i18nKey: 'new-content' },
  { key: 'eventsReminders', i18nKey: 'events-reminders' },
  { key: 'recaps', i18nKey: 'recaps' },
]

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'settings',
    href: '/settings',
  }),
}

export default function SettingsPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'settings-page' })

  const { data: sessionData, refetch: refetchSession } = useSession()

  const isAdmin = useIsAdmin()
  const [demoLanguage, setDemoLanguage] = useState<DemoLanguage>('fr')
  const [displayRestoreDemoForm, setDisplayRestoreDemoForm] = useState(false)

  const user = sessionData?.user
  const emailPreferences: EmailPreferencesSchema = user?.emailPreferences ?? DEFAULT_EMAIL_PREFERENCES

  const { mutate: changePasswordMutate, isPending, error } = useChangePassword()

  const handleChangePassword = (data: AuthChangePasswordFormData) => {
    changePasswordMutate(data, {
      onSuccess: async () => {
        toast.success(t('auth-change-password.success'))
        // Refresh the session so consumers (e.g. the change-password warning
        // banner in the main layout) see the updated `passwordModified` flag
        // without requiring a full page reload.
        await refetchSession()
      },
    })
  }

  const errorMessage = error
    ? error.message === 'INVALID_PASSWORD'
      ? t('auth-change-password.errors.invalid-password')
      : t('auth-change-password.errors.generic')
    : null

  const { mutate: updateEmailPreferences, isPending: isUpdatingEmailPreferences } = useUpdateEmailPreferences(user?.id ?? '')

  const handleToggleEmailPreference = (key: keyof EmailPreferencesSchema, checked: boolean) => {
    if (!user?.id) {
      return
    }

    updateEmailPreferences({
      ...emailPreferences,
      [key]: checked,
    }, {
      onSuccess: async () => {
        toast.success(t('email-preferences.success'))
        await refetchSession()
      },
      onError: () => {
        toast.error(t('email-preferences.error'))
      },
    })
  }

  const { mutate: updateUiPreferences, isPending: isUpdatingUiPreferences } = useUpdateUiPreferences(user?.id ?? '')

  const currentPrimaryColor: PrimaryColor = user?.uiPreferences?.primaryColor ?? DEFAULT_PRIMARY_COLOR

  const handleSelectPrimaryColor = (primaryColor: PrimaryColor) => {
    if (!user?.id || primaryColor === currentPrimaryColor) {
      return
    }

    updateUiPreferences({ primaryColor }, {
      onSuccess: async () => {
        toast.success(t('theme.success'))
        await refetchSession()
      },
      onError: () => {
        toast.error(t('theme.error'))
      },
    })
  }

  const navigate = useNavigate()
  const { mutate: resetTours, isPending: isResettingTours } = useResetTours()

  const handleReplayTours = () => {
    resetTours(undefined, {
      onSuccess: () => navigate('/'),
      onError: () => {
        toast.error(t('replay-tours.error'))
      },
    })
  }

  return (
    <div className="flex flex-col gap-12">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Settings />
        {t('title')}
      </h2>

      <div className="flex flex-col gap-2 text-foreground">
        <h2 className="text-lg flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          {t('auth-change-password.title')}
        </h2>
        <Separator className="mb-4" />
        <p className="text-sm text-muted-foreground mb-2">
          {t('auth-change-password.description')}
        </p>
        <AuthChangePasswordForm
          onSubmit={handleChangePassword}
          isPending={isPending}
        />
        {errorMessage && (
          <div className="h-5">
            <div className="text-sm font-medium text-red-500">{errorMessage}</div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 text-foreground">
        <h2 className="text-lg flex items-center gap-2">
          <Mail className="w-4 h-4" />
          {t('email-preferences.title')}
        </h2>
        <Separator className="mb-4" />
        <div className="grid w-fit grid-cols-[auto_auto] items-center gap-x-6 gap-y-3">
          {EMAIL_PREFERENCE_OPTIONS.map(({ key, i18nKey }) => {
            const id = `email-preference-${i18nKey}`
            return (
              <Fragment key={key}>
                <Label htmlFor={id} className="text-sm font-normal">
                  {t(`email-preferences.options.${i18nKey}`)}
                </Label>
                <Switch
                  id={id}
                  checked={emailPreferences[key]}
                  disabled={isUpdatingEmailPreferences || !user?.id}
                  onCheckedChange={checked => handleToggleEmailPreference(key, checked)}
                />
              </Fragment>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2 text-foreground">
        <h2 className="text-lg flex items-center gap-2">
          <Palette className="w-4 h-4" />
          {t('theme.title')}
        </h2>
        <Separator className="mb-4" />
        <p className="text-sm text-muted-foreground mb-2">
          {t('theme.description')}
        </p>
        <div className="flex flex-wrap gap-3">
          {PRIMARY_COLORS.map((color) => {
            const isSelected = currentPrimaryColor === color
            return (
              <button
                key={color}
                type="button"
                aria-label={t(`theme.colors.${color}`)}
                aria-pressed={isSelected}
                disabled={isUpdatingUiPreferences || !user?.id}
                onClick={() => handleSelectPrimaryColor(color)}
                className={cn(
                  'size-8 rounded-full border-2 transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-60',
                  isSelected ? 'border-foreground' : 'border-transparent',
                )}
                style={{ backgroundColor: PRIMARY_COLOR_OKLCH[color] }}
              />
            )
          })}
        </div>
      </div>
      <AssistantApiKeySection isEnabled={Boolean(user)} />

      <div className="flex flex-col gap-2 text-foreground">
        <h2 className="text-lg flex items-center gap-2">
          <Waypoints className="w-4 h-4" />
          {t('replay-tours.title')}
        </h2>
        <Separator className="mb-4" />
        <p className="text-sm text-muted-foreground mb-2">
          {t('replay-tours.description')}
        </p>
        <Button type="button" variant="outline" className="w-fit" disabled={isResettingTours} onClick={handleReplayTours}>
          {t('replay-tours.button')}
        </Button>
      </div>

      {IS_DEMO && isAdmin && (
        <div className="flex flex-col gap-2 text-destructive">
          <h2 className="text-lg flex items-center gap-2">
            <OctagonAlert className="w-4 h-4" />
            {t('restore-demo.title')}
          </h2>
          <Separator className="mb-4" />
          <p className="text-sm text-muted-foreground mb-2">
            {t('restore-demo.section-description')}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={demoLanguage} onValueChange={value => setDemoLanguage(value as DemoLanguage)}>
              <SelectTrigger className="w-36 text-foreground" aria-label={t('restore-demo.language')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DEMO_LANGUAGES.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="destructive" className="w-fit" onClick={() => setDisplayRestoreDemoForm(true)}>
              <RotateCcw className="w-4 h-4" />
              {t('restore-demo.button')}
            </Button>
          </div>
        </div>
      )}

      {displayRestoreDemoForm && (
        <RestoreDemoForm language={demoLanguage} open={displayRestoreDemoForm} onOpenChange={setDisplayRestoreDemoForm} />
      )}
    </div>
  )
}
