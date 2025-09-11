import { RelationDto } from '../contracts/relations.contract'
import { Relation } from '../relations.entity'

export function relationToDto(relation: Relation): RelationDto {
  return {
    id: relation.id,
    type: relation.type,
    startedAt: relation.startedAt,
    endedAt: relation.endedAt,
    createdAt: relation.createdAt,
    updatedAt: relation.updatedAt,
    member1: {
      id: relation.member1.id,
      firstName: relation.member1.firstName,
      lastName: relation.member1.lastName,
    },
    member2: {
      id: relation.member2.id,
      firstName: relation.member2.firstName,
      lastName: relation.member2.lastName,
    },
  }
}
