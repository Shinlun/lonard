'use client'

import type { JSX } from 'react'
import { $createLinkNode } from '@lexical/link'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { cn } from '@lonestone/ui/lib/utils'
import { $createTextNode, COMMAND_PRIORITY_LOW, KEY_ESCAPE_COMMAND } from 'lexical'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'

export interface MentionOption {
  id: string
  label: string
  subtitle?: string
  avatarUrl?: string
  href: string
  insertText: string
}

interface MentionTypeaheadPluginProps {
  options: MentionOption[]
  onQueryChange: (query: string | null) => void
}

class MentionMenuOption extends MenuOption {
  mention: MentionOption

  constructor(mention: MentionOption) {
    super(mention.id)
    this.mention = mention
  }
}

export function MentionTypeaheadPlugin({ options, onQueryChange }: MentionTypeaheadPluginProps): JSX.Element {
  const [editor] = useLexicalComposerContext()
  const currentQueryRef = useRef<string | null>(null)
  const suppressedQueryRef = useRef<string | null>(null)
  const baseTriggerFn = useBasicTypeaheadTriggerMatch('@', {
    minLength: 0,
    maxLength: 50,
  })

  const triggerFn = useCallback<typeof baseTriggerFn>((text, lexicalEditor) => {
    const match = baseTriggerFn(text, lexicalEditor)

    if (!match) {
      suppressedQueryRef.current = null
      return null
    }

    const suppressedQuery = suppressedQueryRef.current
    if (suppressedQuery !== null && match.matchingString.startsWith(suppressedQuery)) {
      return null
    }

    return match
  }, [baseTriggerFn])

  const menuOptions = useMemo(
    () => options.map(option => new MentionMenuOption(option)),
    [options],
  )

  useEffect(() => {
    return editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      () => {
        suppressedQueryRef.current = currentQueryRef.current
        return false
      },
      COMMAND_PRIORITY_LOW,
    )
  }, [editor])

  return (
    <LexicalTypeaheadMenuPlugin<MentionMenuOption>
      onQueryChange={(query) => {
        currentQueryRef.current = query
        onQueryChange(query)
      }}
      options={menuOptions}
      triggerFn={triggerFn}
      preselectFirstItem
      anchorClassName="z-[100]"
      onSelectOption={(selectedOption, textNodeContainingQuery, closeMenu, matchingString) => {
        editor.update(() => {
          const mention = selectedOption.mention
          const linkNode = $createLinkNode(mention.href)
          linkNode.append($createTextNode(mention.insertText))

          if (!textNodeContainingQuery) {
            closeMenu()
            return
          }

          const textContent = textNodeContainingQuery.getTextContent()
          const queryText = `@${matchingString}`
          const queryStartIndex = textContent.lastIndexOf(queryText)

          if (queryStartIndex === -1) {
            closeMenu()
            return
          }

          const beforeText = textContent.slice(0, queryStartIndex)
          const afterText = textContent.slice(queryStartIndex + queryText.length)

          if (beforeText) {
            textNodeContainingQuery.setTextContent(beforeText)
            textNodeContainingQuery.insertAfter(linkNode)
          }
          else {
            textNodeContainingQuery.replace(linkNode)
          }

          const trailingTextNode = $createTextNode(` ${afterText}`)
          linkNode.insertAfter(trailingTextNode)
          trailingTextNode.select(1, 1)
          closeMenu()
        })
      }}
      menuRenderFn={(anchorElementRef, { options: renderedOptions, selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }) => {
        if (!anchorElementRef.current || renderedOptions.length === 0) {
          return null
        }

        return createPortal(
          <div className="bg-popover text-popover-foreground z-[100] max-h-64 min-w-64 overflow-auto rounded-md border p-1 shadow-md">
            {renderedOptions.map((option, index) => (
              <button
                key={option.key}
                type="button"
                ref={element => option.setRefElement(element)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none',
                  selectedIndex === index && 'bg-accent text-accent-foreground',
                )}
                onMouseEnter={() => setHighlightedIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault()
                  selectOptionAndCleanUp(option)
                }}
              >
                <Avatar className="h-7 w-7">
                  <AvatarImage src={option.mention.avatarUrl} />
                  <AvatarFallback>
                    {option.mention.insertText.replace('@', '').charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{option.mention.label}</span>
                  {option.mention.subtitle && <span className="text-muted-foreground truncate text-xs">{option.mention.subtitle}</span>}
                </span>
              </button>
            ))}
          </div>,
          anchorElementRef.current,
        )
      }}
    />
  )
}
