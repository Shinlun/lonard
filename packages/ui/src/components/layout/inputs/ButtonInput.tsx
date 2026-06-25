import type { LucideProps } from 'lucide-react'
import { cn } from '@lonestone/ui/lib/utils'
import React, { useMemo } from 'react'
import { Button } from '../../primitives/button'
import { Input } from '../../primitives/input'

interface ButtonInputProps extends React.ComponentProps<typeof Input> {
  buttonIcon: React.ForwardRefExoticComponent<Omit<LucideProps, 'ref'> & React.RefAttributes<SVGSVGElement>>
  handleButtonClick: () => void
  variant?: 'ghost' | 'default'
  buttonDisabled?: boolean
}

function ButtonInput({ buttonIcon, handleButtonClick, variant = 'default', buttonDisabled = false, className, ...props }: ButtonInputProps) {
  const buttonStyle = useMemo(() => variant === 'ghost'
    ? 'hover:bg-transparent focus-visible:border-0 focus-visible:ring-0'
    : 'border-l rounded-l-none', [variant])

  const ButtonIcon = React.createElement(buttonIcon, { className: 'size-4 shrink-0 opacity-50' })

  return (
    <div className={cn('relative', className)}>
      <Input {...props} />
      <Button
        className={cn('absolute right-0 top-0', buttonStyle)}
        variant="ghost"
        size="icon"
        type="button"
        onClick={handleButtonClick}
        disabled={buttonDisabled}
      >
        {ButtonIcon}
      </Button>
    </div>
  )
}

export { ButtonInput }
