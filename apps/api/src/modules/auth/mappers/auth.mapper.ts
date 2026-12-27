import { User } from '../auth.entity'
import { AuthUserDto } from '../contracts/auth.contract'

export function authUserToDto(authUser: User): AuthUserDto {
  return {
    id: authUser.id,
    email: authUser.email,
    role: authUser.role,
    banned: authUser.banned,
    banReason: authUser.banReason || null,
    banExpires: authUser.banExpires || null,
    uiPreferences: authUser.uiPreferences,
    passwordModified: authUser.passwordModified,
    emailPreferences: authUser.emailPreferences,
    completedTours: authUser.completedTours,
    createdAt: authUser.createdAt,
    updatedAt: authUser.updatedAt,
  }
}
