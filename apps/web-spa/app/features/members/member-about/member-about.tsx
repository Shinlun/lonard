import type { MemberLightSchema, MemberSchema } from '@lonestone/openapi-generator'
import { MemberGenderSchema } from '@lonestone/openapi-generator'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { BookOpenText, Cake, Pencil, Phone, Plus, UsersRound } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { differenceInYears, isToday } from 'date-fns'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import useCanEditMember from '@/hooks/useCanEditMember'
import { formatDate } from '@/utils/date'
import MemberContactInfosEditForm from './member-contact-infos-edit-form'
import MemberGeneralInfosEditForm from './member-general-infos-edit-form'

interface MemberAboutProps {
  member: MemberSchema
  className?: string
}

function InfoItem({ label, value, className }: { label: string, value: React.ReactNode, className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-2 max-w-180 mb-2 last:mb-0', className)}>
      <span className="text-muted-foreground">
        {label}
        {' '}
        :
      </span>
      <span>{value}</span>
    </div>
  )
}

function AvatarLink({ relation }: { relation: MemberLightSchema }) {
  return (
    <Link to={`/members/${relation.id}`}>
      <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-primary">
        <Avatar className="h-14 w-14">
          <AvatarImage src={relation.avatar} />
          <AvatarFallback className="text-foreground">
            {relation.firstName.charAt(0)}
            {relation.lastName.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <span className="text-xs">
          {relation.firstName}
        </span>
      </div>
    </Link>
  )
}

function RelationsItem({ label, relations }: { label: string, relations: MemberLightSchema[] }) {
  return (
    <InfoItem
      label={label}
      value={(
        <div className="flex gap-4">
          {relations.map(relation => (
            <AvatarLink key={relation.id} relation={relation} />
          ))}
        </div>
      )}
      className="items-center"
    />
  )
}

function Section({ title, children, className, icon, editable, onEdit }: { title: string, children?: React.ReactNode, className?: string, icon?: React.ReactNode, editable?: boolean, onEdit?: () => void }) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-about' })

  return (
    <div className={cn(
      'flex flex-col gap-2',
      className,
    )}
    >
      <span className="flex items-center gap-4">
        <h2 className="text-lg text-foreground flex items-center gap-2">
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

  const { isManager } = useCanEditMember(member)

  const hasGeneralInfos = member.birthName || member.birthDate || member.deathDate
  const hasContactInfos = member.email || member.phoneNumber || member.address || member.city || member.zip || member.country
  const hasAddress = member.address || member.city || member.zip || member.country
  const hasFamily = member.parents?.length || member.spouse || member.partner || member.children?.length || member.siblings?.length

  const [displayGeneralInfosEditForm, setDisplayGeneralInfosEditForm] = useState(false)
  const [displayContactInfosEditForm, setDisplayContactInfosEditForm] = useState(false)
  const [displayFamilyEditForm, setDisplayFamilyEditForm] = useState(false)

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

  return (
    <div className={cn('flex flex-col gap-16', className)}>
      {(hasGeneralInfos || isManager) && (
        <Section title={t('infos')} icon={<BookOpenText className="w-4 h-4" />} editable={isManager} onEdit={() => setDisplayGeneralInfosEditForm(true)}>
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
                  {!member.deathDate && age && (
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
                    && age
                    && (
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
          <Section title={t('family')} icon={<UsersRound className="w-4 h-4" />} editable={isManager}>
            {!hasFamily && (
              <Button variant="outline" className="w-fit" onClick={() => setDisplayFamilyEditForm(true)}>
                <Plus className="w-4 h-4" />
                {t('add-infos')}
              </Button>
            )}
            {member.parents?.length && (
              <RelationsItem
                label={t('parents')}
                relations={member.parents}
              />
            )}

            {member.spouse && (
              <RelationsItem
                label={t('spouse', { context: member.spouse.gender === MemberGenderSchema.FEMALE ? 'female' : 'male' })}
                relations={[member.spouse]}
              />
            )}

            {member.partner && (
              <RelationsItem
                label={t('partner', { context: member.partner.gender === MemberGenderSchema.FEMALE ? 'female' : 'male' })}
                relations={[member.partner]}
              />
            )}

            {member.children?.length && (
              <RelationsItem
                label={t('children')}
                relations={member.children}
              />
            )}

            {member.siblings?.length && (
              <RelationsItem
                label={t('siblings')}
                relations={member.siblings}
              />
            )}
          </Section>
        )}

      {displayGeneralInfosEditForm && (
        <MemberGeneralInfosEditForm member={member} onOpenChange={setDisplayGeneralInfosEditForm} open={displayGeneralInfosEditForm} />
      )}

      {displayContactInfosEditForm && (
        <MemberContactInfosEditForm member={member} onOpenChange={setDisplayContactInfosEditForm} open={displayContactInfosEditForm} />
      )}
    </div>
  )
}
