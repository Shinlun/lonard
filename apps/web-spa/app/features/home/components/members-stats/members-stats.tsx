import type { CardProps } from '@lonestone/ui/components/primitives/card'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Card, CardContent, CardHeader, CardTitle } from '@lonestone/ui/components/primitives/card'
import { ChartPie, Network, Plus, Users } from '@lonestone/ui/icons'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useColor } from '@/hooks/useColors'
import { useGetMembersStats } from '@/queries/members'
import MembersStatsLink from './members-stats-link'
import MembersStatsSkeleton from './members-stats-skeleton'

interface MembersStatsProps extends CardProps {}

function formatBirthYear(birthDate: string): string {
  return String(new Date(birthDate).getFullYear())
}

function getGenderEmoji(gender?: string): string {
  return gender === 'FEMALE' ? '👵' : '👴'
}

export default function MembersStats({ ...props }: MembersStatsProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'members-stats' })
  const { data: stats, isLoading: isLoadingMembersStats } = useGetMembersStats()
  const navigate = useNavigate()

  const genealogyLink = stats?.oldestMember ? `/genealogy?rootId=${stats.oldestMember.id}` : '/genealogy'

  const colors = [useColor(1), useColor(12)]

  if (!stats && !isLoadingMembersStats) {
    return null
  }

  return (
    <Card {...props}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ChartPie className="size-4" />
          {t('title')}
        </CardTitle>
      </CardHeader>

      <CardContent className="h-full">
        {isLoadingMembersStats
          ? (
              <MembersStatsSkeleton className="flex-1" />
            )
          : (
              <div className="flex flex-col justify-between gap-6 h-full">
                <div className="grid grid-cols-2 gap-6 flex-1">
                  <MembersStatsLink to="/members" count={stats!.membersCount} title={t('members')} color={colors[0]} icon={Users} />
                  <MembersStatsLink to={genealogyLink} count={stats!.generationsCount} title={t('generations')} color={colors[1]} icon={Network} />
                </div>

                <div className="flex justify-between mt-2">
                  {stats!.oldestMember && stats!.youngestMember && (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-col items-start px-3">
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-base">{getGenderEmoji(stats!.oldestMember.gender)}</span>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                            {stats!.oldestMember.name}
                            {' '}
                            <span className="text-primary">{formatBirthYear(stats!.oldestMember.birthDate)}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-start px-3">
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-base">👶</span>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground text-ce">
                            {stats!.youngestMember.name}
                            {' '}
                            <span className="text-primary">{formatBirthYear(stats!.youngestMember.birthDate)}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  <Button variant="outline" className="ml-auto self-end" onClick={() => navigate('/members?create=true')}>
                    <Plus />
                    {t('add-member')}
                  </Button>
                </div>
              </div>
            )}
      </CardContent>
    </Card>
  )
}
