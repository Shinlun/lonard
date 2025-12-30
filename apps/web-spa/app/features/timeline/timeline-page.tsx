import type { PostSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Clapperboard, Image, Loader2, Music, PencilLine, Plus } from '@lonestone/ui/icons'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import useDebounce from '@/hooks/useDebounce'
import { useScrollBottomObserver } from '@/hooks/useScrollBottomObserver'
import { useSearchPosts } from '@/queries/posts'
import EventCard from './components/event-card'
import PostCard from './components/post-card'
import PostCreateForm from './forms/post-create-form'

// const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_TIMELINE || '10')
const PAGE_SIZE = 2

interface PostItem {
  type: 'post'
  post: PostSchema
}

interface EventItem {
  type: 'event'
  // eslint-disable-next-line ts/no-explicit-any
  event: any // TODO: Add event type
}

type TimelineItem = {
  id: string
  date: string | null
} & (PostItem | EventItem)

export default function TimelinePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'timeline-page' })

  const navigate = useNavigate()

  const [searchParams, setSearchParams] = useSearchParams()

  const search = useMemo(() => searchParams.get('search'), [searchParams])
  const currentPage = useMemo(() => Number.parseInt(searchParams.get('page') || '1'), [searchParams])
  const offset = useMemo(() => (currentPage - 1) * PAGE_SIZE, [currentPage])

  const {
    data: posts,
    isLoading: isLoadingPosts,
    isFetchingNextPage: isFetchingPosts,
    isError: isErrorPosts,
    fetchNextPage,
    hasNextPage,
  } = useSearchPosts(search ?? '', offset, PAGE_SIZE)

  const items: TimelineItem[] = useMemo(() => [
    ...(posts?.pages.flatMap(page => page?.data).filter(item => item !== undefined) || []).map(post => ({
      id: post.id,
      date: new Date(post.publishedAt!).toISOString(),
      type: 'post' as const,
      post,
    })),
  ], [posts])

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
    if (isErrorPosts) {
      toast.error(t('error-posts'))
    }
  }, [isErrorPosts, t])

  const [displayPostForm, setDisplayPostForm] = useState(false)

  const handlePostCreate = (post: PostSchema) => {
    navigate(`/posts/${post.id}`)
  }

  const bottomRef = useRef<HTMLDivElement>(null)

  const isAtBottom = useScrollBottomObserver(bottomRef)

  useEffect(() => {
    if (isAtBottom && hasNextPage && !isFetchingPosts) {
      fetchNextPage()
    }
  }, [isAtBottom, fetchNextPage, hasNextPage, isFetchingPosts])

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{t('title')}</h2>

      <div className="flex max-w-336 mx-auto">
        <Button variant="ghost" className="h-10 flex-1 bg-muted-foreground/10 ml-44" onClick={() => setDisplayPostForm(true)}>
          <Plus />
          <Trans
            i18nKey="timeline-page.publish-event"
            components={{
              eventIcon: <PencilLine />,
              imageIcon: <Image />,
              videoIcon: <Clapperboard />,
              musicIcon: <Music />,
            }}
          />
        </Button>
      </div>

      <div className="flex flex-col gap-8 max-w-336 m-auto relative">
        {isLoadingPosts && (
          <>
            {Array.from({ length: 12 }).map((_, index) => (
              // <TimelineItemCardSkeleton key={index} />
              // eslint-disable-next-line react/no-array-index-key
              <div key={index} className="h-20 w-full bg-muted-foreground/10 animate-pulse" />
            ))}
          </>
        )}
        <div className="absolute left-[9.45rem] top-10 bottom-0 w-px bg-primary/30 hidden xl:block" />
        {!isLoadingPosts && items.length > 0 && items.map(item => (
          <Fragment key={item.id}>
            { item.type === 'post' && <PostCard post={item.post} /> }
            { item.type === 'event' && <EventCard event={item.event} /> }
          </Fragment>
        ))}
        {!isLoadingPosts && items.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {t('no-posts', { search: searchValue })}
          </p>
        )}
      </div>

      <div ref={bottomRef} />

      {hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => fetchNextPage()}
            disabled={!hasNextPage || isFetchingPosts}
            className="mt-4"
          >
            {isFetchingPosts && <Loader2 className="size-4 animate-spin" />}
            {!isFetchingPosts && t('load-more')}
          </Button>
        </div>
      )}

      {displayPostForm && <PostCreateForm onOpenChange={setDisplayPostForm} onPostCreate={handlePostCreate} open={displayPostForm} />}
    </div>
  )
}
