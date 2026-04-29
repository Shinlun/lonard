import type { ComponentProps, KeyboardEvent } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Textarea } from '@lonestone/ui/components/primitives/textarea'
import { cn } from '@lonestone/ui/lib/utils'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import useDebounce from '@/hooks/useDebounce'
import { useSearchMembers } from '@/queries/members'
import { applyMarkdownMentions, getMentionTrigger, mapMembersToMentionOptions, parseMarkdownMentions } from './member-mentions'

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_AUTOCOMPLETE_SEARCH_RESULTS ?? '10')

interface MemberMentionTextareaProps extends Omit<ComponentProps<typeof Textarea>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export default function MemberMentionTextarea({
  value,
  onChange,
  onKeyDown,
  onSelect,
  onScroll,
  onClick,
  onFocus,
  className,
  ...props
}: MemberMentionTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const lastMarkdownValueRef = useRef(value)
  const parsedInitialValue = useMemo(() => parseMarkdownMentions(value), [value])
  const [displayValue, setDisplayValue] = useState(parsedInitialValue.displayValue)
  const [mentions, setMentions] = useState(parsedInitialValue.mentions)
  const [activeTrigger, setActiveTrigger] = useState<ReturnType<typeof getMentionTrigger>>()
  const [suppressedTriggerStartIndex, setSuppressedTriggerStartIndex] = useState<number | null>(null)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [scrollTop, setScrollTop] = useState(0)

  const debouncedQuery = useDebounce(activeTrigger?.query ?? '', 250)
  const { data: members, isLoading } = useSearchMembers(debouncedQuery, 0, PAGE_SIZE)

  const options = useMemo(() => mapMembersToMentionOptions(members?.data), [members?.data])
  const isSuppressed = activeTrigger?.startIndex === suppressedTriggerStartIndex
  const isMenuOpen = activeTrigger !== undefined && !isSuppressed
  const highlightedOption = options[highlightedIndex]
  const displaySegments = useMemo(() => {
    const segments: Array<{ content: string, isMention: boolean }> = []
    let searchStartIndex = 0

    for (const mention of mentions) {
      const mentionIndex = displayValue.indexOf(mention.displayText, searchStartIndex)

      if (mentionIndex === -1) {
        continue
      }

      if (mentionIndex > searchStartIndex) {
        segments.push({
          content: displayValue.slice(searchStartIndex, mentionIndex),
          isMention: false,
        })
      }

      segments.push({
        content: mention.displayText,
        isMention: true,
      })
      searchStartIndex = mentionIndex + mention.displayText.length
    }

    if (searchStartIndex < displayValue.length) {
      segments.push({
        content: displayValue.slice(searchStartIndex),
        isMention: false,
      })
    }

    return segments
  }, [displayValue, mentions])

  useEffect(() => {
    if (value === lastMarkdownValueRef.current) {
      return
    }

    const parsedValue = parseMarkdownMentions(value)
    lastMarkdownValueRef.current = value
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setDisplayValue(parsedValue.displayValue)
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setMentions(parsedValue.mentions)
  }, [value])

  const emitChange = (nextDisplayValue: string, nextMentions = mentions) => {
    const nextMarkdownValue = applyMarkdownMentions(nextDisplayValue, nextMentions)
    lastMarkdownValueRef.current = nextMarkdownValue
    onChange(nextMarkdownValue)
  }

  const updateActiveTrigger = (textarea: HTMLTextAreaElement) => {
    const nextTrigger = getMentionTrigger(textarea.value, textarea.selectionStart)
    setActiveTrigger(nextTrigger)
    setHighlightedIndex(0)

    if (!nextTrigger || nextTrigger.startIndex !== suppressedTriggerStartIndex) {
      setSuppressedTriggerStartIndex(null)
    }
  }

  const insertMention = (selectedOption = highlightedOption) => {
    if (!activeTrigger || !selectedOption) {
      return
    }

    const textarea = textareaRef.current
    const selectionEnd = textarea?.selectionEnd ?? displayValue.length
    const mentionLink = `[${selectedOption.insertText}](${selectedOption.href})`
    const nextDisplayValue = `${displayValue.slice(0, activeTrigger.startIndex)}${selectedOption.insertText} ${displayValue.slice(selectionEnd)}`
    const nextMentions = [...mentions, { displayText: selectedOption.insertText, markdownText: mentionLink }]
    const nextCaretIndex = activeTrigger.startIndex + selectedOption.insertText.length + 1

    setDisplayValue(nextDisplayValue)
    setMentions(nextMentions)
    emitChange(nextDisplayValue, nextMentions)
    setActiveTrigger(undefined)
    setSuppressedTriggerStartIndex(null)

    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(nextCaretIndex, nextCaretIndex)
    })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isMenuOpen && event.key === 'Escape') {
      event.preventDefault()
      setSuppressedTriggerStartIndex(activeTrigger?.startIndex ?? null)
      setActiveTrigger(undefined)
      return
    }

    if (isMenuOpen && event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightedIndex(currentIndex => Math.min(currentIndex + 1, Math.max(options.length - 1, 0)))
      return
    }

    if (isMenuOpen && event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightedIndex(currentIndex => Math.max(currentIndex - 1, 0))
      return
    }

    if (isMenuOpen && event.key === 'Enter' && highlightedOption) {
      event.preventDefault()
      insertMention()
      return
    }

    onKeyDown?.(event)
  }

  return (
    <div className="relative">
      {displayValue && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden whitespace-pre-wrap break-words px-3 py-2 text-base text-foreground md:text-sm"
        >
          <div style={{ transform: `translateY(-${scrollTop}px)` }}>
            {displaySegments.map((segment, index) => (
              <span
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                className={segment.isMention ? 'font-medium text-primary' : undefined}
              >
                {segment.content}
              </span>
            ))}
          </div>
        </div>
      )}

      <Textarea
        {...props}
        ref={textareaRef}
        value={displayValue}
        onChange={(event) => {
          const nextDisplayValue = event.currentTarget.value
          const nextMentions = mentions.filter(mention => nextDisplayValue.includes(mention.displayText))

          setDisplayValue(nextDisplayValue)
          setMentions(nextMentions)
          emitChange(nextDisplayValue, nextMentions)
          updateActiveTrigger(event.currentTarget)
        }}
        onKeyDown={handleKeyDown}
        onSelect={(event) => {
          onSelect?.(event)
          updateActiveTrigger(event.currentTarget)
        }}
        onScroll={(event) => {
          onScroll?.(event)
          setScrollTop(event.currentTarget.scrollTop)
        }}
        onClick={(event) => {
          onClick?.(event)
          updateActiveTrigger(event.currentTarget)
        }}
        onFocus={(event) => {
          onFocus?.(event)
          updateActiveTrigger(event.currentTarget)
        }}
        className={cn('relative z-10 bg-transparent text-transparent caret-foreground selection:bg-primary/20', className)}
      />

      {isMenuOpen && (
        <div className="bg-popover text-popover-foreground absolute z-[100] mt-1 max-h-64 w-full overflow-auto rounded-md border p-1 shadow-md">
          {isLoading && (
            <div className="flex items-center justify-center p-3">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          )}

          {!isLoading && options.length === 0 && (
            <div className="text-muted-foreground px-3 py-2 text-sm">
              No members found
            </div>
          )}

          {!isLoading && options.map((option, index) => (
            <button
              key={option.id}
              type="button"
              className={cn(
                'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none',
                index === highlightedIndex && 'bg-accent text-accent-foreground',
              )}
              onMouseDown={(event) => {
                event.preventDefault()
                setHighlightedIndex(index)
                insertMention(option)
              }}
            >
              <Avatar className="h-7 w-7">
                <AvatarImage src={option.avatarUrl} />
                <AvatarFallback>
                  {option.firstName.charAt(0)}
                  {option.lastName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{option.label}</span>
                {option.subtitle && <span className="text-muted-foreground truncate text-xs">{option.subtitle}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
