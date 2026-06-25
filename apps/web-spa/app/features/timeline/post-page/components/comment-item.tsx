import type { CommentSchema } from '@lonestone/openapi-generator'
import { ReactionTypeSchema } from '@lonestone/openapi-generator'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Frown, Heart, Loader2, Pencil, Smile, ThumbsUp, Trash } from '@lonestone/ui/icons'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useUpdateComment } from '@/queries/comments'
import {
  useFrownComment,
  useLikeComment,
  useLoveComment,
  useSmileComment,
  useUnFrownComment,
  useUnlikeComment,
  useUnLoveComment,
  useUnSmileComment,
} from '@/queries/reactions'
import { formatDateWithTime } from '@/utils/date'
import CounterButton from '../../components/counter-button'
import MemberMentionTextarea from '../../components/member-mention-textarea'

export interface CommentItemProps {
  comment: CommentSchema
  postId: string
  currentMemberId: string | undefined
  onDeleteClick: (comment: CommentSchema) => void
}

export default function CommentItem({ comment, postId, currentMemberId, onDeleteClick }: CommentItemProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'post-page' })
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(comment.content)
  const { mutate: updateComment, isPending: isUpdating } = useUpdateComment(postId, comment.id)
  const { mutate: likeComment } = useLikeComment(postId, comment.id)
  const { mutate: unlikeComment } = useUnlikeComment(postId, comment.id)
  const { mutate: loveComment } = useLoveComment(postId, comment.id)
  const { mutate: unLoveComment } = useUnLoveComment(postId, comment.id)
  const { mutate: smileComment } = useSmileComment(postId, comment.id)
  const { mutate: unSmileComment } = useUnSmileComment(postId, comment.id)
  const { mutate: frownComment } = useFrownComment(postId, comment.id)
  const { mutate: unFrownComment } = useUnFrownComment(postId, comment.id)

  const isAuthor = currentMemberId !== undefined && comment.author?.id === currentMemberId

  const getTooltipText = useCallback((reactionType: ReactionTypeSchema) => {
    const reactions = comment.reactions.filter(reaction => reaction.type === reactionType)
    const displayedReactions = reactions.slice(0, 15)
    const rest = reactions.length - displayedReactions.length

    let text = displayedReactions
      .map(reaction => reaction.member.nickname ?? `${reaction.member.firstName} ${reaction.member.lastName.charAt(0)}.`)
      .join('\n')

    if (rest > 0) {
      text += `\n(+${rest})`
    }

    return text
  }, [comment.reactions])

  const likesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.LIKE), [getTooltipText])
  const lovesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.LOVE), [getTooltipText])
  const smilesTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.SMILE), [getTooltipText])
  const frownsTooltipText = useMemo(() => getTooltipText(ReactionTypeSchema.FROWN), [getTooltipText])

  const handleSaveEdit = () => {
    if (editContent.trim() === comment.content) {
      setIsEditing(false)
      return
    }
    updateComment({ content: editContent.trim() }, { onSuccess: () => setIsEditing(false) })
  }

  return (
    <div className="relative flex flex-col gap-2 overflow-hidden rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={comment.author ? `/members/${comment.author.id}` : '#'} className="flex items-center gap-3 hover:text-primary">
          <Avatar className="h-10 w-10">
            <AvatarImage src={comment.author?.avatar} />
            <AvatarFallback>
              {comment.author ? `${comment.author.firstName.charAt(0)}${comment.author.lastName.charAt(0)}` : '?'}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <p className="text-sm font-medium">
              {comment.author ? `${comment.author.firstName} ${comment.author.lastName}` : t('deleted-user')}
            </p>
            {comment.author?.nickname && (
              <p className="text-xs text-muted-foreground">
                {comment.author.nickname}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {formatDateWithTime(new Date(comment.createdAt), i18n.language, 'long')}
            </p>
          </div>
        </Link>
        {isAuthor && !isEditing && (
          <div className="absolute right-0 top-0 bg-muted/50 rounded-tr-md rounded-bl-md p-1">
            <Button
              variant="ghost"
              size="icon"
              className="hover:text-primary hover:bg-transparent"
              onClick={() => setIsEditing(true)}
              aria-label={t('edit-comment')}
            >
              <Pencil className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hover:text-destructive-foreground hover:bg-transparent"
              onClick={() => onDeleteClick(comment)}
              aria-label={t('delete-comment')}
            >
              <Trash className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>
      {isEditing
        ? (
            <div className="flex flex-col gap-2">
              <MemberMentionTextarea
                value={editContent}
                onChange={setEditContent}
                rows={3}
                className="resize-none"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSaveEdit} disabled={isUpdating || !editContent.trim()}>
                  {isUpdating && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('save-edit')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsEditing(false)
                    setEditContent(comment.content)
                  }}
                  disabled={isUpdating}
                >
                  {t('cancel-edit')}
                </Button>
              </div>
            </div>
          )
        : (
            <div className="text-sm">
              <MarkdownViewer markdown={comment.content} />
            </div>
          )}
      <div className="-mx-4 -mb-4 flex items-center bg-muted/50 rounded-b-md p-1 gap-4 px-4">
        <CounterButton
          count={comment.stats.likes}
          icon={ThumbsUp}
          onClick={() => comment.stats.hasLiked ? unlikeComment() : likeComment()}
          color="blue-400"
          fillColor="blue-800"
          isActive={comment.stats.hasLiked}
          tooltipText={likesTooltipText}
        />
        <CounterButton
          count={comment.stats.loves}
          icon={Heart}
          onClick={() => comment.stats.hasLoved ? unLoveComment() : loveComment()}
          isActive={comment.stats.hasLoved}
          color="pink-400"
          fillColor="pink-800"
          tooltipText={lovesTooltipText}
        />
        <CounterButton
          count={comment.stats.smiles}
          icon={Smile}
          onClick={() => comment.stats.hasSmiled ? unSmileComment() : smileComment()}
          isActive={comment.stats.hasSmiled}
          color="yellow-300"
          fillColor="yellow-800"
          tooltipText={smilesTooltipText}
        />
        <CounterButton
          count={comment.stats.frowns}
          icon={Frown}
          onClick={() => comment.stats.hasFrowned ? unFrownComment() : frownComment()}
          isActive={comment.stats.hasFrowned}
          color="yellow-300"
          fillColor="yellow-800"
          tooltipText={frownsTooltipText}
        />
      </div>
    </div>
  )
}
