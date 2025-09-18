'use client'

import { Button } from '@lonestone/ui/components/primitives/button'
import { Calendar } from '@lonestone/ui/components/primitives/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@lonestone/ui/components/primitives/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@lonestone/ui/components/primitives/tooltip'
import { cn } from '@lonestone/ui/lib/utils'
import { ChevronDownIcon, Paintbrush } from 'lucide-react'
import * as React from 'react'

interface DatePickerProps {
  id?: string
  placeholder?: string
  className?: string
  value?: Date
  onChange?: (date: Date | undefined) => void
  clearable?: boolean
  clearableTooltip?: string
}

export function DatePicker({ id, placeholder, className, value, onChange, clearable, clearableTooltip = 'Clear date' }: DatePickerProps) {
  const [open, setOpen] = React.useState(false)

  return (
    <div className="flex gap-2">
      <div className="flex-1">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="secondary"
              className={cn('min-w-48 justify-between font-normal w-full', className)}
              id={id}
            >
              {value ? value.toLocaleDateString() : placeholder || 'Select date'}
              <ChevronDownIcon />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto overflow-hidden p-0" align="start">
            <Calendar
              mode="single"
              selected={value}
              defaultMonth={value}
              captionLayout="dropdown"
              required={false}
              onSelect={(date: Date | undefined) => {
                onChange?.(date)
                setOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
      </div>

      {clearable && (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onChange?.(undefined)
              }}
              disabled={!value}
            >
              <Paintbrush />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {clearableTooltip}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}
