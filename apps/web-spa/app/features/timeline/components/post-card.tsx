import type { PostSchema } from '@lonestone/openapi-generator'
import { ReactionTypeSchema } from '@lonestone/openapi-generator'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import MediaPreview from '@lonestone/ui/components/layout/MediaPreview'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Eye, Frown, Heart, MessageSquare, Pencil, Smile, ThumbsUp, Trash } from '@lonestone/ui/icons'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { useFrownPost, useLikePost, useLovePost, useSmilePost, useUnFrownPost, useUnlikePost, useUnLovePost, useUnSmilePost } from '@/queries/reactions'
import PostDeleteForm from '../forms/post-delete-form'
import PostEditForm from '../forms/post-edit-form'
import CounterButton from './counter-button'
import TimelineItemCard from './timeline-item-card'

export default function PostCard({ post }: { post: PostSchema }) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-card' })
  const navigate = useNavigate()
  const { data: sessionData } = authClient.useSession()

  const [displayEditForm, setDisplayEditForm] = useState(false)
  const [displayDeleteForm, setDisplayDeleteForm] = useState(false)

  const content = useMemo(() => `${post.content?.slice(0, 1000)}${(post.content?.length ?? 0) > 1000 ? '...' : ''}`, [post.content])

  const isTruncated = useMemo(() => (post.content?.length || 0) > 1000, [post.content])

  const { mutate: likePost } = useLikePost(post.id)
  const { mutate: unlikePost } = useUnlikePost(post.id)

  const { mutate: lovePost } = useLovePost(post.id)
  const { mutate: unLovePost } = useUnLovePost(post.id)

  const { mutate: smilePost } = useSmilePost(post.id)
  const { mutate: unSmilePost } = useUnSmilePost(post.id)

  const { mutate: frownPost } = useFrownPost(post.id)
  const { mutate: unFrownPost } = useUnFrownPost(post.id)

  const isAuthor = useMemo(() => {
    return post.author?.id === sessionData?.user.member?.id
  }, [post.author?.id, sessionData?.user.member?.id])

  const getTooltipText = useCallback((reactionType: ReactionTypeSchema) => {
    const reactions = post.reactions.filter(reaction => reaction.type === reactionType)
    const displayedReactions = reactions.slice(0, 15)
    const rest = reactions.length - displayedReactions.length

    let text = displayedReactions
      .map(reaction => reaction.member.nickname ?? `${reaction.member.firstName} ${reaction.member.lastName.charAt(0)}.`)
      .join('\n')

    if (rest > 0) {
      text += `\n(+${rest})`
    }

    return text
  }, [post.reactions])

  const likesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.LIKE), [getTooltipText])
  const lovesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.LOVE), [getTooltipText])
  const smilesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.SMILE), [getTooltipText])
  const frownsTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.FROWN), [getTooltipText])

  return post.publishedAt && (
    <TimelineItemCard date={new Date(post.publishedAt)} datePinClassName="mt-7">
      <div className="p-4 space-y-4 relative">
        <div className="flex items-center justify-between">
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

          <div className="bg-muted/50 rounded-tr-md rounded-bl-md p-1 absolute right-0 top-0">
            <Button
              variant="ghost"
              size="icon"
              className="hover:text-primary hover:bg-transparent"
              onClick={() => navigate(`/posts/${post.id}`)}
            >
              <Eye className="w-4 h-4" aria-label={t('view-post')} />
            </Button>
            {isAuthor && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:text-primary hover:bg-transparent"
                  onClick={() => setDisplayEditForm(true)}
                >
                  <Pencil className="w-4 h-4" aria-label={t('edit-post')} />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:text-destructive-foreground hover:bg-transparent"
                  onClick={() => setDisplayDeleteForm(true)}
                >
                  <Trash className="w-4 h-4" aria-label={t('delete-post')} />
                </Button>
              </>
            )}
          </div>
        </div>

        {(post.title || post.content) && (
          <div className="text-justify">
            <MarkdownViewer markdown={`${post.title ? `# ${post.title}\n` : ''}${content}`} />
          </div>
        )}

        {isTruncated && (
          <p className="text-sm text-muted-foreground hover:text-primary">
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
          fillColor="blue-800"
          isActive={post.stats.hasLiked}
          tooltipText={likesTooltipText}
        />

        <CounterButton
          count={post.stats.loves}
          icon={Heart}
          onClick={() => post.stats.hasLoved ? unLovePost() : lovePost()}
          isActive={post.stats.hasLoved}
          color="pink-400"
          fillColor="pink-800"
          tooltipText={lovesTooltipText}
        />

        <CounterButton
          count={post.stats.smiles}
          icon={Smile}
          onClick={() => post.stats.hasSmiled ? unSmilePost() : smilePost()}
          isActive={post.stats.hasSmiled}
          color="yellow-300"
          fillColor="yellow-800"
          tooltipText={smilesTooltipText}
        />

        <CounterButton
          count={post.stats.frowns}
          icon={Frown}
          onClick={() => post.stats.hasFrowned ? unFrownPost() : frownPost()}
          isActive={post.stats.hasFrowned}
          color="yellow-300"
          fillColor="yellow-800"
          tooltipText={frownsTooltipText}
        />

        <CounterButton
          count={post.stats.comments}
          icon={MessageSquare}
          onClick={() => { navigate(`/posts/${post.id}#comments`) }}
          isActive={post.stats.hasCommented}
          color="primary"
        />
      </div>
      {
        displayEditForm
        && <PostEditForm postId={post.id} onOpenChange={setDisplayEditForm} open={displayEditForm} />
      }
      {
        displayDeleteForm
        && <PostDeleteForm post={post} onOpenChange={setDisplayDeleteForm} open={displayDeleteForm} />
      }
    </TimelineItemCard>
  )
}
