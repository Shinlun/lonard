import { createFilterQueryStringSchema, createPaginationQuerySchema, createSortingQueryStringSchema, paginatedSchema } from '@lonestone/nzoth/server'
import { authUserSchema, createAuthUserSchema, updateAuthUserSchema } from 'src/modules/auth/contracts/auth.contract'
import { z } from 'zod'
import { createRelationSchema, relationSchema } from '../../relations/contracts/relations.contract'

export const uiPreferencesSchema = z.object({
  theme: z.enum(['dark', 'light']),
  language: z.enum(['en', 'fr']),
}).meta({
  title: 'UiPreferencesSchema',
  description: 'Schema for a member\'s ui preferences',
})

export const memberSchema = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  authUser: authUserSchema.optional(),
  avatar: z.string().optional(),
  uiPreferences: uiPreferencesSchema,
  relations: z.array(relationSchema),
  createdAt: z.date(),
  updatedAt: z.date(),
}).meta({
  title: 'MemberSchema',
  description: 'Schema for a member',
})

export const createMemberSchema = memberSchema.pick({
  firstName: true,
  lastName: true,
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
  authUser: updateAuthUserSchema.optional(),
}).meta({
  title: 'UpdateMemberSchema',
  description: 'Schema for updating a member',
})

export const updateMemberUiPreferencesSchema = uiPreferencesSchema.partial().meta({
  title: 'UpdateMemberUiPreferencesSchema',
  description: 'Schema for updating a member\'s ui preferences',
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

export type MemberPagination = z.infer<typeof memberPaginationQuerySchema>
export type MemberSorting = z.infer<typeof memberSortingSchema>
export type MemberFiltering = z.infer<typeof memberFilteringSchema>

export type MemberDto = z.infer<typeof memberSchema>
export type CreateMemberDto = z.infer<typeof createMemberSchema>
export type UpdateMemberDto = z.infer<typeof updateMemberSchema>
export type UpdateMemberUiPreferencesDto = z.infer<typeof updateMemberUiPreferencesSchema>
export type PaginatedMemberDTO = z.infer<typeof memberPaginatedSchema>
