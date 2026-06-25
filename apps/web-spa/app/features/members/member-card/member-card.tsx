import type { MemberSchema } from '@lonestone/openapi-generator'
import type { CardProps } from '@lonestone/ui/components/primitives/card'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Card, CardHeader } from '@lonestone/ui/components/primitives/card'
import { Cake } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { isToday } from 'date-fns'
import { useMemo } from 'react'
import { genderColors, useColor } from '@/hooks/useColors'

interface MemberCardProps extends CardProps {
  member: MemberSchema
}

export default function MemberCard({ member, className, ...props }: MemberCardProps) {
  const generationColor = useColor(member.generation || 0)

  const isBirthday = useMemo(() => {
    if (!member.birthDate) {
      return false
    }

    const nextBirthday = new Date(member.birthDate)
    nextBirthday.setFullYear(new Date().getFullYear())

    return isToday(nextBirthday)
  }, [member.birthDate])

  return (
    <Card
      className={cn(
        'w-80 relative overflow-hidden',
        isBirthday && 'border border-orange-300',
        className,
      )}
      {...props}
    >
      {typeof member.generation === 'number' && member.generation > 0
        && (
          <p className="absolute right-0 top-0 w-12 h-5 grid place-items-center rounded-bl-sm text-xs" style={{ backgroundColor: generationColor }}>
            Gen
            {' '}
            {member.generation}
          </p>
        )}

      <CardHeader>
        <div className="flex items-center gap-2">
          <Avatar className={cn(
            'h-18 w-18',
            `border border-${genderColors[member.gender]}`,
          )}
          >
            <AvatarImage src={member.avatar} />
            <AvatarFallback>
              {member.firstName.charAt(0)}
              {member.lastName.charAt(0)}
            </AvatarFallback>
          </Avatar>

          <div className="flex flex-col gap-1">
            <p className="text-sm flex items-start gap-2">
              {member.firstName}
              {' '}
              {member.lastName}
              {isBirthday && <Cake className="w-4 h-4 text-orange-300" />}
            </p>
            <p className="text-sm text-muted-foreground">
              {member.nickname}
            </p>
          </div>
        </div>
      </CardHeader>
    </Card>
  )
}
