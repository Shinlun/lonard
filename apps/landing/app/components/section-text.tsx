import { cn } from '@lonestone/ui/lib/utils'

interface SectionTextProps {
  title: string
  description: string
  points: string[]
}

export function SectionTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <h2
      className={cn(
        'text-[clamp(32px,3.8vw,50px)] leading-[1.08] font-bold tracking-[-0.025em] text-balance [&:lang(ko)]:leading-[1.2]',
        className,
      )}
      {...props}
    />
  )
}

export function SectionPoints({ points, className }: { points: string[], className?: string }) {
  return (
    <ul className={cn('flex max-w-[34em] list-disc flex-col gap-2 pl-[1.1em]', className)}>
      {points.map(point => <li key={point}>{point}</li>)}
    </ul>
  )
}

export function SectionText({ title, description, points }: SectionTextProps) {
  return (
    <div className="flex flex-col gap-[18px]">
      <SectionTitle>{title}</SectionTitle>
      <p className="max-w-[32em]">{description}</p>
      <SectionPoints points={points} className="text-muted-foreground" />
    </div>
  )
}
