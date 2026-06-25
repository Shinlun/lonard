import { cn } from '@lonestone/ui/lib/utils'
import * as React from 'react'

interface MenuProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode
}

export function Menu({ className, children, ...props }: MenuProps) {
  return (
    <menu
      className={cn(
        'sticky top-[var(--header-height)] flex-col gap-2 w-64 h-[calc(100vh-var(--header-height))] overflow-hidden hover:overflow-y-auto border-r hidden lg:flex p-4 bg-background/30 backdrop-blur-sm',
        className,
      )}
      {...props}
    >
      {children}
    </menu>
  )
}
