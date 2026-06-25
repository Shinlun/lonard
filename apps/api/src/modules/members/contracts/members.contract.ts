import { createFilterQueryStringSchema, createPaginationQuerySchema, createSortingQueryStringSchema, paginatedSchema } from '@lonestone/nzoth/server'
import { authUserSchema, createAuthUserSchema, updateAuthUserSchema } from 'src/modules/auth/contracts/auth.contract'
import { z } from 'zod'
import { createRelationSchema, relationSchema } from '../../relations/contracts/relations.contract'
import { MemberGender } from '../members.entity'

export const memberGenderSchema = z.enum(MemberGender).meta({
  title: 'MemberGenderSchema',
  description: 'Schema for a member\'s gender',
})

export const memberLightSchema = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  nickname: z.string().nullable().optional(),
  avatar: z.string().optional(),
  gender: memberGenderSchema,
  birthDate: z.coerce.date().nullable(),
  deathDate: z.coerce.date().nullable(),
}).meta({
  title: 'MemberLightSchema',
  description: 'Light schema for a member - used for relations',
})

export const memberRelationSchema = z.object({
  id: z.uuid(),
  startedAt: z.coerce.date().nullable(),
  endedAt: z.coerce.date().nullable(),
  member: memberLightSchema,
}).meta({
  title: 'MemberRelationSchema',
  description: 'Schema for a member relation',
})

export const memberSchema = z.object({
  id: z.uuid(),
  firstName: z.string().min(1, 'First name must be at least 1 character'),
  lastName: z.string().min(1, 'Last name must be at least 1 character'),
  birthName: z.string().nullable().optional(),
  nickname: z.string().nullable().optional(),
  gender: memberGenderSchema,
  address: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  zip: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  phoneNumber: z.string().nullable().optional(),
  email: z.literal('').or(z.email('Invalid email address')).nullable().optional(),
  birthDate: z.coerce.date().nullable().optional(),
  deathDate: z.coerce.date().nullable().optional(),
  authUser: authUserSchema.optional(),
  avatar: z.string().optional(),
  relations: z.array(relationSchema),
  parents: z.array(memberRelationSchema).optional(),
  spouse: memberRelationSchema.optional(),
  partner: memberRelationSchema.optional(),
  partners: z.array(memberRelationSchema).optional(),
  children: z.array(memberRelationSchema).optional(),
  siblings: z.array(memberRelationSchema).optional(),
  generation: z.number().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  createdBy: z.uuid().optional(),
}).meta({
  title: 'MemberSchema',
  description: 'Schema for a member',
})

export const genealogyTreeItemSchema = z.object({
  id: z.uuid(),
  partners: z.array(z.uuid()),
  pastPartners: z.array(z.uuid()),
  siblings: z.array(z.uuid()),
  parents: z.array(z.uuid()),
  children: z.array(z.uuid()),
  member: memberLightSchema,
}).meta({
  title: 'GenealogyTreeItemSchema',
  description: 'Schema for a genealogy tree',
})

export const createMemberSchema = memberSchema.pick({
  firstName: true,
  lastName: true,
  gender: true,
  birthName: true,
  nickname: true,
  address: true,
  city: true,
  zip: true,
  country: true,
  phoneNumber: true,
  email: true,
  birthDate: true,
  deathDate: true,
}).extend({
  relations: z.array(createRelationSchema.pick({
    type: true,
  }).extend({
    memberId: z.uuid(),
  })).optional(),
  authUser: createAuthUserSchema.optional().meta({
    description: 'Pass an auth user create input if the member should also have an account',
  }),
}).meta({
  title: 'CreateMemberSchema',
  description: 'Schema for creating a member',
})

export const updateMemberSchema = createMemberSchema.partial().extend({
  authUser: createAuthUserSchema.or(updateAuthUserSchema).optional(),
  createdBy: z.uuid().optional(),
}).meta({
  title: 'UpdateMemberSchema',
  description: 'Schema for updating a member',
})

export const memberPaginatedSchema = paginatedSchema(memberSchema).meta({
  title: 'MemberPaginatedSchema',
  description: 'Schema for a paginated list of members',
})

export const memberPaginationQuerySchema = createPaginationQuerySchema()

// Sorting & filtering
export const enabledMemberSortingKey = [
  'firstName',
  'lastName',
  'email',
  'createdAt',
] as const

export const memberSortingSchema = createSortingQueryStringSchema(
  enabledMemberSortingKey,
)

export const enabledMemberFilteringKeys = [
  'firstName',
  'lastName',
  'email',
] as const

export const memberFilteringSchema = createFilterQueryStringSchema(
  enabledMemberFilteringKeys,
)

export const membersStatsSchema = z.object({
  membersCount: z.number(),
  generationsCount: z.number(),
  oldestMember: z.object({
    id: z.uuid(),
    birthDate: z.coerce.date(),
    name: z.string(),
    gender: memberGenderSchema.optional(),
  }).optional(),
  youngestMember: z.object({
    id: z.uuid(),
    birthDate: z.coerce.date(),
    name: z.string(),
    gender: memberGenderSchema.optional(),
  }).optional(),
}).meta({
  title: 'MembersStatsSchema',
  description: 'Schema for members stats',
})

export type MemberPagination = z.infer<typeof memberPaginationQuerySchema>
export type MemberSorting = z.infer<typeof memberSortingSchema>
export type MemberFiltering = z.infer<typeof memberFilteringSchema>

export type MemberDto = z.infer<typeof memberSchema>
export type MemberLightDto = z.infer<typeof memberLightSchema>
export type MemberRelationDto = z.infer<typeof memberRelationSchema>
export type CreateMemberDto = z.infer<typeof createMemberSchema>
export type UpdateMemberDto = z.infer<typeof updateMemberSchema>
export type PaginatedMemberDto = z.infer<typeof memberPaginatedSchema>
export type MembersStatsDto = z.infer<typeof membersStatsSchema>
export type GenealogyTreeItemDto = z.infer<typeof genealogyTreeItemSchema>
export type GenealogyTreeDto = GenealogyTreeItemDto[]
