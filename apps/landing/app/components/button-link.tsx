import { Button } from '@lonestone/ui/components/primitives/button'
import { cn } from '@lonestone/ui/lib/utils'

interface ButtonLinkProps extends React.ComponentProps<'a'> {
  variant?: 'default' | 'outline'
  /** Opens the link in a new tab, and says so to screen readers with this text */
  newTabText?: string
}

export function ButtonLink({ variant = 'default', className, newTabText, children, ...props }: ButtonLinkProps) {
  return (
    <Button
      asChild
      variant={variant}
      className={cn(
        'h-auto rounded-[10px] px-6 py-3.5 text-[19px] leading-normal shadow-none',
        // Same focus outline as the other links (see app.css)
        'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring focus-visible:outline-solid',
        variant === 'default' ? 'font-bold' : 'border-[#6b6f68] py-[13px] font-normal',
        className,
      )}
    >
      <a target={newTabText ? '_blank' : undefined} {...props}>
        {children}
        {newTabText && <span className="sr-only">{` ${newTabText}`}</span>}
      </a>
    </Button>
  )
}
