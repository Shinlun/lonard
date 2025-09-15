import { authUserToDto } from 'src/modules/auth/mappers/auth.mapper'
import { relationToDto } from 'src/modules/relations/mappers/relations.mapper'
import { MemberDto } from '../contracts/members.contract'
import { Member } from '../members.entity'

export function memberToDto(member: Member, generation?: number, avatarUrl?: string): MemberDto {
  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    maidenName: member.maidenName,
    nickname: member.nickname,
    gender: member.gender,
    address: member.address,
    city: member.city,
    zip: member.zip,
    country: member.country,
    phoneNumber: member.phoneNumber,
    birthDate: member.birthDate,
    deathDate: member.deathDate,
    generation: generation ?? 0,
    authUser: member.authUser
      ? authUserToDto(member.authUser)
      : undefined,
    avatar: avatarUrl,
    relations: member.relations.map(relationToDto),
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
    createdBy: member.createdBy?.id,
  }
}
