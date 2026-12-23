import type { MemberLightSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import MemberAutocomplete from '@/features/members/components/member-autocomplete'
import { useTour } from '@/features/onboarding/hooks/use-tour'
import { TOUR_STEPS } from '@/features/onboarding/utils/tours'
import { authClient } from '@/lib/auth-client'
import { useGetGenealogyTree } from '@/queries/members'
import { mapGenealogyTreeToNodes } from '../utils/genealogy-mappers'
import FamilyTree from './family-tree'
import GenealogyNode from './genealogy-node'

const WIDTH = 200
const HEIGHT = 200

export default function GenealogyTree() {
  const { t } = useTranslation('translation', { keyPrefix: 'genealogy-page' })
  const { data: sessionData } = authClient.useSession()
  const [searchParams, setSearchParams] = useSearchParams()

  const currentMemberId = sessionData?.user?.member?.id

  const currentMemberLabel = useMemo(() => {
    const firstName = sessionData?.user?.member?.firstName
    const lastName = sessionData?.user?.member?.lastName
    return [firstName, lastName].filter(Boolean).join(' ')
  }, [sessionData?.user?.member?.firstName, sessionData?.user?.member?.lastName])

  const selectedRootMemberId = useMemo(() => searchParams.get('rootId') ?? undefined, [searchParams])
  const rootMemberId = selectedRootMemberId ?? currentMemberId
  const { data: genealogyTree, isLoading } = useGetGenealogyTree(rootMemberId)

  // isLoading (not isFetching) so a refetch does not restart the tour.
  useTour('genealogy', TOUR_STEPS.genealogy, { isReady: !isLoading })

  const memberById = useMemo(() => {
    return genealogyTree?.reduce((acc, item) => {
      acc[item.id] = item.member
      return acc
    }, {} as Record<string, MemberLightSchema>)
  }, [genealogyTree])

  const nodes = mapGenealogyTreeToNodes(genealogyTree || [])

  const defaultAutocompleteMember = useMemo(() => {
    if (selectedRootMemberId) {
      const rootMember = memberById?.[selectedRootMemberId]
      const rootMemberLabel = rootMember ? [rootMember.firstName, rootMember.lastName].filter(Boolean).join(' ') : selectedRootMemberId
      return {
        id: selectedRootMemberId,
        label: rootMemberLabel,
      }
    }

    if (currentMemberId && currentMemberLabel) {
      return {
        id: currentMemberId,
        label: currentMemberLabel,
      }
    }

    return undefined
  }, [selectedRootMemberId, memberById, currentMemberId, currentMemberLabel])

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div data-tour="genealogy-root" className="mx-auto w-80 lg:w-164">
        <label className="mb-2 block text-sm text-muted-foreground">
          {t('root-member-label')}
        </label>
        <MemberAutocomplete
          defaultSelectedMember={defaultAutocompleteMember}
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
      </div>

      {isLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      )}

      {rootMemberId && nodes.length > 0 && (
        <div data-tour="genealogy-tree" className="min-h-0 flex-1">
          <TransformWrapper
            key={rootMemberId}
            initialScale={1}
            minScale={0.4}
            maxScale={2.5}
            limitToBounds={false}
            centerOnInit
            wheel={{ step: 0.12 }}
            pinch={{ step: 5 }}
            panning={{ velocityDisabled: true }}
            doubleClick={{ disabled: true }}
          >
            {({ zoomIn, zoomOut, resetTransform }) => (
              <div className="relative h-full w-full overflow-hidden rounded-md border">
                <div className="absolute right-3 top-3 z-10 flex gap-2">
                  <Button variant="outline" size="icon" onClick={() => zoomIn()}>
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => zoomOut()}>
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => resetTransform()}>
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                </div>

                <TransformComponent
                  wrapperStyle={{ width: '100%', height: '100%' }}
                  contentStyle={{ width: '100%', height: '100%' }}
                >
                  <FamilyTree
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
                </TransformComponent>
              </div>
            )}
          </TransformWrapper>
        </div>
      )}
    </div>
  )
}
