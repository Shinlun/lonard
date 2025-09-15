import { Card, CardHeader } from '@lonestone/ui/components/primitives/card'
import { Skeleton } from '@lonestone/ui/components/primitives/skeleton'

export default function MemberCardSkeleton() {
  return (
    <Card className="w-80 relative overflow-hidden">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Skeleton className="h-18 w-18 rounded-full" />

          <div className="flex flex-col gap-1">
            <Skeleton className="w-24 h-4" />
            <Skeleton className="w-12 h-4" />
          </div>
        </div>
      </CardHeader>
    </Card>
  )
}
