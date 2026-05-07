import type { CommentNotificationSchema, EventNotificationSchema, NotificationSchema, PostNotificationSchema, ReactionNotificationSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Frown, Heart, Smile, ThumbsUp, X } from '@lonestone/ui/icons'
import { formatDate } from 'date-fns'
import { Trans } from 'react-i18next'
import { Link } from 'react-router'
import { useArchiveNotification } from '@/queries/notifications'

interface BaseNotificationProps {
  onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void
}
interface NewCommentNotificationProps extends BaseNotificationProps {
  notification: CommentNotificationSchema
}
function NewCommentNotification({ notification, onClick }: NewCommentNotificationProps) {
  const { author, post } = notification.comment

  return (
    <Link to={`/posts/${post.id}#comments`} onClick={onClick}>
      <Trans
        i18nKey="notification.new-comment"
        components={{ author: <span className="text-primary" /> }}
        values={{ author: author.firstName }}
      />
    </Link>
  )
}

interface MentionedInCommentNotificationProps extends BaseNotificationProps {
  notification: CommentNotificationSchema
}
function MentionedInCommentNotification({ notification, onClick }: MentionedInCommentNotificationProps) {
  const { author, post } = notification.comment

  return (
    <Link to={`/posts/${post.id}#comments`} onClick={onClick}>
      <Trans
        i18nKey="notification.mentioned-in-comment"
        components={{ author: <span className="text-primary" /> }}
        values={{ author: author.firstName }}
      />
    </Link>
  )
}

interface MentionedInPostNotificationProps extends BaseNotificationProps {
  notification: PostNotificationSchema
}
function MentionedInPostNotification({ notification, onClick }: MentionedInPostNotificationProps) {
  const { author, id } = notification.post

  return (
    <Link to={`/posts/${id}`} onClick={onClick}>
      <Trans
        i18nKey="notification.mentioned-in-post"
        components={{ author: <span className="text-primary" /> }}
        values={{ author: author.firstName }}
      />
    </Link>
  )
}

interface NewReactionNotificationProps extends BaseNotificationProps {
  notification: ReactionNotificationSchema
}
function NewReactionNotification({ notification, onClick }: NewReactionNotificationProps) {
  const { author, post, comment, type } = notification.reaction

  const postId = post?.id ?? comment?.postId
  const linkTo = postId ? `/posts/${postId}` : `/posts/${comment?.postId}#comments`
  const i18nKey = post ? 'notification.new-reaction-post' : 'notification.new-reaction-comment'

  let reactionIcon: React.ReactNode
  switch (type) {
    case 'like':
      reactionIcon = <ThumbsUp className="size-4 text-blue-400 fill-blue-800 inline-block mb-1 ml-1" />
      break
    case 'love':
      reactionIcon = <Heart className="size-4 text-pink-400 fill-pink-800 inline-block mb-1 ml-1" />
      break
    case 'smile':
      reactionIcon = <Smile className="size-4 text-yellow-300 fill-yellow-800 inline-block mb-1 ml-1" />
      break
    case 'frown':
      reactionIcon = <Frown className="size-4 text-yellow-300 fill-yellow-800 inline-block mb-1 ml-1" />
      break
  }

  return (
    <Link to={linkTo} onClick={onClick}>
      <Trans
        i18nKey={i18nKey}
        components={{
          author: <span className="text-primary" />,
          reaction: reactionIcon,
        }}
        values={{ author: author.firstName, count: 1 }}
      />
    </Link>
  )
}

interface MentionedInEventNotificationProps extends BaseNotificationProps {
  notification: EventNotificationSchema
}
function MentionedInEventNotification({ notification, onClick }: MentionedInEventNotificationProps) {
  const { event } = notification

  return (
    <Link to={`/calendar?event=${event.id}&date=${formatDate(event.date, 'yyyy-MM-dd')}&view=month`} onClick={onClick}>
      <Trans
        i18nKey="notification.mentioned-in-event"
        components={{
          author: <span className="text-primary" />,
          event: <span className="text-primary" />,
        }}
        values={{
          'author': event.author?.firstName ?? '',
          'event-title': event.title,
        }}
      />
    </Link>
  )
}

interface InvitedToEventNotificationProps extends BaseNotificationProps {
  notification: EventNotificationSchema
}
function InvitedToEventNotification({ notification, onClick }: InvitedToEventNotificationProps) {
  const { event } = notification

  return (
    <Link to={`/calendar?event=${event.id}&date=${formatDate(event.date, 'yyyy-MM-dd')}&view=month`} onClick={onClick}>
      <Trans
        i18nKey="notification.invited-to-event"
        components={{
          author: <span className="text-primary" />,
          event: <span className="text-primary" />,
        }}
        values={{
          'author': event.author?.firstName ?? '',
          'event-title': event.title,
        }}
      />
    </Link>
  )
}
interface NotificationProps {
  notification: NotificationSchema
}

export default function Notification({ notification }: NotificationProps) {
  const { mutate: archiveNotification } = useArchiveNotification(notification.id)

  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation()
    archiveNotification()
  }

  const onDiscard = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    archiveNotification()
  }

  // eslint-disable-next-line react/no-nested-component-definitions
  const NotificationComponent = () => {
    switch (notification.type) {
      case 'NEW_COMMENT':
        return <NewCommentNotification notification={notification} onClick={onClick} />
      case 'MENTIONED_IN_COMMENT':
        return <MentionedInCommentNotification notification={notification} onClick={onClick} />
      case 'MENTIONED_IN_POST':
        return <MentionedInPostNotification notification={notification} onClick={onClick} />
      case 'NEW_REACTION':
        return <NewReactionNotification notification={notification} onClick={onClick} />
      case 'MENTIONED_IN_EVENT':
        return <MentionedInEventNotification notification={notification} onClick={onClick} />
      case 'INVITED_TO_EVENT':
        return <InvitedToEventNotification notification={notification} onClick={onClick} />
      default:
        return null
    }
  }

  return (
    <div className="flex items-center justify-between w-full">
      <NotificationComponent />

      <Button variant="ghost" size="icon" onClick={onDiscard} className="hover:text-destructive-foreground hover:bg-transparent">
        <X className="size-4 text-bold" />
      </Button>
    </div>
  )
}
