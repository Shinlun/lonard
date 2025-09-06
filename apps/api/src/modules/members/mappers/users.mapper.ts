import { authUserToDto } from 'src/modules/auth/mappers/auth.mapper'
import { relationToDto } from 'src/modules/relations/mappers/relations.mapper'
import { MemberDto } from '../contracts/members.contract'
import { Member } from '../members.entity'

export function memberToDto(member: Member, avatarUrl?: string): MemberDto {
  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    authUser: member.authUser
      ? authUserToDto(member.authUser)
      : undefined,
    avatar: avatarUrl,
    uiPreferences: member.uiPreferences,
    relations: member.relations.map(relationToDto),
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  }
}
