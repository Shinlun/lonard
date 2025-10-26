import type { JSX } from 'react'
import { ContentEditable as LexicalContentEditable } from '@lexical/react/LexicalContentEditable'

interface Props {
  placeholder: string
  className?: string
  placeholderClassName?: string
}

export function ContentEditable({
  placeholder,
  className,
  placeholderClassName,
}: Props): JSX.Element {
  return (
    <LexicalContentEditable
      className={
        className
        ?? `ContentEditable__root relative block min-h-full overflow-auto focus:outline-none`
      }
      aria-placeholder={placeholder}
      placeholder={(
        <div
          className={
            placeholderClassName
            ?? `text-muted-foreground pointer-events-none absolute top-4.5 left-4 overflow-hidden text-ellipsis select-none`
          }
        >
          {placeholder}
        </div>
      )}
    />
  )
}
