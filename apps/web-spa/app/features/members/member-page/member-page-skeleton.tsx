import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function MemberPageSkeleton() {
  return (
    <div className="flex gap-12 flex-col lg:flex-row">
      <div className="flex flex-col gap-4 items-center lg:items-start">
        <Skeleton className="h-34 w-34 rounded-full" />
        <div className="flex flex-col gap-1 items-center lg:items-start">
          <Skeleton className="w-24 h-4" />
          <Skeleton className="w-12 h-4 mb-1" />
        </div>
      </div>

      <div className="flex flex-col gap-4 w-full">
        <Skeleton className="w-full max-w-60 h-10" />
        <Skeleton className="w-full h-40" />

        <Skeleton className="w-full max-w-80 h-10 mt-4" />
        <Skeleton className="w-full h-50" />
      </div>
    </div>
  )
}
