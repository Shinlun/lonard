'use client'

import type {
  InitialConfigType,
} from '@lexical/react/LexicalComposer'
import type { MentionOption } from '../editor/plugins/mention-typeahead-plugin'
import { CodeHighlightNode, CodeNode } from '@lexical/code'
import { AutoLinkNode, LinkNode } from '@lexical/link'
import { ListItemNode, ListNode } from '@lexical/list'
import {
  CHECK_LIST,
  ELEMENT_TRANSFORMERS,
  MULTILINE_ELEMENT_TRANSFORMERS,
  TEXT_FORMAT_TRANSFORMERS,
  TEXT_MATCH_TRANSFORMERS,
} from '@lexical/markdown'
import { OverflowNode } from '@lexical/overflow'
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin'
import {
  LexicalComposer,
} from '@lexical/react/LexicalComposer'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary'
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin'
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin'
import { ListPlugin } from '@lexical/react/LexicalListPlugin'
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin'
import { TablePlugin } from '@lexical/react/LexicalTablePlugin'
import { HeadingNode, QuoteNode } from '@lexical/rich-text'
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table'

import { ContentEditable } from '@lonestone/ui/components/editor/editor-ui/content-editable'
import { editorTheme } from '@lonestone/ui/components/editor/themes/editor-theme'
import { TooltipProvider } from '@lonestone/ui/components/primitives/tooltip'
import { ParagraphNode, TextNode } from 'lexical'

import { useEffect, useMemo, useRef, useState } from 'react'
import TurndownService from 'turndown'
import { AutoLinkPlugin } from '../editor/plugins/auto-link-plugin'
import { FloatingLinkEditorPlugin } from '../editor/plugins/floating-link-editor-plugin'
import { LoadMarkdownPlugin } from '../editor/plugins/load-markdown-plugin'
import { MentionTypeaheadPlugin } from '../editor/plugins/mention-typeahead-plugin'
import { BlockFormatDropDown } from '../editor/plugins/toolbar/block-format-toolbar-plugin'
import { FormatBulletedList } from '../editor/plugins/toolbar/block-format/format-bulleted-list'
import { FormatHeading } from '../editor/plugins/toolbar/block-format/format-heading'
import { FormatParagraph } from '../editor/plugins/toolbar/block-format/format-paragraph'
import { FontFormatToolbarPlugin } from '../editor/plugins/toolbar/font-format-toolbar-plugin'
import { LinkToolbarPlugin } from '../editor/plugins/toolbar/link-toolbar-plugin'
import { ToolbarPlugin } from '../editor/plugins/toolbar/toolbar-plugin'

const turndownService = new TurndownService({
  headingStyle: 'atx',
  bulletListMarker: '-',
})

const EMPTY_MENTION_OPTIONS: MentionOption[] = []

const editorConfig: InitialConfigType = {
  namespace: 'Editor',
  theme: editorTheme,
  nodes: [
    HeadingNode,
    ParagraphNode,
    TextNode,
    QuoteNode,
    ListNode,
    ListItemNode,
    LinkNode,
    OverflowNode,
    TableNode,
    TableCellNode,
    TableRowNode,
    CodeNode,
    CodeHighlightNode,
    AutoLinkNode,
  ],
  onError: (error: Error) => {
    console.error(error)
  },
}

interface MarkdownEditorProps {
  placeholder: string
  value?: string
  onChange: (value: string) => void
  language?: 'fr' | 'en' | 'it' | 'kr' | 'pl'
  mentionOptions?: MentionOption[]
  onMentionSearchChange?: (query: string | null) => void
}

export type { MentionOption }

export function MarkdownEditor({
  value,
  placeholder,
  onChange,
  language = 'fr',
  mentionOptions = EMPTY_MENTION_OPTIONS,
  onMentionSearchChange,
}: MarkdownEditorProps) {
  const [defaultValue, setDefaultValue] = useState<string>(value ?? '')

  useEffect(() => {
    if (value !== defaultValue) {
      // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
      setDefaultValue(value ?? '')
    }
  }, [value, defaultValue])

  const initialConfig = useMemo(() => editorConfig, [])

  return (
    <div className="bg-background w-full overflow-hidden">
      <LexicalComposer
        initialConfig={initialConfig}
      >
        <TooltipProvider>
          <Plugins
            placeholder={placeholder}
            onChange={onChange}
            language={language}
            defaultValue={defaultValue}
            mentionOptions={mentionOptions}
            onMentionSearchChange={onMentionSearchChange}
          />
        </TooltipProvider>
      </LexicalComposer>
    </div>
  )
}

export function Plugins({
  placeholder,
  onChange,
  defaultValue,
  mentionOptions = EMPTY_MENTION_OPTIONS,
  onMentionSearchChange,
  language = 'fr',
}: {
  placeholder: string
  onChange: (value: string) => void
  defaultValue?: string
  mentionOptions?: MentionOption[]
  onMentionSearchChange?: (query: string | null) => void
  language?: 'fr' | 'en' | 'it' | 'kr' | 'pl'
}) {
  const [floatingAnchorElem, setFloatingAnchorElem]
    = useState<HTMLDivElement | null>(null)

  const onRef = (_floatingAnchorElem: HTMLDivElement) => {
    if (_floatingAnchorElem !== null) {
      setFloatingAnchorElem(_floatingAnchorElem)
    }
  }

  const [isLinkEditMode, setIsLinkEditMode] = useState<boolean>(false)

  const hasLoaded = useRef(false)

  useEffect(() => {
    if (hasLoaded.current) {
      return
    }

    hasLoaded.current = true
  }, [defaultValue])

  return (
    <div className="border rounded-md overflow-hidden">
      <ToolbarPlugin>
        {() => (
          <div className="bg-muted-foreground/10 flex gap-2 p-1">
            <FontFormatToolbarPlugin formats={['bold', 'italic']} />

            <BlockFormatDropDown language={language}>
              <FormatParagraph language={language} />
              <FormatHeading levels={['h1', 'h2', 'h3']} language={language} />
              <FormatBulletedList language={language} />
            </BlockFormatDropDown>

            <LinkToolbarPlugin setIsLinkEditMode={setIsLinkEditMode} />
          </div>
        )}
      </ToolbarPlugin>

      <div className="relative p-4">
        <RichTextPlugin
          contentEditable={(
            <div className="" ref={onRef}>
              <ContentEditable
                placeholder={placeholder}
                className="ContentEditable__root relative block min-h-full overflow-auto focus:outline-none"
              />
            </div>
          )}
          ErrorBoundary={LexicalErrorBoundary}
        />
        <TablePlugin />
        <HorizontalRulePlugin />
        <CheckListPlugin />
        <ListPlugin />
        <OnChangePlugin onChange={() => {
          const content = turndownService.turndown(
            document.querySelector('.ContentEditable__root')?.innerHTML ?? '',
          )
          onChange(content ?? '')
        }}
        />

        {defaultValue && !hasLoaded.current && <LoadMarkdownPlugin markdown={defaultValue} />}

        <MarkdownShortcutPlugin
          transformers={[
            CHECK_LIST,
            ...ELEMENT_TRANSFORMERS,
            ...MULTILINE_ELEMENT_TRANSFORMERS,
            ...TEXT_FORMAT_TRANSFORMERS,
            ...TEXT_MATCH_TRANSFORMERS,
          ]}
        />

        <AutoLinkPlugin />
        <LinkPlugin />
        {onMentionSearchChange && (
          <MentionTypeaheadPlugin options={mentionOptions} onQueryChange={onMentionSearchChange} />
        )}
        <FloatingLinkEditorPlugin anchorElem={floatingAnchorElem} isLinkEditMode={isLinkEditMode} setIsLinkEditMode={setIsLinkEditMode} />
      </div>
    </div>
  )
}
