import { EntityManager } from '@mikro-orm/postgresql'

import { Injectable, NotFoundException } from '@nestjs/common'
import { isSameDay } from 'date-fns'
import { EventType } from '../events/events.entity'
import { EventsService } from '../events/events.service'
import { CreateRelationDto, RelationDto, UpdateRelationDto } from './contracts/relations.contract'
import { relationToDto } from './mappers/relations.mapper'
import { Relation, RelationType } from './relations.entity'

const relationPopulate = [
  'member1',
  'member2',
] as const

@Injectable()
export class RelationsService {
  constructor(
    private readonly em: EntityManager,
    private readonly eventsService: EventsService,
  ) {}

  async getById(id: string): Promise<RelationDto> {
    const relation = await this.em.findOne(Relation, { id }, { populate: relationPopulate })

    if (!relation) {
      throw new NotFoundException('Relation not found')
    }

    return relationToDto(relation)
  }

  async create(data: CreateRelationDto): Promise<Relation> {
    const relation = this.em.create(Relation, {
      type: data.type,
      // Ensure uniqueness by always creating the relation in the same order for spouses and partners
      ...(data.member1Id < data.member2Id || data.type === RelationType.PARENT
        ? { member1: data.member1Id, member2: data.member2Id }
        : { member1: data.member2Id, member2: data.member1Id }
      ),
      startedAt: data.startedAt || null,
      endedAt: data.endedAt || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await this.em.persistAndFlush(relation)

    await this.syncSpouseAnniversary(relation.id)

    return relation
  }

  async update(id: string, data: UpdateRelationDto): Promise<Relation> {
    const relation = await this.em.findOne(Relation, { id })

    if (!relation) {
      throw new NotFoundException('Relation not found')
    }

    if (data.startedAt !== undefined) {
      relation.startedAt = data.startedAt ?? null
    }
    if (data.endedAt !== undefined) {
      relation.endedAt = data.endedAt ?? null
    }

    await this.em.persistAndFlush(relation)

    await this.syncSpouseAnniversary(relation.id)

    return relation
  }

  async remove(id: string): Promise<void> {
    const relation = await this.em.findOne(Relation, { id })

    if (!relation) {
      throw new NotFoundException('Relation not found')
    }

    const anniversary = await this.eventsService.findRelationAnniversary(id)
    if (anniversary) {
      await this.eventsService.remove(anniversary.id)
    }

    await this.em.removeAndFlush(relation)
  }

  private async syncSpouseAnniversary(relationId: string): Promise<void> {
    const relation = await this.em.findOne(Relation, { id: relationId }, { populate: relationPopulate })

    if (!relation || relation.type !== RelationType.SPOUSE) {
      return
    }

    const existing = await this.eventsService.findRelationAnniversary(relation.id)
    const shouldExist = !!relation.startedAt && !relation.endedAt

    if (!shouldExist) {
      if (existing) {
        await this.eventsService.remove(existing.id)
      }
      return
    }

    const title = buildAnniversaryTitle(relation)

    if (existing) {
      const dateChanged = !isSameDay(relation.startedAt!, existing.startDate)

      await this.eventsService.update(existing.id, {
        ...(dateChanged
          ? {
              startDate: relation.startedAt!,
              endDate: relation.startedAt!,
              allDay: true,
            }
          : {}),
        guestIds: [relation.member2.id],
      })
      return
    }

    await this.eventsService.create({
      createdById: relation.member1.id,
      guestIds: [relation.member2.id],
      title,
      startDate: relation.startedAt!,
      endDate: relation.startedAt!,
      allDay: true,
      type: EventType.ANNIVERSARY,
      recurrence: { freq: 'YEARLY' },
      public: true,
      relationId: relation.id,
    })
  }
}

function buildAnniversaryTitle(relation: Relation): string {
  return `${relation.member1.firstName} & ${relation.member2.firstName}`
}
