import { relationToDto } from 'src/modules/relations/mappers/relations.mapper'
import { User } from '../../auth/auth.entity'
import { UserDTO } from '../contracts/users.contract'

export function userToDto(user: User): UserDTO {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    username: user.username,
    role: user.role,
    banned: user.banned,
    banReason: user.banReason,
    banExpires: user.banExpires,
    relations: user.relations.getItems().map(relationToDto),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}
