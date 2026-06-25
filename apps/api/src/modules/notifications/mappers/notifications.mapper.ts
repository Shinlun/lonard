import { Event } from 'src/modules/events/events.entity'
import { Comment } from 'src/modules/posts/entities/comments.entity'
import { Post } from 'src/modules/posts/entities/posts.entity'
import { Reaction } from 'src/modules/reactions/entities/reactions.entity'
import { CommentNotificationDto, EventNotificationDto, NotificationDto, PostNotificationDto, ReactionNotificationDto } from '../contracts/notifications.contract'
import { Notification, NotificationType } from '../notifications.entity'

export function notificationToDto(notification: Notification, post?: Post, comment?: Comment, event?: Event, reaction?: Reaction, reactedOn?: Post | Comment): NotificationDto | undefined {
  switch (notification.type) {
    case NotificationType.MENTIONED_IN_POST:
      return post ? notificationToPostNotificationDto(notification, post) : undefined
    case NotificationType.NEW_COMMENT:
    case NotificationType.MENTIONED_IN_COMMENT:
      return comment ? notificationToCommentNotificationDto(notification, comment) : undefined
    case NotificationType.MENTIONED_IN_EVENT:
    case NotificationType.INVITED_TO_EVENT:
      return event ? notificationToEventNotificationDto(notification, event) : undefined
    case NotificationType.NEW_REACTION:
      return reaction && reactedOn ? notificationToReactionNotificationDto(notification, reaction, reactedOn) : undefined
    default:
      throw new Error('Notification type not supported')
  }
}

function notificationToPostNotificationDto(notification: Notification, post: Post): PostNotificationDto {
  if (![NotificationType.MENTIONED_IN_POST].includes(notification.type)) {
    throw new Error('Notification is not a post notification')
  }

  return {
    ...notification,
    type: notification.type as NotificationType.MENTIONED_IN_POST,
    post: {
      id: post.id,
      title: post.title ?? '',
      author: {
        id: post.author?.id ?? '',
        firstName: post.author?.firstName ?? '',
        lastName: post.author?.lastName ?? '',
        nickname: post.author?.nickname ?? '',
      },
    },
  }
}

function notificationToCommentNotificationDto(notification: Notification, comment: Comment): CommentNotificationDto {
  if (![NotificationType.MENTIONED_IN_COMMENT, NotificationType.NEW_COMMENT].includes(notification.type)) {
    throw new Error('Notification is not a comment notification')
  }

  return {
    ...notification,
    type: notification.type as (NotificationType.MENTIONED_IN_COMMENT | NotificationType.NEW_COMMENT),
    comment: {
      id: comment.id,
      post: {
        id: comment.post.id,
        title: comment.post.title ?? '',
      },
      author: {
        id: comment.author?.id ?? '',
        firstName: comment.author?.firstName ?? '',
        lastName: comment.author?.lastName ?? '',
        nickname: comment.author?.nickname ?? '',
      },
    },
  }
}

function notificationToEventNotificationDto(notification: Notification, event: Event): EventNotificationDto {
  if (![NotificationType.MENTIONED_IN_EVENT, NotificationType.INVITED_TO_EVENT].includes(notification.type)) {
    throw new Error('Notification is not a event notification')
  }

  return {
    ...notification,
    type: notification.type as (NotificationType.MENTIONED_IN_EVENT | NotificationType.INVITED_TO_EVENT),
    event: {
      id: event.id,
      title: event.title,
      date: event.startDate,
      author: {
        id: event.createdBy?.id ?? '',
        firstName: event.createdBy?.firstName ?? '',
        lastName: event.createdBy?.lastName ?? '',
        nickname: event.createdBy?.nickname ?? '',
      },
    },
  }
}

function notificationToReactionNotificationDto(notification: Notification, reaction: Reaction, reactedOn: Post | Comment): ReactionNotificationDto {
  if (![NotificationType.NEW_REACTION].includes(notification.type)) {
    throw new Error('Notification is not a reaction notification')
  }

  return {
    ...notification,
    type: notification.type as NotificationType.NEW_REACTION,
    reaction: {
      id: reaction.id,
      type: reaction.type,
      author: {
        id: reaction.member?.id ?? '',
        firstName: reaction.member?.firstName ?? '',
        lastName: reaction.member?.lastName ?? '',
        nickname: reaction.member?.nickname ?? '',
      },
      post: reactedOn instanceof Post
        ? {
            id: reactedOn.id,
            title: reactedOn.title,
          }
        : null,
      comment: reactedOn instanceof Comment
        ? {
            id: reactedOn.id,
            postId: reactedOn.post.id,
          }
        : null,
    },
  }
}
