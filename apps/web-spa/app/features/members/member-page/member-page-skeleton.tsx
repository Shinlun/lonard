import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function MemberPageSkeleton() {
  return (
    <div className="flex gap-18">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-34 w-34 rounded-full" />
        <div className="flex flex-col gap-1">
          <Skeleton className="w-24 h-4" />
          <Skeleton className="w-12 h-4 mb-1" />
        </div>
      </div>

      <div className="flex flex-col gap-4 flex-1">
        <Skeleton className="w-60 h-10" />
        <Skeleton className="w-full h-40" />

        <Skeleton className="w-80 h-10 mt-4" />
        <Skeleton className="w-full h-50" />

        <Skeleton className="w-50 h-10 mt-4" />
        <Skeleton className="w-full h-80" />
      </div>
    </div>
  )
}
