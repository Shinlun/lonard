import Pagination from '@lonestone/ui/components/layout/Pagination'
import { Users } from '@lonestone/ui/icons'
import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useGetMembersStats, useSearchMembers } from '@/queries/members'
import MemberCard from './member-card'
import MemberCardSkeleton from './member-card-skeleton'
import MemberStats from './member-stats'

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_MEMBERS || '10')

export default function MembersPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'members-page' })

  const [searchParams, setSearchParams] = useSearchParams()

  const search = useMemo(() => searchParams.get('search'), [searchParams])
  const currentPage = useMemo(() => Number.parseInt(searchParams.get('page') || '1'), [searchParams])
  const offset = useMemo(() => (currentPage - 1) * PAGE_SIZE, [currentPage])

  const { data: members, isLoading: isLoadingMembers, isError: isErrorMembers } = useSearchMembers(search ?? '', offset, PAGE_SIZE)
  const { data: stats, isLoading: isLoadingStats, isError: isErrorStats } = useGetMembersStats()

  const totalPages = useMemo(() => {
    if (!members?.meta)
      return 0
    return Math.ceil(members.meta.itemCount / PAGE_SIZE)
  }, [members])

  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams)
    newParams.set('page', newPage.toString())
    setSearchParams(newParams)
  }

  useEffect(() => {
    if (isErrorMembers) {
      toast.error(t('error-members'))
    }
  }, [isErrorMembers, t])

  useEffect(() => {
    if (isErrorStats) {
      toast.error(t('error-stats'))
    }
  }, [isErrorStats, t])

  return (
    <div className="space-y-4">
      <h2 className="flex gap-2 text-xl font-bold">
        <Users />
        {t('title')}
      </h2>
      {stats && <MemberStats stats={stats} />}
      <div className="inline-flex flex-wrap gap-4 items-center justify-center w-full">
        {isLoadingMembers && (
          <>
            {Array.from({ length: 12 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <MemberCardSkeleton key={index} />
            ))}
          </>
        )}
        {!isLoadingMembers && members?.data.map(member => (
          <MemberCard key={member.id} member={member} />
        ))}
      </div>
      {totalPages > 1
        && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            nextLabel={t('next')}
            previousLabel={t('previous')}
          />
        )}
    </div>
  )
}
