import type { CommentNotificationSchema, NotificationSchema } from '@lonestone/openapi-generator'

interface NewCommentNotificationProps {
  notification: CommentNotificationSchema
}

function NewCommentNotification({ notification }: NewCommentNotificationProps) {
  const { author, post } = notification.comment

  return (
    <div>
      <p>
        {author.firstName}
        {' '}
        {author.lastName}
        {' '}
        commented on your post
        {' '}
        {post.title}
      </p>
    </div>
  )
}

interface MentionedInCommentNotificationProps {
  notification: CommentNotificationSchema
}

function MentionedInCommentNotification({ notification }: MentionedInCommentNotificationProps) {
  const { author, post } = notification.comment

  return (
    <div>
      <p>
        {author.firstName}
        {' '}
        {author.lastName}
        {' '}
        mentioned you in a comment on post
        {' '}
        {post.title}
      </p>
    </div>
  )
}
interface NotificationProps {
  notification: NotificationSchema
}

export default function Notification({ notification }: NotificationProps) {
  switch (notification.type) {
    case 'NEW_COMMENT':
      return <NewCommentNotification notification={notification} />
    case 'MENTIONED_IN_COMMENT':
      return <MentionedInCommentNotification notification={notification} />
    default:
      return null
  }
}
