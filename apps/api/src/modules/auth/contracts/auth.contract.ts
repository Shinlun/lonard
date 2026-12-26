import { z } from 'zod'
import { Role } from '../auth.entity'

export const uiPreferencesSchema = z.object({
  theme: z.enum(['dark', 'light']),
  language: z.enum(['fr', 'en', 'it', 'kr', 'pl', 'system']),
  primaryColor: z.enum(['emerald', 'blue', 'violet', 'amber', 'rose']),
}).meta({
  title: 'UiPreferencesSchema',
  description: 'Schema for a member\'s ui preferences',
})

export const emailPreferencesSchema = z.object({
  newContent: z.boolean(),
  eventsReminders: z.boolean(),
  recaps: z.boolean(),
}).meta({
  title: 'EmailPreferencesSchema',
  description: 'Schema for a user\'s email preferences',
})

export const tourIdSchema = z.enum(['home', 'timeline', 'members', 'genealogy', 'profile']).meta({
  title: 'TourIdSchema',
  description: 'Identifier of a guided tour',
})

export const completedToursSchema = z.record(z.string(), z.string()).meta({
  title: 'CompletedToursSchema',
  description: 'Completed guided tours (tour ID -> completion date)',
})

export const userPreferencesSchema = z.object({
  userId: z.string(),
  uiPreferences: uiPreferencesSchema,
  emailPreferences: emailPreferencesSchema,
  completedTours: completedToursSchema,
}).meta({
  title: 'UserPreferencesSchema',
  description: 'Preferences of the current user, with their user ID',
})

export const authUserRoleSchema = z.enum(Role).meta({
  title: 'AuthUserRoleSchema',
  description: 'Schema for a role',
})

export const authUserSchema = z.object({
  id: z.string(),
  email: z.email(),
  role: authUserRoleSchema.default(Role.USER),
  banned: z.boolean(),
  banReason: z.string().nullable(),
  banExpires: z.date().nullable(),
  uiPreferences: uiPreferencesSchema,
  passwordModified: z.boolean(),
  emailPreferences: emailPreferencesSchema,
  completedTours: completedToursSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
}).meta({
  title: 'AuthUserSchema',
  description: 'Auth user',
})

export const createAuthUserSchema = authUserSchema.pick({
  email: true,
}).extend({
  role: authUserRoleSchema.default(Role.USER).optional(),
  password: z.string().optional(),
  language: uiPreferencesSchema.shape.language.exclude(['system']).optional(),
  emailPreferences: emailPreferencesSchema.optional(),
}).meta({
  title: 'CreateAuthUserSchema',
  description: 'Create auth user',
})

export const updateAuthUserSchema = createAuthUserSchema.partial().omit({
  password: true,
}).meta({
  title: 'UpdateAuthUserSchema',
  description: 'Update auth user',
})

export const banAuthUserSchema = authUserSchema.pick({
  banReason: true,
  banExpires: true,
}).meta({
  title: 'BanAuthUserSchema',
  description: 'Schema for banning a user',
})

export const updateUserUiPreferencesSchema = uiPreferencesSchema.partial().meta({
  title: 'UpdateUserUiPreferencesSchema',
  description: 'Schema for updating a user\'s ui preferences',
})

export const updateUserEmailPreferencesSchema = emailPreferencesSchema.partial().meta({
  title: 'UpdateUserEmailPreferencesSchema',
  description: 'Schema for updating a user\'s email preferences',
}).meta({
  title: 'UpdateUserEmailPreferencesSchema',
  description: 'Schema for updating a user\'s email preferences',
})

export type AuthUserDto = z.infer<typeof authUserSchema>
export type CreateAuthUserDto = z.infer<typeof createAuthUserSchema>
export type UpdateAuthUserDto = z.infer<typeof updateAuthUserSchema>
export type BanAuthUserDto = z.infer<typeof banAuthUserSchema>
export type UserPreferencesDto = z.infer<typeof userPreferencesSchema>
export type UpdateUserUiPreferencesDto = z.infer<typeof updateUserUiPreferencesSchema>
export type UpdateUserEmailPreferencesDto = z.infer<typeof updateUserEmailPreferencesSchema>

export type TourId = z.infer<typeof tourIdSchema>
