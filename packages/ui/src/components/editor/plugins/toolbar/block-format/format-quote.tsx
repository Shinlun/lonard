import { $createQuoteNode } from '@lexical/rich-text'
import { $setBlocksType } from '@lexical/selection'
import { useToolbarContext } from '@lonestone/ui/components/editor/context/toolbar-context'

import { blockTypeToBlockName } from '@lonestone/ui/components/editor/plugins/toolbar/block-format/block-format-data'
import { SelectItem } from '@lonestone/ui/components/primitives/select'
import { $getSelection } from 'lexical'

const BLOCK_FORMAT_VALUE = 'quote'

export function FormatQuote({ language = 'fr' }: { language?: 'fr' | 'en' | 'it' | 'kr' | 'pl' }) {
  const { activeEditor, blockType } = useToolbarContext()

  const formatQuote = () => {
    if (blockType !== 'quote') {
      activeEditor.update(() => {
        const selection = $getSelection()
        $setBlocksType(selection, () => $createQuoteNode())
      })
    }
  }

  return (
    <SelectItem value="quote" onPointerDown={formatQuote}>
      <div className="flex items-center gap-1 font-normal">
        {blockTypeToBlockName[BLOCK_FORMAT_VALUE].icon}
        {blockTypeToBlockName[BLOCK_FORMAT_VALUE].label[language]}
      </div>
    </SelectItem>
  )
}
