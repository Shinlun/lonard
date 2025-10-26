import type {
  BaseSelection,
  TextFormatType,
} from 'lexical'
import { $isTableSelection } from '@lexical/table'
import { useToolbarContext } from '@lonestone/ui/components/editor/context/toolbar-context'
import { useUpdateToolbarHandler } from '@lonestone/ui/components/editor/editor-hooks/use-update-toolbar'

import {
  ToggleGroup,
  ToggleGroupItem,
} from '@lonestone/ui/components/primitives/toggle-group'
import {
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
} from 'lexical'
import {
  BoldIcon,
  ItalicIcon,
  StrikethroughIcon,
  UnderlineIcon,
} from 'lucide-react'
import { useCallback, useState } from 'react'

const FORMATS = [
  { format: 'bold', icon: BoldIcon, label: 'Bold' },
  { format: 'italic', icon: ItalicIcon, label: 'Italic' },
  { format: 'underline', icon: UnderlineIcon, label: 'Underline' },
  { format: 'strikethrough', icon: StrikethroughIcon, label: 'Strikethrough' },
] as const

interface FontFormatToolbarPluginProps {
  formats: (typeof FORMATS)[number]['format'][]
}

export function FontFormatToolbarPlugin({ formats }: FontFormatToolbarPluginProps) {
  const { activeEditor } = useToolbarContext()
  const [activeFormats, setActiveFormats] = useState<string[]>([])

  const displayedFormats = FORMATS.filter(format => formats.includes(format.format))

  const $updateToolbar = useCallback((selection: BaseSelection) => {
    if ($isRangeSelection(selection) || $isTableSelection(selection)) {
      const formats: string[] = []
      FORMATS.forEach(({ format }) => {
        if (selection.hasFormat(format as TextFormatType)) {
          formats.push(format)
        }
      })
      setActiveFormats((prev) => {
        // Only update if formats have changed
        if (
          prev.length !== formats.length
          || !formats.every(f => prev.includes(f))
        ) {
          return formats
        }
        return prev
      })
    }
  }, [])

  useUpdateToolbarHandler($updateToolbar)

  return (
    <ToggleGroup
      type="multiple"
      value={activeFormats}
      onValueChange={setActiveFormats}
      variant="outline"
      size="sm"
    >
      {displayedFormats.map(({ format, icon: Icon, label }) => (
        <ToggleGroupItem
          key={format}
          value={format}
          aria-label={label}
          onClick={() => {
            activeEditor.dispatchCommand(
              FORMAT_TEXT_COMMAND,
              format as TextFormatType,
            )
          }}
        >
          <Icon className="h-4 w-4" />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
