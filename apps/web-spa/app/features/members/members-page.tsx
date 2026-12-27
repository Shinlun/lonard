import type { MemberSchema } from '@lonestone/openapi-generator'
import { ButtonInput } from '@lonestone/ui/components/layout/inputs/ButtonInput'
import Pagination from '@lonestone/ui/components/layout/Pagination'
import { Button } from '@lonestone/ui/components/primitives/button'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Plus, Search, Users } from '@lonestone/ui/icons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useTour } from '@/features/onboarding/hooks/use-tour'
import { TOUR_STEPS } from '@/features/onboarding/utils/tours'
import useDebounce from '@/hooks/useDebounce'
import { useSearchMembers } from '@/queries/members'
import MemberCreateForm from './forms/member-create-form'
import MemberCard from './member-card/member-card'
import MemberCardSkeleton from './member-card/member-card-skeleton'

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_MEMBERS ?? '10')

export default function MembersPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'members-page' })

  const [searchParams, setSearchParams] = useSearchParams()

  const search = useMemo(() => searchParams.get('search'), [searchParams])
  const currentPage = useMemo(() => Number.parseInt(searchParams.get('page') || '1'), [searchParams])
  const offset = useMemo(() => (currentPage - 1) * PAGE_SIZE, [currentPage])

  const { data: members, isLoading: isLoadingMembers, isError: isErrorMembers } = useSearchMembers(search ?? '', offset, PAGE_SIZE)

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
    newParams.delete('page')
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

  const defaultDisplayCreateMemberForm = useMemo(() => searchParams.get('create'), [searchParams])
  const [displayCreateMemberForm, setDisplayCreateMemberForm] = useState(defaultDisplayCreateMemberForm === 'true')
  const navigate = useNavigate()

  useEffect(() => {
    const newParams = new URLSearchParams(searchParams)
    newParams.delete('create')
    setSearchParams(newParams)
  }, [searchParams, setSearchParams])

  useTour('members', TOUR_STEPS.members, { isReady: !isLoadingMembers })

  const handleCreateMember = (member: MemberSchema) => {
    navigate(`/members/${member.id}`)
  }

  return (
    <div className="space-y-4">
      <h2 className="flex gap-2 text-xl font-bold mb-4">
        <Users />
        {t('title')}
      </h2>

      <div className="flex flex-col gap-4 justify-center w-fit m-auto">
        <div className="w-80 lg:w-164 xl:w-248 2xl:w-336 flex flex-col lg:flex-row gap-4 justify-between">
          <div data-tour="members-search" className="max-w-164 min-w-80 flex-1">
            <ButtonInput
              buttonIcon={Search}
              handleButtonClick={handleSearch}
              value={searchValue}
              onChange={e => setSearchValue(e.target.value)}
              placeholder={t('search-placeholder')}
            />
          </div>

          <Button data-tour="members-create" variant="outline" onClick={() => setDisplayCreateMemberForm(true)}>
            <Plus />
            {t('create-member')}
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {isLoadingMembers && (
            <>
              {Array.from({ length: 12 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key
                <MemberCardSkeleton key={index} />
              ))}
            </>
          )}
          {!isLoadingMembers && (members?.data.length || 0) > 0 && members?.data.map(member => (
            <Link key={member.id} to={`/members/${member.id}`}>
              <MemberCard member={member} className="hover:outline hover:outline-muted-foreground/40" />
            </Link>
          ))}
          {!isLoadingMembers && members?.data.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t('no-members', { search: searchValue })}
            </p>
          )}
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
      {displayCreateMemberForm && (
        <MemberCreateForm
          open={displayCreateMemberForm}
          onOpenChange={setDisplayCreateMemberForm}
          onMemberCreate={handleCreateMember}
        />
      )}
    </div>
  )
}
