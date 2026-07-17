import { zodResolver } from '@hookform/resolvers/zod'
import { InputPassword } from '@lonestone/ui/components/layout/inputs/InputPassword'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { z } from 'zod'

const isDemo = import.meta.env.VITE_DEMO === 'true'

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
})

export type AuthLoginFormData = z.infer<typeof loginSchema>

interface AuthLoginFormProps {
  onSubmit: (data: AuthLoginFormData) => void
  isPending: boolean
}

export const AuthLoginForm: React.FC<AuthLoginFormProps> = ({ onSubmit, isPending }) => {
  const { t } = useTranslation('translation', { keyPrefix: 'auth-login-form' })
  const form = useForm<AuthLoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: isDemo ? 'admin@demo.lonard.fr' : '',
      password: isDemo ? 'Password123!' : '',
    },
  })

  return (
    <>
      <Form {...form}>
        <form className="mt-8 space-y-6" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel htmlFor="email">{t('email')}</FormLabel>
                <FormControl>
                  <Input id="email" {...field} type="email" autoComplete="email" placeholder={t('email-placeholder')} tabIndex={10} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex justify-between">
                  <FormLabel htmlFor="password">{t('password')}</FormLabel>
                  <Link className="text-sm text-muted-foreground" to="/forgot-password">
                    {t('forgot-password')}
                  </Link>
                </div>
                <FormControl>
                  <InputPassword id="password" {...field} autoComplete="current-password" placeholder="••••••••" tabIndex={20} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button className="w-full" type="submit" disabled={isPending} tabIndex={30}>
            {t('sign-in')}
          </Button>
        </form>
      </Form>
      {isDemo
        && (
          <p className="text-primary p-2 border border-primary/20 rounded-md">
            {t('demo-login-message')}
          </p>
        )}
    </>
  )
}
