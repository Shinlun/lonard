import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function MemberPageSkeleton() {
  return (
    <>
      <div className="flex gap-4 border-b border-foreground">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-34 w-34 rounded-full" />
          <div className="flex flex-col gap-1">
            <Skeleton className="w-24 h-4" />
            <Skeleton className="w-12 h-4 mb-1" />
          </div>
        </div>
      </div>
    </>
  )
}
