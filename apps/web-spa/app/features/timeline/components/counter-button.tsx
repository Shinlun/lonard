import type { LucideProps } from '@lonestone/ui/icons'
import { Button } from '@lonestone/ui/components/primitives/button'
import { CountingNumber } from '@lonestone/ui/components/primitives/counting-number'
import { Tooltip, TooltipContent, TooltipTrigger } from '@lonestone/ui/components/primitives/tooltip'
import { cn } from '@lonestone/ui/lib/utils'
import React from 'react'

interface CounterButtonProps extends React.ComponentProps<typeof Button> {
  count: number
  icon: React.ForwardRefExoticComponent<Omit<LucideProps, 'ref'> & React.RefAttributes<SVGSVGElement>>
  isActive?: boolean
  color?: string
  tooltipText?: string
  fillColor?: string
}

function ButtonBase({ count, icon, isActive, color, fillColor, className, ...props }: CounterButtonProps) {
  const Icon = React.createElement(icon, {
    className: cn('size-5', isActive && `fill-${fillColor}`),
  })

  return (
    <Button
      variant="ghost"
      className={
        cn(
          'hover:bg-transparent flex items-center gap-2 px-0 has-[>svg]:px-0',
          isActive && `text-${color}`,
          color && `hover:text-${color}`,
          className,
        )
      }
      {...props}
    >
      {Icon}
      <CountingNumber
        number={count}
        className={
          cn(
            'text-forground',
            isActive && `text-${color}`,
            color && `hover:text-${color}`,
          )
        }
      />
    </Button>
  )
}

export default function CounterButton({ tooltipText, ...props }: CounterButtonProps) {
  return tooltipText
    ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <ButtonBase {...props} />
          </TooltipTrigger>
          <TooltipContent className="whitespace-pre-line">
            {tooltipText}
          </TooltipContent>
        </Tooltip>
      )
    : (
        <ButtonBase {...props} />
      )
}
