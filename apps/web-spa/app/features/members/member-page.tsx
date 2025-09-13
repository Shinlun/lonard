import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { useParams } from 'react-router'
import { useGetMemberById } from '@/queries/members'

export default function MemberPage() {
  const { id } = useParams<{ id: string }>()

  const { data: member, isLoading: isLoadingMember, isError: isErrorMember } = useGetMemberById(id!)

  if (isLoadingMember) {
    return <div>Loading...</div>
  }

  if (isErrorMember) {
    return <div>Error...</div>
  }

  if (!member) {
    return <div>Member not found</div>
  }

  return (
    <>
      <div className="flex gap-4 border-b border-foreground">
        <div className="flex flex-col gap-4">
          <Avatar className="h-34 w-34 text-4xl outline-2 outline-foreground">
            <AvatarImage src={member.avatar} />
            <AvatarFallback>
              {member.firstName.charAt(0)}
              {member.lastName.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-1">
            <p className="text-lg flex items-start gap-2">
              {member.firstName}
              {' '}
              {member.lastName}
            </p>
            <p className="text-md text-muted-foreground">
              {member.nickname}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
