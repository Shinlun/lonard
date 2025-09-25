import type { CreateRelationSchema, MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { RelationTypeSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useCreateRelation } from '@/queries/relations'
import MemberAutocomplete from '../../components/member-autocomplete'

interface MemberCreateRelationFormProps extends DialogProps {
  member: MemberSchema
  relationType: RelationTypeSchema | 'child'
  onOpenChange: (open: boolean) => void
}

export default function MemberCreateRelationForm({ member, onOpenChange, relationType, ...props }: MemberCreateRelationFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-family-infos-edit-form' })

  const form = useForm<Pick<CreateRelationSchema, 'type' | 'startedAt' | 'endedAt' | 'member1Id' | 'member2Id'>>({
    defaultValues: {
      type: relationType === 'child' ? RelationTypeSchema.PARENT : relationType,
      member1Id: relationType === RelationTypeSchema.PARENT ? undefined : member.id,
      member2Id: relationType === RelationTypeSchema.PARENT ? member.id : undefined,
    },
  })

  const KEY = relationType === RelationTypeSchema.PARENT ? 'member1Id' : 'member2Id'

  const { mutate: createRelation, isPending, isSuccess, isError, error } = useCreateRelation(member.id)

  const handleSubmit = async (data: CreateRelationSchema) => {
    await createRelation(data)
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

        <MemberAutocomplete
          excludedIds={currentRelationMemberIds}
          onSelect={(value) => {
            if (!value)
              return

            form.setValue(KEY, value.id)
          }}
        />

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
