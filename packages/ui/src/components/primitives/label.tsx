import { cn } from '@lonestone/ui/lib/utils'
import * as LabelPrimitive from '@radix-ui/react-label'

import * as React from 'react'

function Label({
  className,
  required,
  optionalText,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> & { required?: boolean, optionalText?: string }) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      data-required={required}
      className={cn(
        'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
        'text-muted-foreground',
        className,
      )}
      {...props}
    >
      {props.children}
      {required === true && <span className="text-red-500">*</span>}
      {!required && optionalText && (
        <span className="italic text-xs font-normal text-muted-foreground/60">
          {optionalText}
        </span>
      )}
    </LabelPrimitive.Root>
  )
}

export { Label }
