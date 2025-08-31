import { RelationDTO } from '../contracts/relations.contract'
import { Relation } from '../relations.entity'

export function relationToDto(relation: Relation): RelationDTO {
  return {
    id: relation.id,
    type: relation.type,
    createdAt: relation.createdAt,
    updatedAt: relation.updatedAt,
    user: {
      id: relation.user.id,
      firstName: relation.user.firstName,
      lastName: relation.user.lastName,
    },
    targetUser: {
      id: relation.targetUser.id,
      firstName: relation.targetUser.firstName,
      lastName: relation.targetUser.lastName,
    },
  }
}
