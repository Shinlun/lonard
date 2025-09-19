'use client'

import { Button } from '@lonestone/ui/components/primitives/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@lonestone/ui/components/primitives/command'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@lonestone/ui/components/primitives/popover'
import { ScrollArea } from '@lonestone/ui/components/primitives/scroll-area'
import { cn } from '@lonestone/ui/lib/utils'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import * as React from 'react'

export interface ComboBoxItemType {
  value: string
  label: string
  displayLabel?: string
  component?: React.ReactNode
}

interface ComboboxProps {
  value?: string
  onSelect: (value: string | undefined) => void
  items: ComboBoxItemType[]
  searchPlaceholder?: string
  noResultsMsg?: string
  selectItemMsg?: string
  className?: string
  unselect?: boolean
  unselectMsg?: string
  onSearchChange?: (e: string) => void
  isLoading?: boolean
}

const popOverStyles = {
  width: 'var(--radix-popover-trigger-width)',
}

export function Combobox({
  value,
  onSelect,
  items,
  searchPlaceholder = 'Search...',
  noResultsMsg = 'No results found',
  selectItemMsg = 'Select an item',
  className,
  unselect = false,
  unselectMsg = 'None',
  onSearchChange,
  isLoading = false,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false)

  const handleOnSearchChange = (e: string) => {
    onSearchChange?.(e)
  }

  const selectedItem = items.find(item => item.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('justify-between', className)}
        >
          {value
            ? items.find(item => item.value === value)?.displayLabel || items.find(item => item.value === value)?.label
            : selectItemMsg}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        style={popOverStyles}
        className="p-0 popover-content-width-same-as-its-trigger"
      >
        <Command>
          <CommandInput
            placeholder={searchPlaceholder}
            defaultValue={selectedItem ? selectedItem.displayLabel || selectedItem.label : ''}
            onValueChange={handleOnSearchChange}
          />
          <ScrollArea className="max-h-[220px] overflow-auto">
            {isLoading && (
              <CommandItem className="flex justify-center items-center p-4">
                <Loader2 className="h-4 w-4 animate-spin" />
              </CommandItem>
            )}
            {!isLoading
              && (
                <>

                  <CommandEmpty>{noResultsMsg}</CommandEmpty>
                  <CommandGroup>
                    {unselect && (
                      <CommandItem
                        key="unselect"
                        value=""
                        onSelect={() => {
                          onSelect(undefined)
                          setOpen(false)
                        }}
                      >
                        <Check
                          className={cn(
                            'mr-2 h-4 w-4',
                            value === '' ? 'opacity-100' : 'opacity-0',
                          )}
                        />
                        {unselectMsg}
                      </CommandItem>
                    )}
                    {items.map(item => (
                      <CommandItem
                        key={item.value}
                        value={item.label}
                        onSelect={() => {
                          onSelect(item.value)
                          setOpen(false)
                        }}
                        className="hover:cursor-pointer"
                      >
                        <Check
                          className={cn(
                            'mr-2 h-4 w-4',
                            value === item.value ? 'opacity-100' : 'opacity-0',
                          )}
                        />
                        {item.component || item.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
          </ScrollArea>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
