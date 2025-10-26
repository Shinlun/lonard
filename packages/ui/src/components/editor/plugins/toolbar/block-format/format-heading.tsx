import type { HeadingTagType } from '@lexical/rich-text'
import { $createHeadingNode } from '@lexical/rich-text'
import { $setBlocksType } from '@lexical/selection'
import { useToolbarContext } from '@lonestone/ui/components/editor/context/toolbar-context'

import { blockTypeToBlockName } from '@lonestone/ui/components/editor/plugins/toolbar/block-format/block-format-data'
import { SelectItem } from '@lonestone/ui/components/primitives/select'
import { $getSelection } from 'lexical'

export function FormatHeading({ levels = [], language = 'fr' }: { levels: HeadingTagType[], language?: 'fr' | 'en' | 'it' | 'kr' | 'pl' }) {
  const { activeEditor, blockType } = useToolbarContext()

  const formatHeading = (headingSize: HeadingTagType) => {
    if (blockType !== headingSize) {
      activeEditor.update(() => {
        const selection = $getSelection()
        $setBlocksType(selection, () => $createHeadingNode(headingSize))
      })
    }
  }

  return levels.map(level => (
    <SelectItem
      key={level}
      value={level}
      onPointerDown={() => formatHeading(level)}
    >
      <div className="flex items-center gap-1 font-normal">
        {blockTypeToBlockName[level].icon}
        {blockTypeToBlockName[level].label[language]}
      </div>
    </SelectItem>
  ))
}
