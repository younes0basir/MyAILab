import { useCallback, useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard.js'
import { useChat } from '../hooks/useChat.js'
import { useMediaQuery } from '../hooks/useMediaQuery.js'
import { useTheme } from '../hooks/useTheme.js'
import { ChatArea } from './ChatArea.jsx'
import { ChatComposer } from './ChatComposer.jsx'
import { ChatHeader } from './ChatHeader.jsx'
import { ConfirmDialog } from './ConfirmDialog.jsx'
import { Sidebar } from './Sidebar.jsx'

export function ChatLayout() {
  const chat = useChat()
  const { isDark, toggleTheme } = useTheme()
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const [desktopOpen, setDesktopOpen] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [prefill, setPrefill] = useState(null)
  const [focusToken, setFocusToken] = useState(0)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(0)
  const prefillToken = useRef(0)

  const notify = useCallback((message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 1800)
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    if (isDesktop) setMobileOpen(false)
  }, [isDesktop])

  useEffect(() => {
    const locked = (!isDesktop && mobileOpen) || Boolean(pendingDelete)
    document.body.style.overflow = locked ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [isDesktop, mobileOpen, pendingDelete])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key !== 'Escape') return
      if (pendingDelete) {
        setPendingDelete(null)
        return
      }
      if (!isDesktop && mobileOpen) setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pendingDelete, isDesktop, mobileOpen])

  const closeConfirm = useCallback(() => setPendingDelete(null), [])

  function toggleSidebar() {
    if (isDesktop) setDesktopOpen((open) => !open)
    else setMobileOpen((open) => !open)
  }

  function handleNewChat() {
    chat.newChat()
    setMobileOpen(false)
    setFocusToken((token) => token + 1)
  }

  function handleSelect(id) {
    chat.selectConversation(id)
    setMobileOpen(false)
  }

  const handleCopy = useCallback(async (text) => {
    const ok = await copyText(text)
    if (!ok) notify('Could not copy')
    return ok
  }, [notify])

  async function handleShare() {
    const conversation = chat.activeConversation
    if (!conversation || conversation.messages.length === 0) {
      notify('Nothing to share yet')
      return
    }
    const transcript = conversation.messages
      .map((message) => `${message.role === 'user' ? 'You' : 'Assistant'}\n${message.content}`)
      .join('\n\n')
    const ok = await copyText(transcript)
    notify(ok ? 'Conversation copied' : 'Could not copy')
  }

  function handleSuggest(prompt, mode) {
    if (mode) chat.selectMode(mode)
    prefillToken.current += 1
    setPrefill({ text: prompt, token: prefillToken.current })
  }

  const sidebarLabel = isDesktop
    ? (desktopOpen ? 'Hide sidebar' : 'Show sidebar')
    : (mobileOpen ? 'Close sidebar' : 'Open sidebar')

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
      <Sidebar
        conversations={chat.conversations}
        activeId={chat.activeConversation?.id ?? null}
        mobileOpen={mobileOpen}
        desktopOpen={desktopOpen}
        isDesktop={isDesktop}
        onClose={() => setMobileOpen(false)}
        onNewChat={handleNewChat}
        onSelect={handleSelect}
        onRename={chat.renameConversation}
        onDelete={setPendingDelete}
        onTogglePin={chat.togglePin}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        <ChatHeader
          modelId={chat.modelId}
          models={chat.models}
          onModelChange={chat.selectModel}
          onToggleSidebar={toggleSidebar}
          sidebarLabel={sidebarLabel}
          onShare={handleShare}
        />
        <ChatArea
          conversation={chat.activeConversation}
          onSuggest={handleSuggest}
          busy={chat.busy}
          onEdit={chat.editMessage}
          onCopy={handleCopy}
          onRegenerate={chat.regenerate}
          onFeedback={chat.toggleFeedback}
        />
        <ChatComposer
          generating={chat.busy}
          mode={chat.mode}
          onModeChange={chat.selectMode}
          onSend={chat.sendMessage}
          onStop={chat.stop}
          onNotify={notify}
          prefill={prefill}
          focusToken={focusToken}
        />
      </main>
      {pendingDelete ? (
        <ConfirmDialog
          title="Delete conversation?"
          body={`This will permanently remove “${pendingDelete.title}”.`}
          confirmLabel="Delete"
          onCancel={closeConfirm}
          onConfirm={() => {
            chat.deleteConversation(pendingDelete.id)
            setPendingDelete(null)
          }}
        />
      ) : null}
      {toast ? (
        <div role="status" className="pointer-events-none fixed top-4 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-accent px-3 py-1.5 text-sm text-accent-ink panel-shadow">
          {toast}
        </div>
      ) : null}
    </div>
  )
}
