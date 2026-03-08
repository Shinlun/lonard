import { authUserToDto } from 'src/modules/auth/mappers/auth.mapper'
import { relationToDto } from 'src/modules/relations/mappers/relations.mapper'
import { MemberDto, MemberLightDto, MemberRelationDto } from '../contracts/members.contract'
import { Member } from '../members.entity'

export function memberToDto(member: Member, generation?: number, avatarUrl?: string, relations?: {
  parents?: MemberRelationDto[]
  spouse?: MemberRelationDto
  partner?: MemberRelationDto
  partners?: MemberRelationDto[]
  children?: MemberRelationDto[]
  siblings?: MemberRelationDto[]
}): MemberDto {
  const { parents, spouse, partner, partners, children, siblings } = relations || {
    parents: [],
    spouse: undefined,
    partner: undefined,
    partners: [],
    children: [],
    siblings: [],
  }

  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    birthName: member.birthName,
    nickname: member.nickname,
    gender: member.gender,
    address: member.address,
    city: member.city,
    zip: member.zip,
    country: member.country,
    phoneNumber: member.phoneNumber,
    email: member.email,
    birthDate: member.birthDate,
    deathDate: member.deathDate,
    generation: generation ?? 0,
    authUser: member.authUser
      ? authUserToDto(member.authUser)
      : undefined,
    avatar: avatarUrl,
    relations: member.relations.map(relationToDto),
    parents,
    spouse,
    partner,
    partners,
    children,
    siblings,
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
    createdBy: member.createdBy?.id,
  }
}

export function memberToLightDto(member: Member, avatarUrl?: string): MemberLightDto {
  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    nickname: member.nickname,
    gender: member.gender,
    birthDate: member.birthDate,
    deathDate: member.deathDate,
    avatar: avatarUrl,
  }
}
