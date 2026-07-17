import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { useRestoreDemo } from '@/queries/demo'

interface RestoreDemoFormProps extends DialogProps {
  onOpenChange: (open: boolean) => void
}

export default function RestoreDemoForm({ onOpenChange, ...props }: RestoreDemoFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'settings-page.restore-demo' })

  const { mutate: restoreDemo, isPending, isSuccess, isError, error } = useRestoreDemo()

  const navigate = useNavigate()

  const handleSubmit = () => {
    restoreDemo()
  }

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success'))
      onOpenChange(false)
      // The restore truncates all tables (including sessions), so the current
      // session is gone: sign out and send the user back to the login screen.
      authClient.signOut()
      navigate('/login')
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, t, navigate])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            {t('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
