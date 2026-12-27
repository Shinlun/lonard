import type { MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useLogout } from '@/hooks/use-logout'
import useCanEditMember from '@/hooks/useCanEditMember'
import { useRemoveMember } from '@/queries/members'

interface MemberDeleteFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

export default function MemberDeleteForm({ member, onOpenChange, ...props }: MemberDeleteFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-delete-form' })

  const { mutate: deleteMember, isPending } = useRemoveMember(member.id)

  const { isMe } = useCanEditMember(member)

  const navigate = useNavigate()
  const logout = useLogout()

  const handleSubmit = () => {
    deleteMember(undefined, {
      onSuccess: () => {
        toast.success(t('success'))
        onOpenChange(false)
        if (isMe) {
          logout()
          return
        }
        navigate('/members')
      },
      onError: (error) => {
        toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
      },
    })
  }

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
