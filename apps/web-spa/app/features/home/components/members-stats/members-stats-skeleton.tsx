import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'
import { cn } from '@lonestone/ui/lib/utils'

interface MembersStatsSkeletonProps extends React.ComponentProps<'div'> {}

export default function MembersStatsSkeleton({ className, ...props }: MembersStatsSkeletonProps) {
  return (
    <div className={cn('flex flex-col gap-4 h-full', className)} {...props}>
      <div className="grid grid-cols-2 gap-4 flex-1">
        <Skeleton className="w-full h-20 rounded-xl" />
        <Skeleton className="w-full h-20 rounded-xl" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="w-1/3 h-5" />
        <Skeleton className="w-1/3 h-5" />
      </div>
    </div>
  )
}
