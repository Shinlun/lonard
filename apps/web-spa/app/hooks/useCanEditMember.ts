import type { MemberSchema } from '@lonestone/openapi-generator'
import { AuthUserRoleSchema } from '@lonestone/openapi-generator'
import { useMemo } from 'react'
import { authClient } from '@/lib/auth-client'

export default function useCanEditMember(member?: MemberSchema) {
  const { data: sessionData } = authClient.useSession()

  const { isMe, isAdmin, isCreatedBy } = useMemo(() => {
    if (!sessionData || !member) {
      return { isMe: false, isAdmin: false, isCreatedBy: false }
    }

    return {
      isMe: member.authUser?.id === sessionData?.user.id, // member is current user
      isAdmin: sessionData?.user.role === AuthUserRoleSchema.ADMIN, // current user is admin
      isCreatedBy: !member.authUser && member.createdBy === sessionData?.user.id, // current user created the accountless member
    }
  }, [member, sessionData])

  return { isMe, isCreatedBy, isManager: isMe || isCreatedBy, canEdit: isMe || isAdmin || isCreatedBy }
}
