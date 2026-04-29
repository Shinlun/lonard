import Markdown from 'react-markdown'
import { Link } from 'react-router'
import remarkGfm from 'remark-gfm'

export default function MarkdownViewer({ markdown }: { markdown: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => {
          const isLocalLink = href?.startsWith('/')

          return isLocalLink
            ? (
                <Link to={href ?? ''} className="text-primary">
                  {children}
                </Link>
              )
            : (
                <a href={href} target="_blank" className="text-primary">
                  {children}
                </a>
              )
        },
        h1: ({ children }) => (
          <span className="text-2xl font-bold mb-4">
            {children}
          </span>
        ),
        h2: ({ children }) => (
          <span className="text-xl font-bold">
            {children}
          </span>
        ),
        h3: ({ children }) => (
          <span className="text-lg font-bold">
            {children}
          </span>
        ),
      }}
    >
      {markdown}
    </Markdown>
  )
}
