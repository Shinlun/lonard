import { z } from 'zod'
import { EventType } from '../events.entity'

export const eventMemberSchema = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  nickname: z.string().nullable().optional(),
  avatar: z.string().optional(),
}).meta({
  title: 'EventMemberSchema',
  description: 'Schema for event member references',
})

export const eventRecurrenceSchema = z.object({
  freq: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
  interval: z.number().int().positive().optional(),
  count: z.number().int().positive().optional(),
  until: z.coerce.date().optional(),
  byweekday: z.array(z.number().int().min(0).max(6)).optional(),
}).meta({
  title: 'EventRecurrenceSchema',
  description: 'Schema for event recurrence',
})

export const eventPostSchema = z.object({
  id: z.uuid(),
  title: z.string().nullable(),
}).meta({
  title: 'EventPostSchema',
  description: 'Schema for a post linked to an event',
})

export const eventSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  createdAt: z.coerce.date(),
  allDay: z.boolean(),
  type: z.enum(EventType),
  recurrence: eventRecurrenceSchema.nullable(),
  public: z.boolean(),
  createdBy: eventMemberSchema,
  guests: z.array(eventMemberSchema),
  post: eventPostSchema.nullable(),
}).meta({
  title: 'EventSchema',
  description: 'Schema for an event',
})

export const createEventSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  allDay: z.boolean().optional(),
  type: z.enum(EventType).optional(),
  recurrence: eventRecurrenceSchema.nullable().optional(),
  public: z.boolean().optional(),
  guestIds: z.array(z.uuid()).optional(),
}).meta({
  title: 'CreateEventSchema',
  description: 'Schema for creating an event',
})

export const updateEventSchema = createEventSchema.partial().meta({
  title: 'UpdateEventSchema',
  description: 'Schema for updating an event',
})

export type EventMemberDto = z.infer<typeof eventMemberSchema>
export type EventPostDto = z.infer<typeof eventPostSchema>
export type EventRecurrenceDto = z.infer<typeof eventRecurrenceSchema>
export type EventDto = z.infer<typeof eventSchema>
export type CreateEventDto = z.infer<typeof createEventSchema>
export type UpdateEventDto = z.infer<typeof updateEventSchema>
