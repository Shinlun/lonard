import type { CommentSchema, PostSchema } from '@lonestone/openapi-generator'
import type { ClientLoaderFunctionArgs, UIMatch } from 'react-router'
import { postsControllerGetById, ReactionTypeSchema } from '@lonestone/openapi-generator'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import MediaPreview from '@lonestone/ui/components/layout/MediaPreview'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { CalendarDays, Frown, Heart, Loader2, Pencil, SearchX, Smile, ThumbsUp, Trash } from '@lonestone/ui/icons'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { useCommentsByPostId, useCreateComment } from '@/queries/comments'
import { useGetPostById } from '@/queries/posts'
import {
  useFrownPost,
  useLikePost,
  useLovePost,
  useSmilePost,
  useUnFrownPost,
  useUnlikePost,
  useUnLovePost,
  useUnSmilePost,
} from '@/queries/reactions'
import { formatDate, formatDateWithTime } from '@/utils/date'
import CounterButton from '../components/counter-button'
import MemberMentionTextarea from '../components/member-mention-textarea'
import PostDeleteForm from '../forms/post-delete-form'
import PostEditForm from '../forms/post-edit-form'
import CommentItem from './components/comment-item'
import CommentDeleteForm from './forms/comment-delete-form'

interface PostPageLoaderData {
  post: PostSchema | undefined
}

export async function clientLoader({ params }: ClientLoaderFunctionArgs) {
  const { id } = params

  if (!id) {
    return { post: undefined }
  }

  const { data: post } = await postsControllerGetById({ path: { id } })

  if (!post) {
    return { post: undefined }
  }

  return { post }
}

export const handle = {
  breadcrumb: (match: UIMatch<PostPageLoaderData>) => {
    if (!match.loaderData?.post) {
      return {
        i18nKey: 'post',
      }
    }

    const postTitle = match.loaderData?.post?.title?.trim() ?? ''
    const postContent = match.loaderData?.post?.content?.trim() ?? ''

    if (!postTitle && !postContent) {
      return {
        i18nKey: 'album',
      }
    }

    const formatContent = (content: string) => {
      const removedMentions = content.replace(/\[(@[^\]]+)\]\([^)]+\)/g, '$1')
      return `${removedMentions.slice(0, 15)}${(removedMentions.length > 15 ? '...' : '')}`
    }

    return {
      label: postTitle || formatContent(postContent),
    }
  },
}

const COMMENTS_PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_COMMENTS ?? '10')

export default function PostPage() {
  const { id } = useParams<{ id: string }>()
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'post-page' })
  const navigate = useNavigate()

  const { data: sessionData } = authClient.useSession()
  const { data: post, isLoading: isLoadingPost } = useGetPostById(id!)
  const {
    data: commentsData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage: isFetchingMoreComments,
  } = useCommentsByPostId(id ?? '', COMMENTS_PAGE_SIZE)
  const { mutate: createComment, isPending: isSubmittingComment } = useCreateComment(id ?? '')

  const [newCommentContent, setNewCommentContent] = useState('')
  const [commentToDelete, setCommentToDelete] = useState<CommentSchema | null>(null)

  const [displayEditForm, setDisplayEditForm] = useState(false)
  const [displayDeleteForm, setDisplayDeleteForm] = useState(false)

  const isAuthor = useMemo(() => {
    return post?.author?.id === sessionData?.user.member?.id
  }, [post?.author?.id, sessionData?.user.member?.id])

  const { mutate: likePost } = useLikePost(post?.id ?? '')
  const { mutate: unlikePost } = useUnlikePost(post?.id ?? '')
  const { mutate: lovePost } = useLovePost(post?.id ?? '')
  const { mutate: unLovePost } = useUnLovePost(post?.id ?? '')
  const { mutate: smilePost } = useSmilePost(post?.id ?? '')
  const { mutate: unSmilePost } = useUnSmilePost(post?.id ?? '')
  const { mutate: frownPost } = useFrownPost(post?.id ?? '')
  const { mutate: unFrownPost } = useUnFrownPost(post?.id ?? '')

  const comments = useMemo(
    () => commentsData?.pages.flatMap(page => page?.data ?? []) ?? [],
    [commentsData?.pages],
  )
  const currentMemberId = sessionData?.user?.member?.id

  const handleSubmitComment = () => {
    const content = newCommentContent.trim()
    if (!content)
      return
    createComment({ content }, { onSuccess: () => setNewCommentContent('') })
  }

  const handlePostDelete = () => {
    navigate('/posts')
  }

  const location = useLocation()
  const commentsAnchor = useMemo(() => location.hash === '#comments', [location.hash])

  const getTooltipText = useCallback((reactionType: ReactionTypeSchema) => {
    const reactions = post?.reactions.filter(reaction => reaction.type === reactionType) ?? []
    const displayedReactions = reactions.slice(0, 15)
    const rest = reactions.length - displayedReactions.length

    let text = displayedReactions
      .map(reaction => reaction.member.nickname ?? `${reaction.member.firstName} ${reaction.member.lastName.charAt(0)}.`)
      .join('\n')

    if (rest > 0) {
      text += `\n(+${rest})`
    }

    return text
  }, [post?.reactions])

  const likesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.LIKE), [getTooltipText])
  const lovesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.LOVE), [getTooltipText])
  const smilesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.SMILE), [getTooltipText])
  const frownsTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.FROWN), [getTooltipText])

  if (isLoadingPost) {
    return <div>Loading...</div>
  }

  if (!post) {
    return (
      <div className="flex flex-col gap-2 items-center justify-center h-full">
        <div className="text-center text-lg italic flex items-center justify-center gap-2">
          <SearchX />
          <p>{t('post-not-found')}</p>
        </div>
        <Link to="/posts" className="text-muted-foreground hover:text-primary">{t('back-to-timeline')}</Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="w-fit flex-flex-col gap-2">
        <Link to={post.author ? `/members/${post.author.id}` : '#'}>
          <div className="flex items-center gap-4 hover:text-primary">
            <Avatar className="h-16 w-16 text-foreground">
              <AvatarImage src={post.author?.avatar} />
              <AvatarFallback>
                {post.author ? `${post.author.firstName.charAt(0)}${post.author.lastName.charAt(0)}` : <p className="text-3xl">?</p>}
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-col">
              <p className="text-md font-medium">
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

      <div className="text-justify">
        <div className="flex flex-col gap-1 mb-4">
          {(post.title || post.event) && (
            <div className="flex items-center gap-2">
              {post.title && (
                <p className="text-2xl font-bold">
                  {post.title}
                </p>
              )}
              {post.event && (
                <Link
                  to={`/calendar?event=${post.event.id}&date=${formatDate(new Date(post.event.startDate), i18n.language, 'yyyy-MM-dd')}`}
                  aria-label={t('view-calendar-event')}
                  title={t('view-calendar-event')}
                  className="text-muted-foreground hover:text-primary"
                >
                  <CalendarDays className="w-6 h-6" />
                </Link>
              )}
            </div>
          )}
          <div className="flex flex-col gap-0 text-muted-foreground">
            <div className="flex items-center gap-2 text-sm">
              <p>{t('published-at', { date: formatDateWithTime(new Date(post.publishedAt!), i18n.language, 'long') })}</p>
              {isAuthor && (
                <div className="flex items-center bg-muted/50 rounded-md text-foreground">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="hover:text-primary hover:bg-transparent"
                    onClick={() => setDisplayEditForm(true)}
                  >
                    <Pencil className="w-4 h-4" aria-label={t('edit-post')} />
                  </Button>

                  <Separator orientation="vertical" className="h-4 bg-muted-foreground" />

                  <Button
                    variant="ghost"
                    size="sm"
                    className="hover:text-destructive-foreground hover:bg-transparent"
                    onClick={() => setDisplayDeleteForm(true)}
                  >
                    <Trash className="w-4 h-4" aria-label={t('delete-post')} />
                  </Button>
                </div>
              )}
            </div>
            {post.updatedAt && (
              <p className="text-xs italic">{t('updated-at', { date: formatDate(new Date(post.updatedAt!), i18n.language) })}</p>
            )}
          </div>
        </div>
        <MarkdownViewer markdown={post.content!} />
      </div>

      {post.medias.length > 0 && (
        <MediaPreview medias={post.medias} className="m-auto md:m-0" />
      )}

      <div className="flex items-center gap-4">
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
      </div>

      <section className="flex flex-col gap-4 mt-6 border-t pt-6" id="comments">
        <h3 className="text-lg font-semibold">
          {t('comments-title')}
          {' '}
          (
          {post.stats.comments}
          )
        </h3>
        {currentMemberId && (
          <div className="flex flex-col gap-2">
            <MemberMentionTextarea
              placeholder={t('add-comment-placeholder')}
              value={newCommentContent}
              onChange={setNewCommentContent}
              rows={3}
              className="resize-none"
              autoFocus={commentsAnchor}
            />
            <Button className="w-fit" onClick={handleSubmitComment} disabled={isSubmittingComment || !newCommentContent.trim()}>
              {isSubmittingComment && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('submit-comment')}
            </Button>
          </div>
        )}
        <div className="flex flex-col gap-4">
          {comments.length === 0
            ? <p className="text-sm text-muted-foreground">{t('add-comment')}</p>
            : comments.map(comment => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  postId={post.id}
                  currentMemberId={currentMemberId}
                  onDeleteClick={setCommentToDelete}
                />
              ))}
          {commentToDelete && (
            <CommentDeleteForm
              comment={commentToDelete}
              postId={post.id}
              onOpenChange={open => !open && setCommentToDelete(null)}
              open={!!commentToDelete}
            />
          )}
        </div>
        {hasNextPage && (
          <div className="flex justify-center">
            {!isFetchingMoreComments
              ? (
                  <Button variant="outline" onClick={() => fetchNextPage()} disabled={!hasNextPage || isFetchingMoreComments}>
                    {t('load-more-comments')}
                  </Button>
                )
              : <Loader2 className="size-6 animate-spin" />}
          </div>
        )}
      </section>

      {
        displayEditForm
        && <PostEditForm postId={post.id} onOpenChange={setDisplayEditForm} open={displayEditForm} />
      }
      {
        displayDeleteForm
        && <PostDeleteForm post={post} onOpenChange={setDisplayDeleteForm} open={displayDeleteForm} onPostDelete={handlePostDelete} />
      }
    </div>
  )
}
