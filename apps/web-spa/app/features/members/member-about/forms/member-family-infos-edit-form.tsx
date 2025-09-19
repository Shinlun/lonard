import type { MemberSchema, UpdateMemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { RelationTypeSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useUpdateMember } from '@/queries/members'
import MemberAutocomplete from '../../componetns/member-autocomplete'

interface MemberFamilyInfosEditFormProps extends DialogProps {
  member: MemberSchema
  relationType: RelationTypeSchema | 'child'
  onOpenChange: (open: boolean) => void
}

export default function MemberFamilyInfosEditForm({ member, onOpenChange, relationType, ...props }: MemberFamilyInfosEditFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-family-infos-edit-form' })

  const form = useForm<Pick<UpdateMemberSchema, 'relations'>>({
    defaultValues: {
      relations: member.relations.map(relation => ({
        type: relation.type,
        startedAt: relation.startedAt,
        endedAt: relation.endedAt,
        member1Id: relation.member1.id,
        member2Id: relation.member2.id,
      })),
    },
  })

  const { mutate: updateMember, isPending, isSuccess, isError, error } = useUpdateMember(member.id)

  const handleSubmit = async (data: UpdateMemberSchema) => {
    await updateMember(data)
  }

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success'))
      onOpenChange(false)
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, t])

  const title = useMemo(() => {
    switch (relationType) {
      case RelationTypeSchema.PARENT:
        return t('parent')
      case RelationTypeSchema.SPOUSE:
        return t('spouse', { context: 'neutral' })
      case RelationTypeSchema.PARTNER:
        return t('partner', { context: 'neutral' })
      case 'child':
        return t('child')
    }
  }, [relationType, t])

  const currentRelationMemberIds = useMemo(() => {
    return [...new Set(
      member.relations
        .map(relation => relation.member1.id)
        .concat(member.relations.map(relation => relation.member2.id)),
    ), member.id]
  }, [member.relations, member.id])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {title}
          </DialogTitle>
        </DialogHeader>

        <MemberAutocomplete excludedIds={currentRelationMemberIds} />

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending} type="button">
            {t('cancel')}
          </Button>
          <Button disabled={isPending} type="button" onClick={() => form.handleSubmit(handleSubmit)()}>
            {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('save')}
          </Button>
        </DialogFooter>

      </DialogContent>
    </Dialog>
  )
}
