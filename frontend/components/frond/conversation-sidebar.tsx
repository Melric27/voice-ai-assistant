'use client'

import { useState } from 'react'
import { Check, Loader2, MessageSquare, Plus, Trash2, X } from 'lucide-react'
import type { ConversationSummary } from '@/hooks/use-frond'
import { cn } from '@/lib/utils'

type ConversationSidebarProps = {
  conversations: ConversationSummary[]
  activeConversationId: string | null
  isLoading: boolean
  isSwitching: boolean
  isDesktopOpen: boolean
  isMobileOpen: boolean
  onCloseMobile: () => void
  onNewChat: () => void
  onSelectConversation: (conversationId: string) => void | Promise<void>
  onDeleteConversation: (conversationId: string) => void | Promise<void>
}

const focusRing =
  'focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-aqua'

function formatConversationTimestamp(isoDate: string): string {
  if (!isoDate) return ''
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return ''

  const diffSeconds = Math.floor((Date.now() - parsed.getTime()) / 1000)
  if (diffSeconds < 60) return 'Just now'
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`

  const days = Math.floor(diffSeconds / 86400)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`

  const now = new Date()
  const sameYear = parsed.getFullYear() === now.getFullYear()
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(parsed)
}

export function ConversationSidebar({
  conversations,
  activeConversationId,
  isLoading,
  isSwitching,
  isDesktopOpen,
  isMobileOpen,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
}: ConversationSidebarProps) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleSelect = (conversationId: string) => {
    if (isSwitching || deletingId === conversationId) return
    setConfirmingDeleteId(null)
    onCloseMobile()
    void onSelectConversation(conversationId)
  }

  const handleNewChat = () => {
    setConfirmingDeleteId(null)
    onCloseMobile()
    onNewChat()
  }

  const handleConfirmDelete = async (conversationId: string) => {
    if (deletingId) return
    setDeletingId(conversationId)
    try {
      await onDeleteConversation(conversationId)
    } finally {
      setDeletingId(null)
      setConfirmingDeleteId((current) => (current === conversationId ? null : current))
    }
  }

  return (
    <>
      {isMobileOpen && (
        <button
          type="button"
          aria-label="Close conversation sidebar"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-[#030a07]/65 backdrop-blur-xs transition-opacity lg:hidden"
        />
      )}

      <aside
        aria-label="Conversation history"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[min(86vw,320px)] flex-none flex-col border-r border-glass-line bg-[#071b14]/88 text-ivory shadow-[12px_0_40px_rgb(2_10_7_/_0.45)] backdrop-blur-xl transition-all duration-300 ease-out',
          isMobileOpen ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0 pointer-events-none',
          'lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:translate-x-0 lg:bg-[#071b14]/62 lg:shadow-none',
          isDesktopOpen
            ? 'lg:w-80 lg:opacity-100 lg:pointer-events-auto'
            : 'lg:w-0 lg:overflow-hidden lg:border-r-0 lg:opacity-0 lg:pointer-events-none',
        )}
      >
        <div className="flex h-full w-[min(86vw,320px)] flex-col lg:w-80">
          {/* Sidebar header */}
          <div className="flex items-center justify-between border-b border-glass-line px-4 py-4.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-xl border border-emerald/30 bg-emerald/12 text-emerald shadow-[inset_0_1px_0_rgb(232_238_232_/_0.14)]"
              >
                <svg viewBox="0 0 24 24" className="size-4" fill="none">
                  <path
                    d="M12 3C16.5 6 19 10.5 18 15.5C17.2 19.2 14.5 21 12 21.5C9.5 21 6.8 19.2 6 15.5C5 10.5 7.5 6 12 3Z"
                    fill="currentColor"
                    fillOpacity="0.28"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path d="M12 6.5V21" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
              </span>
              <div className="flex flex-col">
                <span className="text-[15px] font-semibold tracking-tight text-ivory">frond</span>
                <span className="text-[11px] tracking-[0.08em] text-sage uppercase">Conversations</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className={cn(
                'grid size-8 cursor-pointer place-items-center rounded-full border border-glass-line bg-glass text-sage transition-colors hover:bg-ivory/10 hover:text-ivory lg:hidden',
                focusRing,
              )}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* New Chat action */}
          <div className="px-3.5 pt-3.5 pb-2">
            <button
              type="button"
              onClick={handleNewChat}
              className={cn(
                'flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald/35 bg-emerald/14 px-4 py-2.5 text-sm font-medium tracking-wide text-ivory shadow-[inset_0_1px_0_rgb(232_238_232_/_0.14)] transition-all hover:border-emerald/55 hover:bg-emerald/22',
                focusRing,
              )}
            >
              <Plus className="size-4 text-emerald" aria-hidden="true" />
              <span>New Chat</span>
            </button>
          </div>

          {/* Switching status banner */}
          {isSwitching && (
            <div
              role="status"
              aria-live="polite"
              className="mx-3.5 mb-2 flex items-center gap-2 rounded-xl border border-aqua/25 bg-aqua/8 px-3 py-2 text-xs text-aqua"
            >
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              <span>Loading conversation…</span>
            </div>
          )}

          {/* Conversation list */}
          <div className="flex items-center justify-between px-4 pt-2 pb-1.5">
            <span className="text-[11px] tracking-[0.1em] text-sage/80 uppercase">Recent</span>
            {isLoading && conversations.length > 0 && (
              <Loader2 className="size-3.5 animate-spin text-sage" aria-label="Refreshing conversations" />
            )}
          </div>

          <nav aria-label="Saved conversations" className="flex-1 overflow-y-auto px-3 pb-4">
            {isLoading && conversations.length === 0 ? (
              <div className="flex flex-col gap-2 pt-1" aria-label="Loading conversations">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-18 animate-pulse rounded-2xl border border-glass-line bg-glass p-3.5"
                  >
                    <div className="h-3 w-3/4 rounded-full bg-ivory/10" />
                    <div className="mt-3 h-2.5 w-1/3 rounded-full bg-ivory/8" />
                  </div>
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="frond-glass mt-2 flex flex-col items-center gap-2.5 rounded-2xl px-4 py-7 text-center">
                <span className="grid size-10 place-items-center rounded-full border border-glass-line bg-ivory/5 text-aqua">
                  <MessageSquare className="size-4.5" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-ivory">No conversations yet</p>
                <p className="text-xs leading-relaxed text-sage">
                  Tap the leaf microphone and speak to start your first conversation.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2 pt-1">
                {conversations.map((conversation) => {
                  const isActive = conversation.id === activeConversationId
                  const isConfirming = confirmingDeleteId === conversation.id
                  const isDeleting = deletingId === conversation.id
                  const preview = conversation.last_message?.trim() || 'New conversation'
                  const timestamp = formatConversationTimestamp(conversation.updated_at || conversation.created_at)

                  return (
                    <li
                      key={conversation.id}
                      className={cn(
                        'group rounded-2xl border transition-all duration-200',
                        isActive
                          ? 'border-emerald/45 bg-emerald/14 shadow-[0_6px_24px_rgb(79_175_120_/_0.12),inset_0_1px_0_rgb(232_238_232_/_0.14)]'
                          : 'border-glass-line bg-glass hover:border-ivory/22 hover:bg-ivory/9',
                      )}
                    >
                      <div className="flex items-start gap-1.5 p-2">
                        <button
                          type="button"
                          disabled={isSwitching || isDeleting}
                          aria-current={isActive ? 'true' : undefined}
                          onClick={() => handleSelect(conversation.id)}
                          className={cn(
                            'flex min-w-0 flex-1 cursor-pointer flex-col gap-1.5 rounded-xl px-2 py-1.5 text-left transition-opacity disabled:cursor-wait disabled:opacity-60',
                            focusRing,
                          )}
                        >
                          <div className="flex items-start gap-2">
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="mt-1.5 size-1.5 flex-none rounded-full bg-emerald shadow-[0_0_8px_rgb(79_175_120_/_0.8)]"
                              />
                            )}
                            <span className="line-clamp-2 text-[13.5px] leading-snug font-medium text-ivory">
                              {preview}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-sage">
                            {timestamp && <span>{timestamp}</span>}
                            {timestamp && <span aria-hidden="true">·</span>}
                            <span>
                              {conversation.message_count}{' '}
                              {conversation.message_count === 1 ? 'message' : 'messages'}
                            </span>
                          </div>
                        </button>

                        {!isConfirming && (
                          <button
                            type="button"
                            disabled={isDeleting}
                            aria-label={`Delete conversation: ${preview}`}
                            onClick={() => setConfirmingDeleteId(conversation.id)}
                            className={cn(
                              'mt-1 grid size-7.5 flex-none cursor-pointer place-items-center rounded-xl text-sage/75 transition-all hover:bg-ivory/10 hover:text-ivory sm:opacity-65 sm:group-hover:opacity-100 sm:focus-visible:opacity-100',
                              focusRing,
                            )}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {isConfirming && (
                        <div className="flex items-center justify-between gap-2 border-t border-glass-line px-3 py-2 text-xs">
                          <span className="text-sage">Delete chat?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmingDeleteId(null)}
                              className={cn(
                                'cursor-pointer rounded-full border border-glass-line px-2.5 py-1 text-[11px] text-sage transition-colors hover:bg-ivory/10 hover:text-ivory disabled:opacity-50',
                                focusRing,
                              )}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleConfirmDelete(conversation.id)}
                              className={cn(
                                'inline-flex cursor-pointer items-center gap-1 rounded-full border border-aqua/35 bg-aqua/14 px-2.5 py-1 text-[11px] font-medium text-ivory transition-colors hover:bg-aqua/24 disabled:cursor-wait disabled:opacity-60',
                                focusRing,
                              )}
                            >
                              {isDeleting ? (
                                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <Check className="size-3 text-aqua" aria-hidden="true" />
                              )}
                              <span>{isDeleting ? 'Deleting…' : 'Delete'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </nav>
        </div>
      </aside>
    </>
  )
}

