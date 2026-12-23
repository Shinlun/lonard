import { cn } from '@lonestone/ui/lib/utils'
import { Link, useMatch } from 'react-router'

interface MenuLinkProps extends React.ComponentProps<typeof Link> {}

export function MenuLink({ to, children, className, ...props }: MenuLinkProps) {
  const isActive = useMatch(to as string)

  return (
    <Link
      {...props}
      to={to}
      className={
        cn(
          'flex items-center gap-2 hover:bg-accent/50 p-2 rounded-md',
          isActive && 'bg-accent hover:cursor-default hover:bg-accent',
          className,
        )
      }
    >
      {children}
    </Link>
  )
}
