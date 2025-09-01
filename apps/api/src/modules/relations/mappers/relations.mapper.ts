import { RelationDto } from '../contracts/relations.contract'
import { Relation } from '../relations.entity'

export function relationToDto(relation: Relation): RelationDto {
  return {
    id: relation.id,
    type: relation.type,
    createdAt: relation.createdAt,
    updatedAt: relation.updatedAt,
    user1: {
      id: relation.user1.id,
      name: relation.user1.name,
      firstName: relation.user1.firstName,
      lastName: relation.user1.lastName,
    },
    user2: {
      id: relation.user2.id,
      name: relation.user2.name,
      firstName: relation.user2.firstName,
      lastName: relation.user2.lastName,
    },
  }
}
