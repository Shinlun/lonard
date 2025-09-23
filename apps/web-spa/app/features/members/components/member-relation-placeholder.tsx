import { Button } from '@lonestone/ui/components/primitives/button'
import { Plus } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'

interface MemberRelationPlaceholderProps extends React.ComponentProps<typeof Button> {}

export default function MemberRelationPlaceholder({ ...props }: MemberRelationPlaceholderProps) {
  return (
    <Button
      variant="ghost"
      className={
        cn(
          'grid place-items-center',
          'h-14 w-14 rounded-full',
          'bg-muted',
          'border-2 border-dashed border-muted-foreground hover:border-foreground',
          'text-muted-foreground hover:text-foreground',
        )
      }
      {...props}
    >
      <Plus className="!h-6 !w-6" />
    </Button>
  )
}
