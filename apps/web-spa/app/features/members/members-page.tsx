import { ButtonInput } from '@lonestone/ui/components/layout/inputs/ButtonInput'
import Pagination from '@lonestone/ui/components/layout/Pagination'
import { Search, Users } from '@lonestone/ui/icons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import useDebounce from '@/hooks/useDebounce'
import { useGetMembersStats, useSearchMembers } from '@/queries/members'
import MemberCard from './member-card/member-card'
import MemberCardSkeleton from './member-card/member-card-skeleton'
import MembersStats from './members-stats/members-stats'

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_MEMBERS || '10')

export default function MembersPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'members-page' })

  const [searchParams, setSearchParams] = useSearchParams()

  const search = useMemo(() => searchParams.get('search'), [searchParams])
  const currentPage = useMemo(() => Number.parseInt(searchParams.get('page') || '1'), [searchParams])
  const offset = useMemo(() => (currentPage - 1) * PAGE_SIZE, [currentPage])

  const { data: members, isLoading: isLoadingMembers, isError: isErrorMembers } = useSearchMembers(search ?? '', offset, PAGE_SIZE)
  // const { data: stats, isError: isErrorStats } = useGetMembersStats()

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

  const [searchValue, setSearchValue] = useState('')
  const debouncedSearchValue = useDebounce(searchValue, 500)

  const handleSearch = useCallback(() => {
    const newParams = new URLSearchParams(searchParams)
    if (searchValue) {
      newParams.set('search', searchValue)
    }
    else {
      newParams.delete('search')
    }
    setSearchParams(newParams)
  }, [searchParams, searchValue, setSearchParams])

  useEffect(() => {
    handleSearch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchValue])

  useEffect(() => {
    if (isErrorMembers) {
      toast.error(t('error-members'))
    }
  }, [isErrorMembers, t])

  // useEffect(() => {
  //   if (isErrorStats) {
  //     toast.error(t('error-stats'))
  //   }
  // }, [isErrorStats, t])

  return (
    <div className="space-y-4">
      <h2 className="flex gap-2 text-xl font-bold">
        <Users />
        {t('title')}
      </h2>
      {/* {stats && <MembersStats stats={stats} />} */}
      <div className="flex flex-col gap-4 justify-center w-fit m-auto">
        <div className="max-w-164 min-w-80">
          <ButtonInput buttonIcon={Search} handleButtonClick={handleSearch} value={searchValue} onChange={e => setSearchValue(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {isLoadingMembers && (
            <>
              {Array.from({ length: 12 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key
                <MemberCardSkeleton key={index} />
              ))}
            </>
          )}
          {!isLoadingMembers && members?.data.map(member => (
            <Link key={member.id} to={`/members/${member.id}`}>
              <MemberCard member={member} className="hover:outline hover:outline-muted-foreground/40" />
            </Link>
          ))}
        </div>
      </div>
      {totalPages > 1
        && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            nextLabel={t('next')}
            previousLabel={t('previous')}
            className="mt-4"
          />
        )}
    </div>
  )
}
