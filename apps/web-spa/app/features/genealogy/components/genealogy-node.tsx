import type { MemberLightSchema } from '@lonestone/openapi-generator'
import type { ExtNode } from 'relatives-tree/lib/types'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { cn } from '@lonestone/ui/lib/utils'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { genderColors } from '@/hooks/useColors'

interface GenealogyNodeProps {
  member: MemberLightSchema
  node: ExtNode
  width: number
  height: number
}

export default function GenealogyNode({ member, node, width, height }: GenealogyNodeProps) {
  const displayedName = useMemo(() => {
    const fullName = `${member.firstName} ${member.lastName}`

    return fullName.length <= 25 ? fullName : `${fullName.slice(0, 25)}...`
  }, [member.firstName, member.lastName])

  const displayedDates = useMemo(() => {
    const birthYear = member.birthDate ? new Date(member.birthDate).getFullYear() : ''
    const deathYear = member.deathDate ? new Date(member.deathDate).getFullYear() : ''

    return `${birthYear}${deathYear ? ` - ${deathYear}` : ''}`
  }, [member.birthDate, member.deathDate])

  return (
    <div
      key={node.id}
      style={{
        transform: `translate(${node.left * (width / 2)}px, ${node.top * (height / 2)}px)`,
        width: `${width}px`,
        height: `${height}px`,
      }}
      className={cn(
        'absolute',
        'grid place-items-center',
      )}
    >
      <Link to={`/genealogy?rootId=${member.id}`}>
        <div
          className="flex flex-col items-center gap-2 hover:bg-transparent hover:cursor-pointer hover:text-primary"
          style={{
            width: `${width / 2}px`,
            height: `${height / 2}px`,
          }}
        >
          <Avatar
            className={cn(
              'text-foreground',
              `border border-${genderColors[member.gender]}`,
            )}
            style={{
              width: `${width / 2 - 10}px`,
              height: `${height / 2 - 10}px`,
            }}
          >
            <AvatarImage src={member.avatar} />
            <AvatarFallback>
              {member.firstName.charAt(0)}
              {member.lastName.charAt(0)}
            </AvatarFallback>
          </Avatar>

          <div className="flex flex-col gap-1">
            <p className="text-sm flex text-center gap-2 whitespace-nowrap">
              {displayedName}
            </p>
            <p className="text-xs text-muted-foreground text-center">
              {displayedDates}
            </p>
          </div>
        </div>
      </Link>
    </div>
  )
}
