import { relationToDto } from 'src/modules/relations/mappers/relations.mapper'
import { User } from '../../auth/auth.entity'
import { UserDto } from '../contracts/users.contract'

export function userToDto(user: User): UserDto {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    username: user.username,
    displayUsername: user.displayUsername,
    role: user.role,
    banned: user.banned,
    banReason: user.banReason,
    banExpires: user.banExpires,
    relations: user.relations.map(relationToDto),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}
