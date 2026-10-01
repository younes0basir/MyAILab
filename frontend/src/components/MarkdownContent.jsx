import { Component, memo } from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { CodeBlock } from './CodeBlock.jsx'

const remarkPlugins = [remarkGfm, remarkMath]
const remarkPluginsWithBreaks = [remarkGfm, remarkMath, remarkBreaks]
const rehypePlugins = [[rehypeKatex, { throwOnError: false, errorColor: 'currentColor' }]]

function safeUrl(url) {
  if (/^(https?:|mailto:)/i.test(url)) return url
  return ''
}

const markdownComponents = {
  pre({ children }) {
    return children
  },
  code({ className, children }) {
    const text = String(children).replace(/\n$/, '')
    const match = /language-([\w#+-]+)/.exec(className || '')
    if (match || text.includes('\n')) {
      return <CodeBlock language={match?.[1] || 'text'} code={text} />
    }
    return <code>{text}</code>
  },
  a({ href, children }) {
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  },
  table({ children }) {
    return (
      <div className="markdown-table">
        <table>{children}</table>
      </div>
    )
  },
}

class MarkdownBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(previous) {
    if (previous.content !== this.props.content && this.state.failed) {
      this.setState({ failed: false })
    }
  }

  render() {
    if (this.state.failed) {
      return <p className="whitespace-pre-wrap">{this.props.content}</p>
    }
    return this.props.children
  }
}

function MarkdownContentBase({ content, breaks = false }) {
  return (
    <MarkdownBoundary content={content}>
      <div className="markdown">
        <ReactMarkdown
          remarkPlugins={breaks ? remarkPluginsWithBreaks : remarkPlugins}
          rehypePlugins={rehypePlugins}
          urlTransform={safeUrl}
          components={markdownComponents}
        >
          {content}
        </ReactMarkdown>
      </div>
    </MarkdownBoundary>
  )
}

export const MarkdownContent = memo(MarkdownContentBase)
