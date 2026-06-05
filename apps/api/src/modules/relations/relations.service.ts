import { EntityManager } from '@mikro-orm/postgresql'

import { Injectable, NotFoundException } from '@nestjs/common'
import { CreateRelationDto, RelationDto, UpdateRelationDto } from './contracts/relations.contract'
import { relationToDto } from './mappers/relations.mapper'
import { Relation, RelationType } from './relations.entity'

const relationPopulate = [
  'member1',
  'member2',
] as const

@Injectable()
export class RelationsService {
  constructor(private readonly em: EntityManager) {}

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

    return relation
  }

  async remove(id: string): Promise<void> {
    const relation = await this.em.findOne(Relation, { id })

    if (!relation) {
      throw new NotFoundException('Relation not found')
    }

    await this.em.removeAndFlush(relation)
  }
}
