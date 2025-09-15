import type { MemberStatsSchema } from '@lonestone/openapi-generator'
import { Cake } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import { useColors } from '@/hooks/useColors'

interface MemberStatsProps {
  stats: MemberStatsSchema
}

export default function MemberStats({ stats }: MemberStatsProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'members-stats' })
  const generationsColors = useColors(stats.generationsCount)

  return (
    <div className="flex gap-8 w-full items-center justify-center">
      <div className="flex items-center gap-2">
        <p className="text-4xl text-primary font-bold">
          {stats.membersCount}
        </p>
        <p className="text-sm text-muted-foreground">
          {' '}
          {t('members')}
        </p>
      </div>

      <div className="flex gap-2">
        <p className="text-4xl text-primary font-bold">
          {stats.generationsCount}
        </p>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {' '}
            {t('generations')}
          </p>
          <div className="flex gap-2">
            {generationsColors.map(color => (
              <div key={color} style={{ backgroundColor: color }} className="w-2 h-2 rounded-full grid place-items-center text-xs" />
            ))}
          </div>
        </div>
      </div>

      {stats.oldestMember && stats.youngestMember && (
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <p className="text-lg text-primary font-bold">

              {new Date(stats.oldestMember.birthDate).getFullYear()}
            </p>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Cake className="w-3 h-3" />
              {' '}
              {stats.oldestMember.name}
            </p>
          </div>

          <div className="flex items-center gap-2 ml-3">
            <p className="text-lg text-primary font-bold">
              {new Date(stats.youngestMember.birthDate).getFullYear()}
            </p>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Cake className="w-3 h-3" />
              {' '}
              {stats.youngestMember.name}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
