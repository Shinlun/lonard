import type { MemberSchema } from '@lonestone/openapi-generator'
import { MemberGenderSchema } from '@lonestone/openapi-generator'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { cn } from '@lonestone/ui/lib/utils'
import { differenceInYears } from 'date-fns'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/utils/date'

interface MemberAboutProps {
  member: MemberSchema
  className?: string
}

function InfoItem({ label, value }: { label: string, value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <span className="text-foreground">
        {label}
        {' '}
        :
      </span>
      <span>{value}</span>
    </div>
  )
}

function Section({ title, children, className }: { title: string, children: React.ReactNode, className?: string }) {
  return (
    <div className={cn(
      'flex flex-col gap-2',
      className,
    )}
    >
      <h2 className="text-sm text-muted-foreground my-2">{title}</h2>
      {children}
    </div>
  )
}

export default function MemberAbout({ member, className }: MemberAboutProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'member-about' })

  const hasGeneralInfos = member.maidenName || member.birthDate || member.deathDate
  const hasContactInfos = member.authUser?.email || member.phoneNumber || member.address || member.city || member.zip || member.country
  const hasAddress = member.address || member.city || member.zip || member.country

  const age = useMemo(() => {
    if (member.deathDate && member.birthDate) {
      return differenceInYears(new Date(member.deathDate), new Date(member.birthDate))
    }
    if (member.birthDate) {
      return differenceInYears(Date.now(), new Date(member.birthDate))
    }

    return undefined
  }, [member.birthDate, member.deathDate])

  return (
    <div className="flex flex-col gap-4">
      <div className={cn('flex gap-8', className)}>
        {hasGeneralInfos && (
          <Section title={t('infos')}>
            {member.birthDate && (
              <InfoItem
                label={t('birthday', { context: member.gender === MemberGenderSchema.FEMALE ? 'female' : 'male' })}
                value={(
                  <span className="flex items-center gap-2">
                    {formatDate(new Date(member.birthDate), i18n.language)}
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

            {member.maidenName && (
              <InfoItem label={t('maiden-name')} value={member.maidenName} />
            )}
          </Section>
        )}

        {hasGeneralInfos && hasContactInfos && <Separator orientation="vertical" />}

        {hasContactInfos && (
          <Section title={t('contact')}>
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

            {member.authUser?.email && (
              <InfoItem
                label={t('email')}
                value={(
                  <a href={`mailto:${member.authUser.email}`} className="hover:underline text-primary">{member.authUser.email}</a>
                )}
              />
            )}
          </Section>
        )}
      </div>

      <Separator />

      <Section title={t('family')}>
      </Section>
    </div>
  )
}
