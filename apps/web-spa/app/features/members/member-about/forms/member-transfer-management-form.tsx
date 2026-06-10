import type { MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Label } from '@lonestone/ui/components/primitives/label'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUpdateMember } from '@/queries/members'
import MemberAutocomplete from '../../components/member-autocomplete'

interface MemberTransferManagementFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

export default function MemberTransferManagementForm({ member, onOpenChange, ...props }: MemberTransferManagementFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-transfer-management-form' })

  const [selectedMember, setSelectedMember] = useState<MemberSchema | undefined>(undefined)

  const { mutate: updateMember, isPending, isSuccess, isError, error } = useUpdateMember(member.id)

  const handleSubmit = async () => {
    if (!selectedMember?.authUser) {
      return
    }

    await updateMember({ createdBy: selectedMember.authUser.id })
  }

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success', { name: selectedMember ? `${selectedMember.firstName} ${selectedMember.lastName}` : '' }))
      onOpenChange(false)
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, selectedMember, t])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description', { name: member.firstName })}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-2">
            <Label required>{t('member-label')}</Label>
            <MemberAutocomplete
              onlyWithAccount
              excludedIds={[member.id]}
              onSelect={setSelectedMember}
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending} type="button">
              {t('cancel')}
            </Button>
            <Button disabled={isPending || !selectedMember?.authUser} onClick={handleSubmit}>
              {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('save')}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
