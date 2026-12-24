import type { CreateAuthUserSchema, MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { Label } from '@lonestone/ui/components/primitives/label'
import { RadioGroup, RadioGroupItem } from '@lonestone/ui/components/primitives/radio-group'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { authClient } from '@/lib/auth-client'
import { useUpdateMember } from '@/queries/members'

type AccountLanguage = NonNullable<CreateAuthUserSchema['language']>

const LANGUAGE_OPTIONS: { value: AccountLanguage, label: string, flag: string }[] = [
  { value: 'fr', label: 'Français', flag: '🇫🇷' },
  { value: 'en', label: 'English', flag: '🇬🇧' },
  { value: 'it', label: 'Italiano', flag: '🇮🇹' },
  { value: 'kr', label: '한국어', flag: '🇰🇷' },
  { value: 'pl', label: 'Polski', flag: '🇵🇱' },
]

interface MemberAddAccountFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

type FormValues = Pick<CreateAuthUserSchema, 'email'> & { language: AccountLanguage }

export default function MemberAddAccountForm({ member, onOpenChange, ...props }: MemberAddAccountFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-add-account-form' })

  const { data: sessionData } = authClient.useSession()
  const adminLanguage = sessionData?.user?.uiPreferences?.language
  const defaultLanguage: AccountLanguage = adminLanguage && adminLanguage !== 'system' ? adminLanguage : 'fr'

  const form = useForm<FormValues>({
    defaultValues: {
      email: member.email ?? '',
      language: defaultLanguage,
    },
  })
  useUnsavedChanges(form.formState.isDirty)

  const { mutate: updateMember, isPending, isSuccess, isError, error } = useUpdateMember(member.id)

  const handleSubmit = async (data: FormValues) => {
    await updateMember({
      authUser: {
        email: data.email,
        language: data.language,
      },
    })
  }

  const { watch } = form

  const [email, language] = watch(['email', 'language'])

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success', { email }))
      onOpenChange(false)
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, email, t])

  const canSubmit = useMemo(() => {
    return form.formState.isValid
      && email.length > 0
      && Boolean(language)
  }, [form.formState.isValid, email, language])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description', { name: member.firstName })}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
              <Controller
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('email')}</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} placeholder={t('email-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="language"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('language')}</FormLabel>
                    <p className="text-xs text-muted-foreground mb-2">{t('language-help')}</p>
                    <FormControl>
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex flex-row flex-wrap gap-4">
                        {LANGUAGE_OPTIONS.map(option => (
                          <div key={option.value} className="flex flex-row gap-1 items-center">
                            <RadioGroupItem value={option.value} id={`add-account-language-${option.value}`} />
                            <Label htmlFor={`add-account-language-${option.value}`} className="flex items-center gap-1">
                              <span aria-hidden>{option.flag}</span>
                              {option.label}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending} type="button">
                  {t('cancel')}
                </Button>
                <Button disabled={isPending || !canSubmit} type="submit">
                  {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('save')}
                </Button>
              </DialogFooter>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
