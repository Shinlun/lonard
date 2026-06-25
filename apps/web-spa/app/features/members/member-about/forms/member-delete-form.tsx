import type { MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import useCanEditMember from '@/hooks/useCanEditMember'
import { authClient } from '@/lib/auth-client'
import { useRemoveMember } from '@/queries/members'

interface MemberDeleteFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

export default function MemberDeleteForm({ member, onOpenChange, ...props }: MemberDeleteFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-delete-form' })

  const { mutate: deleteMember, isPending, isSuccess, isError, error } = useRemoveMember(member.id)

  const handleSubmit = async () => {
    await deleteMember()
  }

  const { isMe } = useCanEditMember(member)

  const navigate = useNavigate()

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success'))
      onOpenChange(false)
      if (isMe) {
        authClient.signOut()
        navigate('/login')
        return
      }
      navigate('/members')
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, t, navigate, isMe])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            <Trans
              i18nKey="member-delete-form.description"
              components={{ b: <b className="text-primary" /> }}
              values={{ name: member.firstName }}
            />
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            {t('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
