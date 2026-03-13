import { TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, NotFoundException, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { EventAuthor } from '../auth/auth.decorator'
import { CreateEventDto, createEventSchema, EventDto, eventSchema, UpdateEventDto, updateEventSchema } from './contracts/events.contract'
import { EventsService } from './events.service'

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @TypedRoute.Get('', z.array(eventSchema))
  async getAll(
    @Session() session: LoggedInBetterAuthSession,
    @TypedQuery('date', z.coerce.date().optional()) date: Date | undefined,
  ): Promise<EventDto[]> {
    const memberId = this.getMemberId(session)
    return this.eventsService.getAll(memberId, date)
  }

  @TypedRoute.Get(':id', eventSchema)
  async getById(
    @TypedParam('id', z.uuid()) id: string,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<EventDto> {
    const memberId = this.getMemberId(session)
    return this.eventsService.getById(id, memberId)
  }

  @TypedRoute.Post('', eventSchema)
  async create(
    @TypedBody(createEventSchema) body: CreateEventDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<EventDto> {
    const memberId = this.getMemberId(session)
    return this.eventsService.create({
      ...body,
      createdById: memberId,
    })
  }

  @TypedRoute.Patch(':id', eventSchema)
  @EventAuthor({ source: 'params', key: 'id' })
  async update(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateEventSchema) body: UpdateEventDto,
  ): Promise<EventDto> {
    return this.eventsService.update(id, body)
  }

  @TypedRoute.Delete(':id')
  @EventAuthor({ source: 'params', key: 'id' })
  async remove(
    @TypedParam('id', z.uuid()) id: string,
  ): Promise<void> {
    return this.eventsService.remove(id)
  }

  private getMemberId(session: LoggedInBetterAuthSession): string {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }

    return session.user.member.id
  }
}
