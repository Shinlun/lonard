import type { MemberLightSchema, MemberRelationSchema, MemberSchema } from '@lonestone/openapi-generator'
import { MemberGenderSchema, RelationTypeSchema } from '@lonestone/openapi-generator'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { ArrowLeftRight, BookOpenText, Cake, KeyRound, OctagonAlert, Pencil, Phone, Plus, Trash, UsersRound, X } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { differenceInYears, isToday } from 'date-fns'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import useCanEditMember from '@/hooks/useCanEditMember'
import { genderColors } from '@/hooks/useColors'
import { useDeleteRelation } from '@/queries/relations'
import { formatDate } from '@/utils/date'
import MemberRelationPlaceholder from '../components/member-relation-placeholder'
import MemberAddAccountForm from './forms/member-add-account-form'
import MemberContactInfosEditForm from './forms/member-contact-infos-edit-form'
import MemberCreateRelationForm from './forms/member-create-relation-form'
import MemberDeleteForm from './forms/member-delete-form'
import MemberEditRelationForm from './forms/member-edit-relation-form'
import MemberGeneralInfosEditForm from './forms/member-general-infos-edit-form'
import MemberTransferManagementForm from './forms/member-transfer-management-form'

interface MemberAboutProps {
  member: MemberSchema
  className?: string
}

function InfoItem({ label, value, className }: { label: string, value: React.ReactNode, className?: string }) {
  return (
    <div className={cn('grid grid-cols-[1fr_2fr] md:grid-cols-2 gap-2 max-w-180 mb-2 last:mb-0', className)}>
      <span className="text-muted-foreground">
        {label}
        {' '}
        :
      </span>
      <span>{value}</span>
    </div>
  )
}

function AvatarLink({ relation, isPast }: { relation: MemberLightSchema, isPast?: boolean }) {
  return (
    <Link to={`/members/${relation.id}`}>
      <div className={cn('flex w-14 flex-col items-center gap-2 text-muted-foreground hover:text-primary', isPast && 'opacity-60')}>
        <Avatar
          className={cn(
            'h-14 w-14',
            isPast ? 'border border-dashed border-muted-foreground' : `border border-${genderColors[relation.gender]}`,
          )}
        >
          <AvatarImage src={relation.avatar} />
          <AvatarFallback className="text-foreground">
            {relation.firstName.charAt(0)}
            {relation.lastName.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <span className="w-full text-center text-xs break-words">
          {relation.firstName}
        </span>
      </div>
    </Link>
  )
}

function RelationsItem({
  label,
  relations,
  children,
  onDelete,
  onEdit,
  isPast,
}: {
  label: string
  relations: MemberRelationSchema[]
  children?: React.ReactNode
  onDelete?: (relationId: string) => void
  onEdit?: (relation: MemberRelationSchema) => void
  isPast?: boolean
}) {
  return (
    <InfoItem
      label={label}
      value={(
        <div className="flex gap-4">
          {relations.length > 0 && (
            <div className="flex gap-4 overflow-x-auto p-2 -m-2">
              {relations.map(relation => (
                <div key={relation.id} className="relative">
                  <AvatarLink relation={relation.member} isPast={isPast} />
                  {onEdit && (
                    <Button
                      variant="ghost"
                      className={
                        cn(
                          'absolute -top-2 -left-2 w-6 h-6',
                          'bg-background border border-muted-foreground rounded-full',
                          'hover:bg-primary hover:text-primary-foreground',
                        )
                      }
                      size="icon"
                      onClick={() => onEdit(relation)}
                    >
                      <Pencil className="!w-3 !h-3" />
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      variant="ghost"
                      className={
                        cn(
                          'absolute -top-2 -right-2 w-6 h-6',
                          'bg-background border border-muted-foreground rounded-full',
                          // 'hover:text-destructive-foreground hover:border-destructive-foreground',
                          'hover:bg-destructive-foreground',
                        )
                      }
                      size="icon"
                      onClick={() => onDelete(relation.id)}
                    >
                      <X className="!w-3 !h-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
          {children}
        </div>
      )}
      className="items-center max-w-none grid-cols-[1fr_minmax(0,2fr)] md:grid-cols-[min(calc(50%-0.25rem),22.25rem)_minmax(0,1fr)]"
    />
  )
}

function Section({ title, children, className, icon, editable, onEdit, tour }: { title: string, children?: React.ReactNode, className?: string, icon?: React.ReactNode, editable?: boolean, onEdit?: () => void, tour?: string }) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-about' })

  return (
    <div
      data-tour={tour}
      className={cn(
        'flex flex-col gap-2 text-foreground',
        className,
      )}
    >
      <span className="flex items-center gap-4">
        <h2 className="text-lg flex items-center gap-2">
          {icon && (
            <>{ icon }</>
          )}
          {title}
        </h2>
        {editable && (
          <Button variant="ghost" className="text-xs text-muted-foreground hover:bg-transparent hover:text-primary" size="sm" onClick={onEdit}>
            <span className="flex items-center gap-2">
              {t('edit')}
              <Pencil className="!w-3 !h-3" />
            </span>
          </Button>
        )}
      </span>
      <Separator className="mb-4" />
      {children}
    </div>
  )
}

export default function MemberAbout({ member, className }: MemberAboutProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'member-about' })

  const { isManager, isMe } = useCanEditMember(member)

  const hasGeneralInfos = member.birthName || member.birthDate || member.deathDate
  const hasContactInfos = member.email || member.phoneNumber || member.address || member.city || member.zip || member.country
  const hasAddress = member.address || member.city || member.zip || member.country
  const parents = member.parents
  const spouse = member.spouse
  const partner = member.partner
  const children = member.children
  const siblings = member.siblings

  const pastPartners = useMemo(
    () => (member.partners ?? []).filter(relation => relation.endedAt !== null),
    [member.partners],
  )

  const hasFamily = member.parents?.length || member.spouse || member.partner || pastPartners.length || member.children?.length || member.siblings?.length

  const [displayGeneralInfosEditForm, setDisplayGeneralInfosEditForm] = useState(false)
  const [displayContactInfosEditForm, setDisplayContactInfosEditForm] = useState(false)
  const [displayFamilyEditForm, setDisplayFamilyEditForm] = useState(false)
  const [displayAddAccountForm, setDisplayAddAccountForm] = useState(false)
  const [displayTransferManagementForm, setDisplayTransferManagementForm] = useState(false)
  const [displayDeleteMemberForm, setDisplayDeleteMemberForm] = useState(false)

  const [relationType, setRelationType] = useState<RelationTypeSchema | 'child' | null>(null)
  const addRelation = useCallback((relationType: RelationTypeSchema | 'child') => {
    setRelationType(relationType)
    setDisplayFamilyEditForm(true)
  }, [])

  const [editingRelation, setEditingRelation] = useState<{ relation: MemberRelationSchema, title: string } | null>(null)

  const age = useMemo(() => {
    if (member.deathDate && member.birthDate) {
      return differenceInYears(new Date(member.deathDate), new Date(member.birthDate))
    }
    if (member.birthDate) {
      return differenceInYears(Date.now(), new Date(member.birthDate))
    }

    return undefined
  }, [member.birthDate, member.deathDate])

  const isBirthday = useMemo(() => {
    return member.birthDate && isToday(member.birthDate)
  }, [member.birthDate])

  const { mutate: deleteRelation } = useDeleteRelation()
  const onDeleteRelation = useCallback(async (relationId: string) => {
    await deleteRelation(relationId)
  }, [deleteRelation])

  return (
    <div className={cn('flex flex-col gap-16', className)}>
      {(hasGeneralInfos || isManager) && (
        <Section tour="profile-infos" title={t('infos')} icon={<BookOpenText className="w-4 h-4" />} editable={isManager} onEdit={() => setDisplayGeneralInfosEditForm(true)}>
          {!hasGeneralInfos && (
            <Button variant="outline"className="w-fit" onClick={() => setDisplayGeneralInfosEditForm(true)}>
              <Plus className="w-4 h-4" />
              {t('add-infos')}
            </Button>
          )}
          {member.birthDate && (
            <InfoItem
              label={t('birthday', { context: member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male' })}
              value={(
                <span className="flex items-center gap-2">
                  {formatDate(new Date(member.birthDate), i18n.language)}
                  {isBirthday && <Cake className="w-4 h-4" />}
                  {!member.deathDate && age !== undefined && age > 0 && (
                    <span className="text-xs text-muted-foreground">
                      (
                      {t('age', { age, context: age === 1 ? 'one' : age < 5 ? 'some' : 'many' })}
                      )
                    </span>
                  )}
                </span>
              )}
            />
          )}

          {member.deathDate && (
            <InfoItem
              label={t('deathday', { context: member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male' })}
              value={(
                <span className="flex items-center gap-2">
                  {formatDate(new Date(member.deathDate), i18n.language)}
                  {member.birthDate
                    && typeof age === 'number'
                    && (
                      <span className="text-xs text-muted-foreground">
                        (
                        {t('age', { age, context: age <= 1 ? 'one' : age < 5 ? 'some' : 'many' })}
                        )
                      </span>
                    )}
                </span>
              )}
            />
          )}

          {member.birthName && (
            <InfoItem label={t('birth-name')} value={member.birthName} />
          )}
        </Section>
      )}

      {(hasContactInfos || isManager) && (
        <Section title={t('contact')} icon={<Phone className="w-4 h-4" />} editable={isManager} onEdit={() => setDisplayContactInfosEditForm(true)}>
          {!hasContactInfos && (
            <Button variant="outline" className="w-fit" onClick={() => setDisplayContactInfosEditForm(true)}>
              <Plus className="w-4 h-4" />
              {t('add-infos')}
            </Button>
          )}
          {hasAddress && (
            <InfoItem
              label={t('address')}
              value={(
                <div className="flex flex-col gap-0">
                  <span>{member.address}</span>
                  <span>
                    {member.zip}
                    {' '}
                    {member.city}
                  </span>
                  <span><strong>{member.country}</strong></span>
                </div>
              )}
            />
          )}

          {member.phoneNumber && (
            <InfoItem
              label={t('phone-number')}
              value={(
                <a href={`tel:${member.phoneNumber}`} className="hover:underline text-primary">{member.phoneNumber}</a>
              )}
            />
          )}

          {member.email && (
            <InfoItem
              label={t('email')}
              value={(
                <a href={`mailto:${member.email}`} className="hover:underline text-primary">{member.email}</a>
              )}
            />
          )}
        </Section>
      )}
      {(hasFamily || isManager)
        && (
          <Section tour="profile-family" title={t('family')} icon={<UsersRound className="w-4 h-4" />}>
            {(parents?.length || isManager) && (
              <RelationsItem
                label={t('parents')}
                relations={parents ?? []}
                onDelete={isManager ? onDeleteRelation : undefined}
              >
                {isManager && <MemberRelationPlaceholder onClick={() => addRelation(RelationTypeSchema.PARENT)} />}
              </RelationsItem>
            )}

            {(spouse || (isManager && !partner)) && (
              <RelationsItem
                label={t('spouse', {
                  context: spouse
                    ? spouse.member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male'
                    : 'neutral',
                })}
                relations={spouse ? [spouse] : []}
                onDelete={isManager ? onDeleteRelation : undefined}
                onEdit={isManager
                  ? relation => setEditingRelation({
                    relation,
                    title: t('spouse', {
                      context: relation.member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male',
                    }),
                  })
                  : undefined}
              >
                {isManager && <MemberRelationPlaceholder onClick={() => addRelation(RelationTypeSchema.SPOUSE)} />}
              </RelationsItem>
            )}

            {(partner || (isManager && !spouse)) && (
              <RelationsItem
                label={t('partner', {
                  context: partner
                    ? partner.member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male'
                    : 'neutral',
                })}
                relations={partner ? [partner] : []}
                onDelete={isManager ? onDeleteRelation : undefined}
                onEdit={isManager
                  ? relation => setEditingRelation({
                    relation,
                    title: t('partner', {
                      context: relation.member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male',
                    }),
                  })
                  : undefined}
              >
                {isManager && <MemberRelationPlaceholder onClick={() => addRelation(RelationTypeSchema.PARTNER)} />}
              </RelationsItem>
            )}

            {pastPartners.length > 0 && (
              <RelationsItem
                label={t('past-relationships')}
                relations={pastPartners}
                isPast
                onDelete={isManager ? onDeleteRelation : undefined}
                onEdit={isManager
                  ? relation => setEditingRelation({
                    relation,
                    title: t('past-relationships'),
                  })
                  : undefined}
              />
            )}

            {(children?.length || isManager) && (
              <RelationsItem
                label={t('children')}
                relations={children ?? []}
                onDelete={isManager ? onDeleteRelation : undefined}
              >
                {isManager && <MemberRelationPlaceholder onClick={() => addRelation('child')} />}
              </RelationsItem>
            )}

            {siblings?.length && (
              <RelationsItem
                label={t('siblings')}
                relations={siblings}
              />
            )}
          </Section>
        )}

      {isManager && (
        <Section title={t('danger-zone')} icon={<OctagonAlert className="w-4 h-4" />} className="text-destructive">
          {!member.authUser && (
            <>
              <div className="flex gap-4 justify-between items-center text-foreground p-4 border border-primary rounded-md mb-2">
                <div className="flex flex-col gap-1">
                  <h3>{t('add-account-title')}</h3>
                  <p className="text-sm text-muted-foreground">{t('add-account-description', { name: member.firstName })}</p>
                </div>
                <Button variant="default" className="w-fit" onClick={() => setDisplayAddAccountForm(true)}>
                  <KeyRound className="w-4 h-4" />
                  {t('add-account-button')}
                </Button>
              </div>
              <div className="flex gap-4 justify-between items-center text-foreground p-4 border border-orange-300 rounded-md mb-2">
                <div className="flex flex-col gap-1">
                  <h3>{t('transfer-management-title')}</h3>
                  <p className="text-sm text-muted-foreground">{t('transfer-management-description', { name: member.firstName })}</p>
                </div>
                <Button variant="default" className="w-fit bg-orange-300 hover:bg-orange-200" onClick={() => setDisplayTransferManagementForm(true)}>
                  <ArrowLeftRight className="w-4 h-4" />
                  {t('transfer-management-button')}
                </Button>
              </div>
            </>
          )}
          <div className="flex gap-4 justify-between items-center text-foreground p-4 border border-destructive-foreground rounded-md">
            <div className="flex flex-col gap-1">
              <h3>{t('delete-member-title', { context: isMe ? 'me' : 'other' })}</h3>
              <p className="text-sm text-muted-foreground">
                {t('delete-member-description', {
                  context: isMe ? 'me' : 'other',
                  name: member.firstName,
                })}
              </p>
            </div>
            <Button variant="destructive" className="w-fit" onClick={() => setDisplayDeleteMemberForm(true)}>
              <Trash className="w-4 h-4" />
              {t('delete-member-button', { context: isMe ? 'me' : 'other' })}
            </Button>
          </div>
        </Section>
      )}

      {displayGeneralInfosEditForm && (
        <MemberGeneralInfosEditForm member={member} onOpenChange={setDisplayGeneralInfosEditForm} open={displayGeneralInfosEditForm} />
      )}

      {displayContactInfosEditForm && (
        <MemberContactInfosEditForm member={member} onOpenChange={setDisplayContactInfosEditForm} open={displayContactInfosEditForm} />
      )}

      {displayFamilyEditForm && relationType && (
        <MemberCreateRelationForm member={member} relationType={relationType} onOpenChange={setDisplayFamilyEditForm} open={displayFamilyEditForm} />
      )}

      {editingRelation && (
        <MemberEditRelationForm
          relation={editingRelation.relation}
          title={editingRelation.title}
          open={!!editingRelation}
          onOpenChange={(open) => {
            if (!open)
              setEditingRelation(null)
          }}
        />
      )}

      {displayAddAccountForm && (
        <MemberAddAccountForm member={member} onOpenChange={setDisplayAddAccountForm} open={displayAddAccountForm} />
      )}

      {displayTransferManagementForm && (
        <MemberTransferManagementForm member={member} onOpenChange={setDisplayTransferManagementForm} open={displayTransferManagementForm} />
      )}

      {displayDeleteMemberForm && (
        <MemberDeleteForm member={member} onOpenChange={setDisplayDeleteMemberForm} open={displayDeleteMemberForm} />
      )}
    </div>
  )
}
