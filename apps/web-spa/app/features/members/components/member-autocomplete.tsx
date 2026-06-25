import type { MemberSchema } from '@lonestone/openapi-generator'
import { Combobox } from '@lonestone/ui/components/layout/Combobox'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useDebounce from '@/hooks/useDebounce'
import { useSearchMembers } from '@/queries/members'

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_AUTOCOMPLETE_SEARCH_RESULTS ?? '10')

interface MemberAutocompleteProps {
  excludedIds?: string[]
  onSelect?: (member: MemberSchema | undefined) => void
  defaultSelectedMember?: {
    id: string
    label: string
  }
  onlyWithAccount?: boolean
}

export default function MemberAutocomplete({ excludedIds, onSelect, defaultSelectedMember, onlyWithAccount }: MemberAutocompleteProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-autocomplete' })

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 500)
  const { data: members, isLoading: isLoadingMembers } = useSearchMembers(debouncedSearch ?? '', 0, PAGE_SIZE, onlyWithAccount)

  const items = useMemo(() => {
    const mappedItems = members?.data.filter(member => !excludedIds?.includes(member.id)).map(member => ({
      value: member.id,
      label: `${member.firstName} ${member.lastName} ${member.birthName || ''} ${member.nickname || ''}`,
      displayLabel: `${member.firstName} ${member.lastName}`,
      component: (
        <div className="flex gap-2 items-center">
          <Avatar>
            <AvatarImage src={member.avatar} />
            <AvatarFallback>
              {member.firstName.charAt(0)}
              {member.lastName.charAt(0)}
            </AvatarFallback>
          </Avatar>
          {member.firstName}
          {' '}
          {member.lastName}
        </div>
      ),
    })) ?? []

    if (!defaultSelectedMember || mappedItems.some(item => item.value === defaultSelectedMember.id)) {
      return mappedItems
    }

    return [
      {
        value: defaultSelectedMember.id,
        label: defaultSelectedMember.label,
        displayLabel: defaultSelectedMember.label,
      },
      ...mappedItems,
    ]
  }, [members, excludedIds, defaultSelectedMember])

  const [selectedMemberId, setSelectedMemberId] = useState<string | undefined>(defaultSelectedMember?.id)
  const selectedValue = selectedMemberId ?? defaultSelectedMember?.id

  return (
    <Combobox
      items={items}
      value={selectedValue}
      onSearchChange={value => setSearch(value ?? '')}
      onSelect={(value) => {
        setSelectedMemberId(value)
        onSelect?.(members?.data.find(member => member.id === value))
      }}
      className="w-full"
      isLoading={isLoadingMembers}
      noResultsMsg={t('no-results')}
      selectItemMsg={t('select-member')}
      searchPlaceholder={t('search-placeholder')}
    />
  )
}
