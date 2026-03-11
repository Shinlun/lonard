import type { MemberSchema, PostSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Loader2 } from '@lonestone/ui/icons'
import { Fragment, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useScrollBottomObserver } from '@/hooks/useScrollBottomObserver'
import { useGetMemberPosts } from '@/queries/members'
import PostCard from '../../timeline/components/post-card'
import TimelineItemCardSkeleton from '../../timeline/components/timeline-item-card-skeleton'

interface MemberPostsProps {
  member: MemberSchema
}

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_TIMELINE || '10')

interface PostItem {
  id: string
  date: string | null
  type: 'post'
  post: PostSchema
}

export default function MemberPosts({ member }: MemberPostsProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'timeline-page' })

  const {
    data: posts,
    isLoading: isLoadingPosts,
    isFetchingNextPage: isFetchingPosts,
    fetchNextPage,
    hasNextPage,
  } = useGetMemberPosts(member.id, 0, PAGE_SIZE)

  const items: PostItem[] = useMemo(() => [
    ...(posts?.pages.flatMap(page => page?.data).filter(item => item !== undefined) || []).map(post => ({
      id: post.id,
      date: new Date(post.publishedAt!).toISOString(),
      type: 'post' as const,
      post,
    })),
  ], [posts])

  const bottomRef = useRef<HTMLDivElement>(null)

  const isAtBottom = useScrollBottomObserver(bottomRef)

  useEffect(() => {
    if (isAtBottom && hasNextPage && !isFetchingPosts) {
      fetchNextPage()
    }
  }, [isAtBottom, fetchNextPage, hasNextPage, isFetchingPosts])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-8 max-w-336 m-auto relative">
        {isLoadingPosts && (
          <div className="xl:ml-44 flex flex-col gap-8">
            {Array.from({ length: 3 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <TimelineItemCardSkeleton key={index} />
            ))}
          </div>
        )}
        <div className="absolute left-[9.45rem] top-10 bottom-0 w-px bg-primary/30 hidden xl:block" />
        {!isLoadingPosts && items.length > 0 && items.map(item => (
          <Fragment key={item.id}>
            <PostCard post={item.post} />
          </Fragment>
        ))}
        {!isLoadingPosts && items.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {t('no-posts')}
          </p>
        )}
      </div>

      <div ref={bottomRef} />

      {hasNextPage && (
        <div className="flex justify-center">
          {!isFetchingPosts
            && (
              <Button
                variant="outline"
                onClick={() => fetchNextPage()}
                disabled={!hasNextPage || isFetchingPosts}
                className="mt-4"
              >
                {t('load-more')}
              </Button>
            )}
          {isFetchingPosts && <Loader2 className="size-4 animate-spin" />}
        </div>
      )}
    </div>
  )
}
