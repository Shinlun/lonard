import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function TimelineItemCardSkeleton() {
  return (
    <div className="flex flex-col xl:flex-row gap-4 flex-start">
      <Skeleton className="h-20 w-full p-3">
        <Skeleton className="h-10 w-10 rounded-full bg-muted-foreground/10" />
      </Skeleton>
    </div>
  )
}
