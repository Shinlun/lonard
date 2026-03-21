import type { CardProps } from '@lonestone/ui/components/primitives/card'
import { Card, CardContent, CardHeader, CardTitle } from '@lonestone/ui/components/primitives/card'
import { ArrowRightIcon } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useSearchPosts } from '@/queries/posts'
import NewsSkeleton from './news-skeleton'

interface NewsProps extends CardProps {}

const NEWS_PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_NEWS || '10')

export default function News({ className, ...props }: NewsProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'news' })

  const { data: news, isLoading: isLoadingNews } = useSearchPosts('', 0, NEWS_PAGE_SIZE)

  return (
    <Card {...props} className={cn('relative', className)}>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col h-full">
        {isLoadingNews
          ? <NewsSkeleton className="flex-1" />
          : (
              <div className="text-sm grid place-items-center text-muted-foreground flex-1">
                {t('no-news')}
              </div>
            )}

        <div className="flex justify-end mt-2">
          <Link to="/timeline" className="text-sm hover:text-primary">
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
