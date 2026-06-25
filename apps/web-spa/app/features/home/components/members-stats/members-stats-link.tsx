import type { LucideProps } from '@lonestone/ui/icons'
import type { ForwardRefExoticComponent, RefAttributes } from 'react'
import { ArrowRight } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { useState } from 'react'
import { Link } from 'react-router'
import { useColor } from '@/hooks/useColors'

interface MembersStatsLinkProps extends React.ComponentProps<typeof Link> {
  count: number
  title: string
  color?: string
  icon?: ForwardRefExoticComponent<Omit<LucideProps, 'ref'> & RefAttributes<SVGSVGElement>>
}

export default function MembersStatsLink({ to, count, title, color, icon, ...props }: MembersStatsLinkProps) {
  const col = useColor(1)

  const [hovered, setHovered] = useState(false)

  const Icon = icon

  return (
    <Link to={to} {...props} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div
        className="rounded-xl border-2 border-muted-foreground/20 overflow-hidden"
        style={{
          borderColor: color ?? col,
          backgroundColor: color ?? col,
          color: color ?? col,
        }}
      >
        <div
          className="text-[11px] uppercase tracking-wide text-foreground px-2 py-1 font-black flex items-center justify-between"

        >
          <p>{title}</p>
          {Icon && <Icon className="w-4 h-4" />}
        </div>
        <div className="relative text-3xl font-black leading-none p-4 rounded-xl bg-background flex items-center justify-start">
          <p>{count}</p>
          <ArrowRight className={cn('absolute bottom-2 right-2 w-5 h-5 text-muted-foreground', hovered && `text-${color ?? col}`)} />
        </div>
      </div>
    </Link>
  )
}
