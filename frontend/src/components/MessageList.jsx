import { AssistantMessage } from './AssistantMessage.jsx'
import { UserMessage } from './UserMessage.jsx'

export function MessageList({ messages, launch, busy, onEdit, onCopy, onRegenerate, onFeedback, onEditImage }) {
  return (
    <div className={`mx-auto flex w-full max-w-[760px] flex-col gap-8 px-4 py-6 ${launch ? 'thread-launch' : ''}`}>
      {messages.map((message, index) => {
        const isLast = index === messages.length - 1
        if (message.role === 'user') {
          return (
            <UserMessage
              key={message.id}
              message={message}
              busy={busy}
              isLast={isLast}
              onEdit={onEdit}
              onCopy={onCopy}
            />
          )
        }
        return (
          <AssistantMessage
            key={message.id}
            message={message}
            busy={busy}
            isLast={isLast}
            onCopy={onCopy}
            onRegenerate={onRegenerate}
            onFeedback={onFeedback}
            onEditImage={onEditImage}
          />
        )
      })}
    </div>
  )
}
