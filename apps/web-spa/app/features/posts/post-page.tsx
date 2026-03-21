import type { CommentSchema } from '@lonestone/openapi-generator'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import MediaPreview from '@lonestone/ui/components/layout/MediaPreview'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Textarea } from '@lonestone/ui/components/primitives/textarea'
import { ArrowLeft, Frown, Heart, Loader2, SearchX, Smile, ThumbsUp } from '@lonestone/ui/icons'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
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
import { formatDateWithTime } from '@/utils/date'
import CounterButton from '../timeline/components/counter-button'
import CommentItem from './components/comment-item'
import CommentDeleteForm from './forms/comment-delete-form'

const COMMENTS_PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PAGINATION_SIZE_COMMENTS || '10')

export default function PostPage() {
  const { id } = useParams<{ id: string }>()
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'post-page' })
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

  const location = useLocation()
  const commentsAnchor = useMemo(() => location.hash === '#comments', [location.hash])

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
        <Link to="/timeline" className="text-primary">{t('back-to-timeline')}</Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Link to="/timeline" className="text-primary flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" />
        {t('back-to-timeline')}
      </Link>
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
        <div className="flex flex-col gap-0 mb-4">
          {post.title && (
            <p className="text-2xl font-bold">
              {post.title}
            </p>
          )}
          <div className="text-sm text-muted-foreground">
            <p>{t('published-at', { date: formatDateWithTime(new Date(post.publishedAt!), i18n.language, 'long') })}</p>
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
            <Textarea
              placeholder={t('add-comment-placeholder')}
              value={newCommentContent}
              onChange={e => setNewCommentContent(e.target.value)}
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
    </div>
  )
}
