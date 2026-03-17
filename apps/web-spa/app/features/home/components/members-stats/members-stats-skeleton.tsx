import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function MembersStatsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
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
