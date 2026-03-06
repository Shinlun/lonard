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

interface ApplyTimeToDateParams {
  date: Date
  time: string
}

function formatTimeValue(date: Date): string {
  const hours: string = String(date.getHours()).padStart(2, '0')
  const minutes: string = String(date.getMinutes()).padStart(2, '0')

  return `${hours}:${minutes}`
}

function getCurrentTimeValue(): string {
  return formatTimeValue(new Date())
}

function formatDateTimeDisplayValue(date: Date): string {
  return `${date.toLocaleDateString()} ${formatTimeValue(date)}`
}

function applyTimeToDate({ date, time }: ApplyTimeToDateParams): Date {
  const [hoursPart, minutesPart] = time.split(':')
  const hours: number = Number.parseInt(hoursPart ?? '0', 10)
  const minutes: number = Number.parseInt(minutesPart ?? '0', 10)
  const nextDate: Date = new Date(date)

  if (Number.isNaN(hours) || Number.isNaN(minutes))
    return nextDate

  nextDate.setHours(hours, minutes, 0, 0)

  return nextDate
}

interface DatePickerProps {
  id?: string
  placeholder?: string
  className?: string
  value?: Date
  onChange?: (date: Date | undefined) => void
  clearable?: boolean
  clearableTooltip?: string
  pickerMode?: 'date' | 'datetime'
}

export function DatePicker({
  id,
  placeholder,
  className,
  value,
  onChange,
  clearable,
  clearableTooltip = 'Clear date',
  pickerMode = 'date',
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [pendingTimeValue, setPendingTimeValue] = React.useState<string>(() =>
    value ? formatTimeValue(value) : getCurrentTimeValue(),
  )

  const isDateTimeMode: boolean = pickerMode === 'datetime'
  const activeTimeValue: string = value ? formatTimeValue(value) : pendingTimeValue
  const displayValue: string
    = value
      ? isDateTimeMode
        ? formatDateTimeDisplayValue(value)
        : value.toLocaleDateString()
      : placeholder || 'Select date'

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
              {displayValue}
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
                if (!isDateTimeMode) {
                  onChange?.(date)
                  setOpen(false)
                  return
                }

                if (!date) {
                  onChange?.(undefined)
                  return
                }

                onChange?.(applyTimeToDate({ date, time: activeTimeValue }))
              }}
            />
            {isDateTimeMode && (
              <div className="border-t p-3">
                <input
                  type="time"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"
                  value={activeTimeValue}
                  disabled={!value}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                    const nextTimeValue: string = event.target.value
                    setPendingTimeValue(nextTimeValue)

                    if (!value)
                      return

                    onChange?.(applyTimeToDate({ date: value, time: nextTimeValue }))
                  }}
                />
              </div>
            )}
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
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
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
