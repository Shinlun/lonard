import type { MemberLightSchema } from '@lonestone/openapi-generator'
import type { ExtNode } from 'relatives-tree/lib/types'
import { cn } from '@lonestone/ui/lib/utils'

interface GenealogyNodeProps {
  member: MemberLightSchema
  node: ExtNode
  width: number
  height: number
}

export default function GenealogyNode({ member, node, width, height }: GenealogyNodeProps) {
  return (
    <div
      key={node.id}
      style={{
        transform: `translate(${node.left * (width / 2)}px, ${node.top * (height / 2)}px)`,
      }}
      className={cn(
        'absolute',
        'w-[200px] h-[200px]',
        'grid place-items-center',
      )}
    >
      <div className={cn(
        'p-4 rounded-full border',
        'w-[100px] h-[100px]',
        'grid place-items-center',
        'bg-muted-foreground',
      )}
      >
        {member.firstName ?? node.id}
      </div>
    </div>
  )
}
