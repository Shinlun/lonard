import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'
import { cn } from '@lonestone/ui/lib/utils'

interface NewsSkeletonProps extends React.ComponentProps<'div'> {}

export default function NewsSkeleton({ className, ...props }: NewsSkeletonProps) {
  return (
    <div className={cn('flex flex-col gap-4', className)} {...props}>
      <Skeleton className="w-full h-5" />
      <Skeleton className="w-full h-5" />
      <Skeleton className="w-full h-5" />
    </div>
  )
}
