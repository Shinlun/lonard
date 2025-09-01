import { createFilterQueryStringSchema, createPaginationQuerySchema, createSortingQueryStringSchema, paginatedSchema } from '@lonestone/nzoth/server'
import { Role } from 'src/modules/auth/auth.entity'
import { z } from 'zod'
import { createRelationSchema, relationSchema } from '../../relations/contracts/relations.contract'

export const userSchema = z.object({
  id: z.uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  email: z.email().optional(),
  username: z.string().nullable(),
  displayUsername: z.string().nullable(),
  role: z.enum(Role),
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

export const createUserSchema = userSchema.pick({
  firstName: true,
  lastName: true,
  email: true,
  username: true,
  role: true,
}).extend({
  password: z.string(),
  relations: z.array(createRelationSchema.pick({
    type: true,
  }).extend({
    userId: z.uuid(),
  })).optional(),
}).meta({
  title: 'CreateUserSchema',
  description: 'Schema for creating a user',
})

export const updateUserSchema = createUserSchema.partial().omit({
  password: true,
}).meta({
  title: 'UpdateUserSchema',
  description: 'Schema for updating a user',
})

export const banUserSchema = userSchema.pick({
  banReason: true,
  banExpires: true,
}).meta({
  title: 'BanUserSchema',
  description: 'Schema for banning a user',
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

export type UserDto = z.infer<typeof userSchema>
export type CreateUserDto = z.infer<typeof createUserSchema>
export type UpdateUserDto = z.infer<typeof updateUserSchema>
export type BanUserDto = z.infer<typeof banUserSchema>
export type PaginatedUserDTO = z.infer<typeof userPaginatedSchema>
