import type { LucideProps } from '@lonestone/ui/icons'
import { Button } from '@lonestone/ui/components/primitives/button'
import { CountingNumber } from '@lonestone/ui/components/primitives/counting-number'
import { cn } from '@lonestone/ui/lib/utils'
import React from 'react'

interface CounterButtonProps {
  count: number
  icon: React.ForwardRefExoticComponent<Omit<LucideProps, 'ref'> & React.RefAttributes<SVGSVGElement>>
  onClick: () => void
  className?: string
}

export default function CounterButton({ count, icon, onClick, className }: CounterButtonProps) {
  const Icon = React.createElement(icon, { className: 'size-5' })

  return (
    <Button
      variant="ghost"
      className={
        cn(
          'hover:bg-transparent flex items-center gap-2',
          className,
        )
      }
      onClick={onClick}
    >
      {Icon}
      <CountingNumber number={count} className="text-foreground" />
    </Button>
  )
}
