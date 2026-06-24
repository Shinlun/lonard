import { EntityManager, FilterQuery } from '@mikro-orm/core'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { endOfMonth, startOfMonth } from 'date-fns'
import { MediaService } from '../media/media.service'
import { NotificationType } from '../notifications/notifications.entity'
import { NotificationsService } from '../notifications/notifications.service'
import { Post } from '../posts/entities/posts.entity'
import { Relation } from '../relations/relations.entity'
import { CreateEventDto, EventDto, UpdateEventDto } from './contracts/events.contract'
import { Event, EventType } from './events.entity'
import { eventToDto } from './mappers/events.mapper'

const eventPopulate = ['createdBy', 'createdBy.avatar', 'guests', 'guests.avatar', 'post'] as const

@Injectable()
export class EventsService {
  constructor(
    private readonly em: EntityManager,
    private readonly mediaService: MediaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getAll(memberId: string, date?: Date): Promise<EventDto[]> {
    const and: FilterQuery<Event>[] = [
      this.getVisibilityWhere(memberId),
    ]

    const startOfMonthDate = date ? startOfMonth(date) : undefined
    const endOfMonthDate = date ? endOfMonth(date) : undefined

    if (startOfMonthDate && endOfMonthDate) {
      and.push({
        $or: [
          {
            $and: [
              { startDate: { $gte: startOfMonthDate } },
              { startDate: { $lte: endOfMonthDate } },
            ],
          },
          {
            $and: [
              { endDate: { $gte: startOfMonthDate } },
              { endDate: { $lte: endOfMonthDate } },
            ],
          },
          {
            $and: [
              { startDate: { $lte: startOfMonthDate } },
              { endDate: { $gte: endOfMonthDate } },
            ],
          },
          {
            $and: [
              { recurrence: { $ne: null } },
            ],
          },
        ],
      })
    }

    const events = await this.em.find(Event, { $and: and }, {
      populate: eventPopulate,
      orderBy: {
        startDate: 'ASC',
        createdAt: 'DESC',
      },
    })

    return Promise.all(events.map(event => this.getEventDto(event)))
  }

  async getById(id: string, memberId: string): Promise<EventDto> {
    const where: FilterQuery<Event> = {
      $and: [
        { id },
        this.getVisibilityWhere(memberId),
      ],
    }

    const event = await this.em.findOne(
      Event,
      where,
      { populate: eventPopulate },
    )

    if (!event) {
      throw new NotFoundException('Event not found')
    }

    return this.getEventDto(event)
  }

  async find(conditions: FilterQuery<Event>) {
    const results = await this.em.find(Event, conditions)

    return Promise.all(results.map(event => this.getEventDto(event)))
  }

  async findMemberBirthday(memberId: string) {
    const birthday = await this.em.findOne(Event, {
      createdBy: { id: memberId },
      type: EventType.BIRTHDAY,
    }, { populate: eventPopulate })

    return birthday ? this.getEventDto(birthday) : undefined
  }

  async findRelationAnniversary(relationId: string) {
    const anniversary = await this.em.findOne(Event, {
      relation: { id: relationId },
      type: EventType.ANNIVERSARY,
    }, { populate: eventPopulate })

    return anniversary ? this.getEventDto(anniversary) : undefined
  }

  async create(input: CreateEventDto & { createdById: string, relationId?: string, postId?: string }): Promise<EventDto> {
    this.validateDates(input.startDate, input.endDate)

    const event = this.em.create(Event, {
      title: input.title,
      description: input.description ?? null,
      startDate: input.startDate,
      endDate: input.endDate,
      allDay: input.allDay ?? false,
      type: input.type ?? EventType.EVENT,
      recurrence: input.recurrence ?? null,
      public: input.public ?? true,
      createdBy: input.createdById,
      relation: input.relationId ? this.em.getReference(Relation, input.relationId) : null,
      post: input.postId ? this.em.getReference(Post, input.postId) : null,
      guests: input.guestIds ?? [],
      createdAt: new Date(),
    })

    await this.em.persistAndFlush(event)

    const description = event.description
    if (description) {
      await this.createMentionsNotifications(description, event.id, input.createdById)
    }

    if (input.type !== EventType.ANNIVERSARY) {
      for (const guestId of input.guestIds ?? []) {
        await this.createInvitedToEventNotifications(event.id, guestId, input.createdById)
      }
    }

    return this.getById(event.id, input.createdById)
  }

  async update(id: string, input: UpdateEventDto): Promise<EventDto> {
    const event = await this.em.findOne(
      Event,
      { id },
      { populate: eventPopulate },
    )

    if (!event) {
      throw new NotFoundException('Event not found')
    }

    const nextStartDate = input.startDate ?? event.startDate
    const nextEndDate = input.endDate ?? event.endDate
    this.validateDates(nextStartDate, nextEndDate)

    const { guestIds, ...payload } = input

    this.em.assign(event, payload)

    if (guestIds) {
      this.em.assign(event, { guests: guestIds })
    }

    await this.em.flush()

    const description = event.description
    if (description) {
      await this.createMentionsNotifications(description, event.id)
    }

    if (event.type !== EventType.ANNIVERSARY) {
      for (const guestId of input.guestIds ?? []) {
        await this.createInvitedToEventNotifications(event.id, guestId, event.createdBy.id)
      }
    }

    return this.getEventDto(event)
  }

  async remove(id: string): Promise<void> {
    const event = await this.em.findOne(Event, { id })

    if (!event) {
      throw new NotFoundException('Event not found')
    }

    const notifications = await this.notificationsService.getNotificationsByTargetId(event.id)
    for (const notification of notifications) {
      await this.notificationsService.remove(notification.id)
    }
    await this.em.removeAndFlush(event)
  }

  private getVisibilityWhere(memberId: string): FilterQuery<Event> {
    return {
      $or: [
        { public: true },
        { createdBy: { id: memberId } },
        { guests: { id: memberId } },
      ],
    }
  }

  private validateDates(startDate: Date, endDate: Date): void {
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be greater than or equal to startDate')
    }
  }

  private async getEventDto(event: Event): Promise<EventDto> {
    const createdByAvatarUrl = event.createdBy.avatar
      ? await this.mediaService.getFileUrl(event.createdBy.avatar.id)
      : undefined
    const guestAvatarUrlsById: Record<string, string | undefined> = {}

    for (const guest of event.guests) {
      guestAvatarUrlsById[guest.id] = guest.avatar
        ? await this.mediaService.getFileUrl(guest.avatar.id)
        : undefined
    }

    return eventToDto(event, {
      createdByAvatarUrl,
      guestAvatarUrlsById,
    })
  }

  private async createMentionsNotifications(content: string, eventId: string, authorId?: string): Promise<void> {
    const mentions = content?.match(/\[(@[^\]]+)\]\([^)]+\)/g) ?? []
    const mentionIds = mentions.map(mention => mention.match(/\/members\/([^\]]+)\)/)?.[1]).filter(Boolean) as string[]

    for (const mentionId of mentionIds) {
      if (authorId && mentionId === authorId) {
        continue
      }

      await this.notificationsService.create({
        type: NotificationType.MENTIONED_IN_EVENT,
        targetId: eventId,
        memberId: mentionId,
      }, true)
    }
  }

  private async createInvitedToEventNotifications(eventId: string, memberId: string, authorId?: string): Promise<void> {
    if (authorId && memberId === authorId) {
      return
    }

    await this.notificationsService.create({
      type: NotificationType.INVITED_TO_EVENT,
      targetId: eventId,
      memberId,
    }, true)
  }
}
