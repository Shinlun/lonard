import type { PostSchema } from '@lonestone/openapi-generator'
import type { CardProps } from '@lonestone/ui/components/primitives/card'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@lonestone/ui/components/primitives/card'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { ArrowRightIcon, ChartGantt } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { differenceInDays } from 'date-fns'
import { useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useGetPosts } from '@/queries/posts'
import { formatDate } from '@/utils/date'
import NewsSkeleton from './news-skeleton'

interface NewsProps extends CardProps {}

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_NEWS ?? '5')
const MAX_POST_AGE_DAYS = Number.parseInt(import.meta.env.VITE_MAX_POST_AGE_DAYS ?? '30')

export default function News({ className, ...props }: NewsProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'news' })

  const { data: news, isLoading: isLoadingNews } = useGetPosts(0, PAGE_SIZE)

  const newsItems: PostSchema[] = useMemo(() => news?.data ?? [], [news])

  const newsItemsByDate = useMemo(() => {
    return newsItems
      .filter(newsItem => differenceInDays(new Date(), new Date(newsItem.publishedAt!)) <= MAX_POST_AGE_DAYS)
      .reduce<Record<string, PostSchema[]>>((acc, newsItem) => {
        const date = new Date(newsItem.publishedAt!)
        date.setHours(0, 0, 0, 0)
        if (!acc[date.toISOString()]) {
          acc[date.toISOString()] = []
        }
        acc[date.toISOString()].push(newsItem)
        return acc
      }, {})
  }, [newsItems])

  const formatItemText = (post: PostSchema) => {
    const author = post.author
      ? post.author.nickname ?? `${post.author.firstName} ${post.author.lastName.charAt(0).toUpperCase()}.`
      : '?'

    if (post.title) {
      return (
        <Trans
          i18nKey="news.text-item-published-by"
          values={{
            title: `${post.title.slice(0, 20)}${(post.title.length > 20 ? '...' : '')}`,
            author,
          }}
          components={{
            title: <span className="text-foreground" />,
            author: <span className="text-foreground" />,
          }}
        />
      )
    }

    if (post.content) {
      return (
        <Trans
          i18nKey="news.text-item-published-by"
          values={{
            title: `${post.content.slice(0, 20)}${(post.content.length > 20 ? '...' : '')}`,
            author,
          }}
          components={{
            title: <span className="text-foreground" />,
            author: <span className="text-foreground" />,
          }}
        />
      )
    }

    if (post.medias.length > 0) {
      if (post.medias.every(media => media.type === 'image')) {
        return (
          <Trans
            i18nKey="news.image-item-published-by"
            values={{
              author,
              imageCount: post.medias.length,
            }}
            components={{
              author: <span className="text-foreground" />,
              mediaCount: <span className="text-foreground" />,
            }}
            context={post.medias.length === 1 ? 'one' : post.medias.length < 5 ? 'some' : 'many'}
          />
        )
      }

      if (post.medias.every(media => media.type === 'video')) {
        return (
          <Trans
            i18nKey="news.video-item-published-by"
            values={{
              author,
              videoCount: post.medias.length,
            }}
            components={{
              author: <span className="text-foreground" />,
              mediaCount: <span className="text-foreground" />,
            }}
            context={post.medias.length === 1 ? 'one' : post.medias.length < 5 ? 'some' : 'many'}
          />
        )
      }

      if (post.medias.every(media => media.type === 'audio')) {
        return (
          <Trans
            i18nKey="news.audio-item-published-by"
            values={{
              author,
              audioCount: post.medias.length,
            }}
            components={{
              author: <span className="text-foreground" />,
              mediaCount: <span className="text-foreground" />,
            }}
            context={post.medias.length === 1 ? 'one' : post.medias.length < 5 ? 'some' : 'many'}
          />
        )
      }

      return (
        <Trans
          i18nKey="news.media-item-published-by"
          values={{
            author,
            mediaCount: post.medias.length,
          }}
          components={{
            author: <span className="text-foreground" />,
            mediaCount: <span className="text-foreground" />,
          }}
        />
      )
    }
  }

  return (
    <Card {...props} className={cn('relative', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ChartGantt className="size-4" />
          {t('title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col h-full gap-2">
        {isLoadingNews
          ? <NewsSkeleton className="flex-1" />
          : (
              <div className="flex-1">
                {Object.keys(newsItemsByDate).length === 0
                  ? (
                      <div className="text-sm h-full grid place-items-center text-muted-foreground">
                        {t('no-news')}
                      </div>
                    )
                  : (
                      <div className="flex flex-col gap-8 h-[190px] overflow-y-auto">
                        {Object.entries(newsItemsByDate).map(([date, newsItems]) => (
                          <div key={date} className="flex flex-col gap-2">
                            <div className="flex gap-2">
                              <div className="relative flex items-center gap-0">
                                <div className="absolute w-3 h-3 rounded-full bg-background" />

                                <div className="w-3 h-3 rounded-full border border-primary bg-primary/10 flex items-center justify-center relative z-10">
                                  <div className="w-1.5 h-1.5 rounded-full bg-primary/50" />
                                </div>
                              </div>

                              <p className="text-xs text-muted-foreground">
                                {formatDate(new Date(date), i18n.language)}
                              </p>
                            </div>

                            <Separator />

                            <div className="flex flex-col gap-4">
                              {newsItems.map(newsItem => (
                                <div key={newsItem.id} className="hover:bg-gradient-to-br hover:from-primary/30 hover:to-primary/10 rounded-md p-1">
                                  <Link to={`/posts/${newsItem.id}`} className="flex items-center gap-2 hover:cursor-pointer">
                                    <Avatar className="h-8 w-8">
                                      <AvatarImage src={newsItem.author?.avatar} />
                                      <AvatarFallback>
                                        {newsItem.author ? `${newsItem.author.firstName.charAt(0)}${newsItem.author.lastName.charAt(0)}` : <p className="text-3xl">?</p>}
                                      </AvatarFallback>
                                    </Avatar>

                                    <p className="text-sm text-muted-foreground">
                                      {formatItemText(newsItem)}
                                    </p>
                                  </Link>
                                </div>
                              ))}
                            </div>
                          </div>
                        ),
                        )}
                      </div>
                    )}
              </div>
            )}

        <div className="flex justify-end mt-2">
          <Link to="/posts" className="text-sm hover:text-primary">
            <span className="flex items-center gap-2">
              {t('view-all')}
              <ArrowRightIcon className="size-4" />
            </span>
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
