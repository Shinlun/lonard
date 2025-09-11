import { EntityManager } from '@mikro-orm/postgresql'

import { Injectable, NotFoundException } from '@nestjs/common'
import { CreateRelationDto } from './contracts/relations.contract'
import { Relation, RelationType } from './relations.entity'

@Injectable()
export class RelationsService {
  constructor(private readonly em: EntityManager) {}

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

  async remove(id: string): Promise<void> {
    const relation = await this.em.findOne(Relation, { id })

    if (!relation) {
      throw new NotFoundException('Relation not found')
    }

    await this.em.removeAndFlush(relation)
  }
}
