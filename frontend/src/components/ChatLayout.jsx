import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { displayName } from '../auth/displayName.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { copyText } from '../lib/clipboard.js'
import { useChat } from '../hooks/useChat.js'
import { useMediaQuery } from '../hooks/useMediaQuery.js'
import { ChatArea } from './ChatArea.jsx'
import { ChatComposer } from './ChatComposer.jsx'
import { ChatHeader } from './ChatHeader.jsx'
import { ConfirmDialog } from './ConfirmDialog.jsx'
import { EmptyState } from './EmptyState.jsx'
import GradientWaves from './GradientWaves.jsx'
import { Sidebar } from './Sidebar.jsx'

export function ChatLayout() {
  const { user } = useAuth()
  const chat = useChat()
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const [desktopOpen, setDesktopOpen] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [focusToken, setFocusToken] = useState(0)
  const [toast, setToast] = useState('')
  const [launching, setLaunching] = useState(false)
  const toastTimer = useRef(0)
  const launchTimer = useRef(0)
  const chatRef = useRef(chat)
  chatRef.current = chat

  const notify = useCallback((message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 1800)
  }, [])

  useEffect(() => () => {
    window.clearTimeout(toastTimer.current)
    window.clearTimeout(launchTimer.current)
  }, [])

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

  const closeMobile = useCallback(() => setMobileOpen(false), [])

  const toggleSidebar = useCallback(() => {
    if (isDesktop) setDesktopOpen((open) => !open)
    else setMobileOpen((open) => !open)
  }, [isDesktop])

  const expandSidebar = useCallback(() => {
    if (isDesktop) setDesktopOpen(true)
    else setMobileOpen(true)
  }, [isDesktop])

  const handleNewChat = useCallback(() => {
    chatRef.current.newChat()
    setMobileOpen(false)
    setFocusToken((token) => token + 1)
  }, [])

  const handleSelect = useCallback((id) => {
    chatRef.current.selectConversation(id)
    setMobileOpen(false)
  }, [])

  const handleCopy = useCallback(async (text) => {
    const ok = await copyText(text)
    if (!ok) notify('Could not copy')
    return ok
  }, [notify])

  const handleShare = useCallback(async (source) => {
    const current = chatRef.current
    const conversation = source?.id
      ? current.conversations.find((item) => item.id === source.id)
      : current.activeConversation
    if (!conversation || conversation.messages.length === 0) {
      notify('Nothing to share yet')
      return
    }
    const transcript = conversation.messages
      .map((message) => `${message.role === 'user' ? 'You' : 'Assistant'}\n${message.content}`)
      .join('\n\n')
    const ok = await copyText(transcript)
    notify(ok ? 'Conversation copied' : 'Could not copy')
  }, [notify])

  const handleSend = useCallback((text, attachments) => {
    const current = chatRef.current
    const empty = (current.activeConversation?.messages.length ?? 0) === 0
    const publish = () => {
      current.sendMessage(text, attachments)
      if (!empty) return
      setLaunching(true)
      window.clearTimeout(launchTimer.current)
      launchTimer.current = window.setTimeout(() => setLaunching(false), 700)
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (empty && !reduced && typeof document.startViewTransition === 'function') {
      document.startViewTransition(() => {
        flushSync(publish)
      })
      return
    }
    publish()
  }, [])

  const isEmpty = (chat.activeConversation?.messages.length ?? 0) === 0

  const sidebarLabel = isDesktop
    ? (desktopOpen ? 'Collapse sidebar' : 'Expand sidebar')
    : (mobileOpen ? 'Close sidebar' : 'Open sidebar')

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
      <Sidebar
        conversations={chat.sidebarConversations}
        activeId={chat.activeConversation?.id ?? null}
        mobileOpen={mobileOpen}
        desktopOpen={desktopOpen}
        isDesktop={isDesktop}
        onClose={closeMobile}
        onExpand={expandSidebar}
        onToggleCollapse={toggleSidebar}
        onNewChat={handleNewChat}
        onSelect={handleSelect}
        onRename={chat.renameConversation}
        onDelete={setPendingDelete}
        onTogglePin={chat.togglePin}
        onShare={handleShare}
      />
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {isEmpty ? (
          <GradientWaves
            horizonColor="#000000"
            waveColor="#FF9FFC"
            crestColor="#FFFFFF"
            speed={0.65}
            amplitude={3}
            waveScale={0.6}
            waveRatio={0.9}
            swell={35}
            turbulence={20}
            tilt={1.11}
            zoom={1.0}
            height={5.5}
            fogDepth={15}
            detail="low"
            brightness={1.0}
            opacity={1.0}
            mouseInteraction={false}
            parallaxStrength={0.5}
            grain
            grainIntensity={0.05}
            className="pointer-events-none absolute inset-0 z-0"
          />
        ) : (
          <div className={`studio-glow ${launching ? 'is-live is-pulse' : ''}`} aria-hidden="true">
            <div className="studio-glow-orb" />
            <div className="studio-glow-rings" />
          </div>
        )}
        <ChatHeader
          onToggleSidebar={toggleSidebar}
          sidebarLabel={sidebarLabel}
          onShare={handleShare}
        />
        {isEmpty ? (
          <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-16">
            <EmptyState name={displayName(user)} />
            <div className="composer-shell mt-8 w-full max-w-[680px]">
              <ChatComposer
                hero
                generating={chat.busy}
                mode={chat.mode}
                imageModelId={chat.imageModelId}
                onImageModelChange={chat.selectImageModel}
                onModeChange={chat.selectMode}
                onSend={handleSend}
                onStop={chat.stop}
                onNotify={notify}
                focusToken={focusToken}
              />
            </div>
          </div>
        ) : (
          <>
            <ChatArea
              conversation={chat.activeConversation}
              launch={launching}
              busy={chat.busy}
              onEdit={chat.editMessage}
              onCopy={handleCopy}
              onRegenerate={chat.regenerate}
              onFeedback={chat.toggleFeedback}
            />
            <div className="composer-shell relative z-10">
              <ChatComposer
                generating={chat.busy}
                mode={chat.mode}
                imageModelId={chat.imageModelId}
                onImageModelChange={chat.selectImageModel}
                onModeChange={chat.selectMode}
                onSend={handleSend}
                onStop={chat.stop}
                onNotify={notify}
                focusToken={focusToken}
              />
            </div>
          </>
        )}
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
