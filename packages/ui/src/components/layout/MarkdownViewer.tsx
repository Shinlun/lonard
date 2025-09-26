import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function MarkdownViewer({ markdown }: { markdown: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => (
          <a href={href} target="_blank" className="text-primary">
            {children}
          </a>
        ),
        h1: ({ children }) => (
          <h1 className="text-2xl font-bold mb-4">
            {children}
          </h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-xl font-bold">
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-lg font-bold">
            {children}
          </h3>
        ),
      }}
    >
      {markdown}
    </Markdown>
  )
}
