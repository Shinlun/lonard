import { reactionTypeSchema } from 'src/modules/reactions/contracts/reactions.contract'
import z from 'zod'
import { NotificationType } from '../notifications.entity'

export const notificationBaseSchema = z.object({
  id: z.uuid(),
  type: z.enum(NotificationType),
  targetId: z.uuid(),
  archivedAt: z.coerce.date().nullable(),
}).meta({
  title: 'NotificationSchema',
  description: 'Schema for a notification',
})

export const createNotificationSchema = notificationBaseSchema.omit({
  id: true,
  archivedAt: true,
}).extend({
  memberId: z.uuid(),
}).meta({
  title: 'CreateNotificationSchema',
  description: 'Schema for creating a notification',
})

export const postNotificationSchema = notificationBaseSchema.omit({ type: true }).extend({
  type: z.enum([NotificationType.MENTIONED_IN_POST]),
  post: z.object({
    id: z.uuid(),
    title: z.string().nullable(),
    author: z.object({
      id: z.uuid(),
      firstName: z.string(),
      lastName: z.string(),
      nickname: z.string().nullable(),
    }),
  }),
}).meta({
  title: 'PostNotificationSchema',
  description: 'Schema for a post notification',
})

export const commentNotificationSchema = notificationBaseSchema.omit({ type: true }).extend({
  type: z.enum([NotificationType.MENTIONED_IN_COMMENT, NotificationType.NEW_COMMENT]),
  comment: z.object({
    id: z.uuid(),
    post: z.object({
      id: z.uuid(),
      title: z.string().nullable(),
    }),
    author: z.object({
      id: z.uuid(),
      firstName: z.string(),
      lastName: z.string(),
      nickname: z.string().nullable(),
    }),
  }),
}).meta({
  title: 'CommentNotificationSchema',
  description: 'Schema for a comment notification',
})

export const eventNotificationSchema = notificationBaseSchema.omit({ type: true }).extend({
  type: z.enum([NotificationType.MENTIONED_IN_EVENT, NotificationType.INVITED_TO_EVENT]),
  event: z.object({
    id: z.uuid(),
    title: z.string(),
    date: z.coerce.date(),
    author: z.object({
      id: z.uuid(),
      firstName: z.string(),
      lastName: z.string(),
      nickname: z.string().nullable(),
    }),
  }),
}).meta({
  title: 'EventNotificationSchema',
  description: 'Schema for a event notification',
})

export const reactionNotificationSchema = notificationBaseSchema.omit({ type: true }).extend({
  type: z.enum([NotificationType.NEW_REACTION]),
  reaction: z.object({
    id: z.uuid(),
    type: reactionTypeSchema,
    author: z.object({
      id: z.uuid(),
      firstName: z.string(),
      lastName: z.string(),
      nickname: z.string().nullable(),
    }),
    post: z.object({
      id: z.uuid(),
      title: z.string().nullable(),
    }).nullable(),
    comment: z.object({
      id: z.uuid(),
      postId: z.uuid(),
    }).nullable(),
  }),
}).meta({
  title: 'ReactionNotificationSchema',
  description: 'Schema for a reaction notification',
})

export const notificationSchema = z.discriminatedUnion('type', [
  postNotificationSchema,
  commentNotificationSchema,
  eventNotificationSchema,
  reactionNotificationSchema,
]).meta({
  title: 'NotificationSchema',
  description: 'Schema for a notification',
})

export const notificationsSchema = z.array(notificationSchema).meta({
  title: 'NotificationsSchema',
  description: 'Schema for a list of notifications',
})

export type NotificationBaseDto = z.infer<typeof notificationBaseSchema>
export type CreateNotificationDto = z.infer<typeof createNotificationSchema>

export type PostNotificationDto = z.infer<typeof postNotificationSchema>
export type CommentNotificationDto = z.infer<typeof commentNotificationSchema>
export type EventNotificationDto = z.infer<typeof eventNotificationSchema>
export type ReactionNotificationDto = z.infer<typeof reactionNotificationSchema>

export type NotificationDto = z.infer<typeof notificationSchema>
