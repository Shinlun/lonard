import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Frown, Heart, MessageSquare, Smile, ThumbsUp } from '@lonestone/ui/icons'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import CounterButton from './counter-button'
import TimelineItemCard from './timeline-item-card'

export default function PostCard({ post }: { post: any }) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-card' })

  const content = useMemo(() => `${post.content.slice(0, 1000)}${post.content.length > 1000 ? '...' : ''}`, [post.content])

  const isTruncated = useMemo(() => post.content.length > 1000, [post.content])

  return (
    <TimelineItemCard date={new Date(post.publishedAt)} datePinClassName="mt-7">
      <div className="p-4 space-y-4">
        <div className="w-fit">
          <Link to={post.author ? `/members/${post.author.id}` : '#'}>
            <div className="flex items-center gap-4 hover:text-primary">
              <Avatar className="h-12 w-12 text-foreground">
                <AvatarImage src={post.author?.avatar} />
                <AvatarFallback>
                  {post.author ? `${post.author.firstName.charAt(0)}${post.author.lastName.charAt(0)}` : <p className="text-3xl">?</p>}
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col">
                <p className="text-sm font-medium">
                  {post.author ? `${post.author.firstName} ${post.author.lastName}` : t('deleted-user')}
                </p>

                {post.author?.nickname && (
                  <p className="text-sm text-muted-foreground">
                    {post.author.nickname}
                  </p>
                )}
              </div>
            </div>
          </Link>
        </div>

        <p className="text-justify">
          <MarkdownViewer markdown={`${post.title ? `# ${post.title}\n` : ''}${content}`} />
        </p>

        {isTruncated && (
          <p className="text-sm text-muted-foreground">
            <Link to={`/posts/${post.id}`}>
              {t('readMore')}
            </Link>
          </p>
        )}
      </div>

      <div className="flex items-center bg-muted/50 rounded-b-md p-1">
        <CounterButton
          count={post.stats.likes}
          icon={ThumbsUp}
          onClick={() => {}}
          color="blue-400"
        />

        <CounterButton count={post.stats.loves} icon={Heart} onClick={() => {}} color="pink-400" />

        <CounterButton count={17} icon={Smile} onClick={() => {}} color="yellow-300" />

        <CounterButton count={17} icon={Frown} onClick={() => {}} color="yellow-300" />

        <CounterButton count={post.stats.comments} icon={MessageSquare} onClick={() => {}} color="primary" />
      </div>
    </TimelineItemCard>
  )
}
