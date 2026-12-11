import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Element, ElementContent } from 'hast'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock3, Copy, Dumbbell, Flame, Lightbulb, Target } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { BrandMark } from '@/components/brand/BrandLogo'

export interface Message {
  role: 'user' | 'assistant'
  content: string
  ts: string
  localId: string
}

const exercisePattern = /\b\d+\s*(?:(?:sets?\s*)?[×x]\s*\d+|sets?\s+(?:of\s+)?\d+\s*reps?)\b/i
const metricPattern = /^(duration|frequency|(?:training )?focus|(?:estimated )?calories)\s*:\s*(.+)$/i

function textOf(node?: ElementContent): string {
  if (node?.type === 'text') return node.value
  return node?.type === 'element' ? node.children.map(textOf).join('') : ''
}

function listItems(node?: Element) {
  return (
    node?.children.filter((child): child is Element => child.type === 'element' && child.tagName === 'li') ??
    []
  )
}

// Leave rich Markdown (links, nested lists, code, etc.) intact in its original list.
function simpleText(node: ElementContent): boolean {
  return (
    node.type === 'text' ||
    (node.type === 'element' &&
      ['li', 'strong', 'em', 'p'].includes(node.tagName) &&
      node.children.every(simpleText))
  )
}

const components: Components = {
  ul: ({ node, children, ...props }) => {
    const items = listItems(node)
    const metrics = items.map((item) => simpleText(item) && textOf(item).trim().match(metricPattern))
    if (metrics.length >= 2 && metrics.every((match) => !!match)) {
      return (
        <dl className="coach-metrics">
          {metrics.map((match, i) => {
            if (!match) return null
            const [, label, value] = match
            const Icon = /duration/i.test(label)
              ? Clock3
              : /frequency/i.test(label)
                ? CalendarDays
                : /calories/i.test(label)
                  ? Flame
                  : Target
            return (
              <div key={i}>
                <dt>
                  <Icon />
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            )
          })}
        </dl>
      )
    }
    return (
      <ul
        {...props}
        className={items.some((item) => exercisePattern.test(textOf(item))) ? 'coach-exercises' : undefined}
      >
        {children}
      </ul>
    )
  },
  ol: ({ node, children, ...props }) => (
    <ol
      {...props}
      className={
        listItems(node).some((item) => exercisePattern.test(textOf(item))) ? 'coach-exercises' : undefined
      }
    >
      {children}
    </ol>
  ),
  p: ({ node, children }) =>
    /^pro tip\s*:/i.test(textOf(node)) ? (
      <p className="coach-pro-tip">
        <Lightbulb />
        <span>{children}</span>
      </p>
    ) : (
      <p>{children}</p>
    ),
  table: ({ children }) => (
    <div className="coach-table">
      <table>{children}</table>
    </div>
  ),
}

export function CoachMessage({
  message,
  name,
  busy,
  customize,
}: {
  message: Message
  name: string
  busy: boolean
  customize: (text: string) => void
}) {
  const isUser = message.role === 'user'
  const timestamp = new Date(message.ts)
  const routine = isUser ? [] : message.content.split('\n').filter((line) => exercisePattern.test(line))
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      toast.success('Reply copied.')
    } catch {
      toast.error('Unable to copy. Select the reply text to copy it manually.')
    }
  }
  return (
    <article
      className={`coach-message ${isUser ? 'from-user' : 'from-coach'}`}
      aria-label={isUser ? 'Your message' : 'Coach reply'}
    >
      <span aria-hidden="true" className={`coach-avatar ${isUser ? 'user-avatar' : ''}`}>
        {isUser ? (
          name
            .trim()
            .split(/\s+/)
            .map((s) => s[0])
            .slice(0, 2)
            .join('')
            .toUpperCase()
        ) : (
          <BrandMark theme="dark" className="w-5 h-5" />
        )}
      </span>
      <div className="coach-message-body">
        <div className="coach-bubble">
          {isUser ? (
            message.content
          ) : (
            <div className="coach-markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>
        <div className="coach-message-actions">
          {!isUser && (
            <button onClick={() => void copy()}>
              <Copy /> Copy
            </button>
          )}
          {routine.length > 0 && (
            <>
              <button disabled={busy} onClick={() => customize(routine.join('\n'))}>
                <Dumbbell />
                Customize with Coach
              </button>
              <Link to="/workout/recommend">
                Open workout planner <ArrowRight />
              </Link>
            </>
          )}
          {Number.isFinite(timestamp.getTime()) && (
            <time dateTime={message.ts} title={timestamp.toLocaleString()}>
              {timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </time>
          )}
        </div>
      </div>
    </article>
  )
}
