import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller, NotFoundException, Session } from '@nestjs/common'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import z from 'zod'
import { CreateEventDto, createEventSchema, EventDto, eventSchema, UpdateEventDto, updateEventSchema } from './contracts/events.contract'
import { EventsService } from './events.service'

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @TypedRoute.Get('', z.array(eventSchema))
  async getAll(@Session() session: LoggedInBetterAuthSession): Promise<EventDto[]> {
    const memberId = this.getMemberId(session)
    return this.eventsService.getAll(memberId)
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
  async update(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateEventSchema) body: UpdateEventDto,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<EventDto> {
    const memberId = this.getMemberId(session)
    return this.eventsService.update(id, body, memberId)
  }

  @TypedRoute.Delete(':id')
  async remove(
    @TypedParam('id', z.uuid()) id: string,
    @Session() session: LoggedInBetterAuthSession,
  ): Promise<void> {
    const memberId = this.getMemberId(session)
    return this.eventsService.remove(id, memberId)
  }

  private getMemberId(session: LoggedInBetterAuthSession): string {
    if (!session.user.member) {
      throw new NotFoundException('MEMBER_NOT_FOUND')
    }

    return session.user.member.id
  }
}
