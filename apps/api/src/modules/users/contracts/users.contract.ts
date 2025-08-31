import { createFilterQueryStringSchema, createPaginationQuerySchema, createSortingQueryStringSchema, paginatedSchema } from '@lonestone/nzoth/server'
import { z } from 'zod'
import { relationSchema } from '../../relations/contracts/relations.contract'

export const userSchema = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.email().nullable(),
  username: z.string().nullable(),
  role: z.string(),
  banned: z.boolean(),
  banReason: z.string().nullable(),
  banExpires: z.date().nullable(),
  relations: z.array(relationSchema),
  createdAt: z.date(),
  updatedAt: z.date(),
}).meta({
  title: 'UserSchema',
  description: 'Schema for a user',
})

export const userPaginatedSchema = paginatedSchema(userSchema).meta({
  title: 'UserPaginatedSchema',
  description: 'Schema for a paginated list of users',
})

export const userPaginationQuerySchema = createPaginationQuerySchema()

// Sorting & filtering
export const enabledUserSortingKey = [
  'firstName',
  'lastName',
  'email',
  'createdAt',
] as const

export const userSortingSchema = createSortingQueryStringSchema(
  enabledUserSortingKey,
)

export const enabledUserFilteringKeys = [
  'firstName',
  'lastName',
  'email',
] as const

export const userFilteringSchema = createFilterQueryStringSchema(
  enabledUserFilteringKeys,
)

export type UserPagination = z.infer<typeof userPaginationQuerySchema>
export type UserSorting = z.infer<typeof userSortingSchema>
export type UserFiltering = z.infer<typeof userFilteringSchema>

export type UserDTO = z.infer<typeof userSchema>
export type PaginatedUserDTO = z.infer<typeof userPaginatedSchema>
