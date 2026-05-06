import type { CommentNotificationSchema, NotificationSchema, PostNotificationSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { X } from '@lonestone/ui/icons'
import { Trans } from 'react-i18next'
import { Link } from 'react-router'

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
interface NotificationProps {
  notification: NotificationSchema
}

export default function Notification({ notification }: NotificationProps) {
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation()
    console.log('viewed')
  }

  const onDiscard = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    console.log('discarded')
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
      default:
        return null
    }
  }

  return (
    <div className="flex items-center justify-between w-full">
      <NotificationComponent />

      <Button variant="ghost" size="icon" onClick={onDiscard} className="hover:text-destructive-foreground">
        <X className="size-4 text-bold" />
      </Button>
    </div>
  )
}
