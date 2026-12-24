import { cn } from '@lonestone/ui/lib/utils'
import Markdown from 'react-markdown'
import { Link } from 'react-router'
import remarkGfm from 'remark-gfm'

/**
 * Markdown written by a third party (the assistant): raw HTML is skipped and images are never
 * loaded, only their alt text is shown, so that a message cannot fetch a remote resource.
 */
export default function ChatMarkdown({ markdown, className }: { markdown: string, className?: string }) {
  return (
    <div className={cn('space-y-2 break-words [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li]:my-0.5 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_pre]:overflow-x-auto [&_table]:text-xs [&_th]:border [&_td]:border [&_th]:px-1 [&_td]:px-1', className)}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children }) => href?.startsWith('/') && !href.startsWith('//')
            ? <Link to={href} className="text-primary underline">{children}</Link>
            : <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">{children}</a>,
          img: ({ alt }) => (alt ? <span>{alt}</span> : null),
          h1: ({ children }) => <p className="font-bold">{children}</p>,
          h2: ({ children }) => <p className="font-bold">{children}</p>,
          h3: ({ children }) => <p className="font-semibold">{children}</p>,
        }}
      >
        {markdown}
      </Markdown>
    </div>
  )
}
