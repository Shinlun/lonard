import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function MembersStatsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="w-full h-20 rounded-xl" />
        <Skeleton className="w-full h-20 rounded-xl" />
      </div>
      <Skeleton className="w-full h-20 rounded-xl" />
    </div>
  )
}
