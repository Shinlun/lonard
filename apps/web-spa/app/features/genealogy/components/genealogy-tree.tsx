import type { MemberLightSchema } from '@lonestone/openapi-generator'
import { cn } from '@lonestone/ui/lib/utils'
import { Loader2 } from 'lucide-react'
import { useMemo } from 'react'
import ReactFamilyTree from 'react-family-tree'
import { useSearchParams } from 'react-router'
import MemberAutocomplete from '@/features/members/components/member-autocomplete'
import { authClient } from '@/lib/auth-client'
import { useGetGenealogyTree } from '@/queries/members'
import { mapGenealogyTreeToNodes } from '../utils/genealogy-mappers'
import GenealogyNode from './genealogy-node'

const WIDTH = 200
const HEIGHT = 200

export default function GenealogyTree() {
  const { data: sessionData } = authClient.useSession()
  const [searchParams, setSearchParams] = useSearchParams()

  const currentMemberId = sessionData?.user?.member?.id
  const selectedRootMemberId = useMemo(() => searchParams.get('rootId') ?? undefined, [searchParams])
  const rootMemberId = selectedRootMemberId ?? currentMemberId
  const { data: genealogyTree, isLoading } = useGetGenealogyTree(rootMemberId)

  const memberById = useMemo(() => {
    return genealogyTree?.reduce((acc, item) => {
      acc[item.id] = item.member
      return acc
    }, {} as Record<string, MemberLightSchema>)
  }, [genealogyTree])

  const nodes = mapGenealogyTreeToNodes(genealogyTree || [])

  return (
    <div className="flex flex-col gap-4">
      <MemberAutocomplete
        onSelect={(member) => {
          const nextRootMemberId = member?.id ?? currentMemberId
          const nextSearchParams = new URLSearchParams(searchParams)

          if (nextRootMemberId) {
            nextSearchParams.set('rootId', nextRootMemberId)
          }
          else {
            nextSearchParams.delete('rootId')
          }

          setSearchParams(nextSearchParams)
        }}
      />

      {isLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      )}

      {rootMemberId && nodes.length > 0 && (
        <ReactFamilyTree
          key={rootMemberId}
          nodes={nodes}
          rootId={rootMemberId}
          width={WIDTH}
          height={HEIGHT}
          renderNode={node => memberById?.[node.id] && (
            <GenealogyNode
              key={node.id}
              member={memberById[node.id]}
              node={node}
              width={WIDTH}
              height={HEIGHT}
            />
          )}
        />
      )}
    </div>
  )
}
