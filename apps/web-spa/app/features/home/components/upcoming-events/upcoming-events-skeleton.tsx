import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'
import { cn } from '@lonestone/ui/lib/utils'

interface UpcomingEventsSkeletonProps extends React.ComponentProps<'div'> {}

export default function UpcomingEventsSkeleton({ className, ...props }: UpcomingEventsSkeletonProps) {
  return (
    <div className={cn('flex flex-col gap-4', className)} {...props}>
      <div className="flex gap-2">
        <Skeleton className="w-full h-5" />
        <Skeleton className="w-full h-5" />
      </div>

      <div className="flex gap-2">
        <Skeleton className="w-10 h-10 rounded-full" />
        <div className="flex flex-col gap-1">
          <Skeleton className="w-30 h-4" />
          <Skeleton className="w-15 h-4" />
        </div>
      </div>

      <div className="flex gap-2">
        <Skeleton className="w-10 h-10 rounded-full" />
        <div className="flex flex-col gap-1">
          <Skeleton className="w-30 h-4" />
          <Skeleton className="w-15 h-4" />
        </div>
      </div>
    </div>
  )
}
