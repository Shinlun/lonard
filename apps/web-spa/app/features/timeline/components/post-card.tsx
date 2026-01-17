import type { PostSchema } from '@lonestone/openapi-generator'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import MediaPreview from '@lonestone/ui/components/layout/MediaPreview'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Frown, Heart, MessageSquare, Smile, ThumbsUp } from '@lonestone/ui/icons'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useFrownPost, useLikePost, useLovePost, useSmilePost, useUnFrownPost, useUnlikePost, useUnLovePost, useUnSmilePost } from '@/queries/reactions'
import CounterButton from './counter-button'
import TimelineItemCard from './timeline-item-card'

export default function PostCard({ post }: { post: PostSchema }) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-card' })
  const navigate = useNavigate()

  const content = useMemo(() => `${post.content?.slice(0, 1000)}${(post.content?.length || 0) > 1000 ? '...' : ''}`, [post.content])

  const isTruncated = useMemo(() => (post.content?.length || 0) > 1000, [post.content])

  const { mutate: likePost } = useLikePost(post.id)
  const { mutate: unlikePost } = useUnlikePost(post.id)

  const { mutate: lovePost } = useLovePost(post.id)
  const { mutate: unLovePost } = useUnLovePost(post.id)

  const { mutate: smilePost } = useSmilePost(post.id)
  const { mutate: unSmilePost } = useUnSmilePost(post.id)

  const { mutate: frownPost } = useFrownPost(post.id)
  const { mutate: unFrownPost } = useUnFrownPost(post.id)

  return post.publishedAt && (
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

        {(post.title || post.content) && (
          <div className="text-justify">
            <MarkdownViewer markdown={`${post.title ? `# ${post.title}\n` : ''}${content}`} />
          </div>
        )}

        {isTruncated && (
          <p className="text-sm text-primary">
            <Link to={`/posts/${post.id}`}>
              {t('read-more')}
            </Link>
          </p>
        )}

        {post.medias.length > 0 && (
          <MediaPreview medias={post.medias} className="m-auto" />
        )}

      </div>

      <div className="flex items-center bg-muted/50 rounded-b-md p-1 gap-4 px-4">
        <CounterButton
          count={post.stats.likes}
          icon={ThumbsUp}
          onClick={() => post.stats.hasLiked ? unlikePost() : likePost()}
          color="blue-400"
          isActive={post.stats.hasLiked}
        />

        <CounterButton
          count={post.stats.loves}
          icon={Heart}
          onClick={() => post.stats.hasLoved ? unLovePost() : lovePost()}
          isActive={post.stats.hasLoved}
          color="pink-400"
        />

        <CounterButton
          count={post.stats.smiles}
          icon={Smile}
          onClick={() => post.stats.hasSmiled ? unSmilePost() : smilePost()}
          isActive={post.stats.hasSmiled}
          color="yellow-300"
        />

        <CounterButton
          count={post.stats.frowns}
          icon={Frown}
          onClick={() => post.stats.hasFrowned ? unFrownPost() : frownPost()}
          isActive={post.stats.hasFrowned}
          color="yellow-300"
        />

        <CounterButton
          count={post.stats.comments}
          icon={MessageSquare}
          onClick={() => { navigate(`/posts/${post.id}`) }}
          isActive={post.stats.hasCommented}
          color="primary"
        />
      </div>
    </TimelineItemCard>
  )
}
