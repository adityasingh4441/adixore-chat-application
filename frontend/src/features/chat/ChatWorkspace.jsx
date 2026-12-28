import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { ArrowDown, X } from 'lucide-react'
import ConversationSettingsDialog from '../conversations/components/ConversationSettingsDialog.jsx'
import useConversationActions from '../conversations/hooks/useConversationActions.js'
import useUserSearch from '../conversations/hooks/useUserSearch.js'
import AccountSettingsDialog from '../profile/components/AccountSettingsDialog.jsx'
import ProfilePhotoDialog from '../profile/components/ProfilePhotoDialog.jsx'
import useProfileSettings from '../profile/hooks/useProfileSettings.js'
import useMessageSearch from '../messages/hooks/useMessageSearch.js'
import useMessageActions from '../messages/hooks/useMessageActions.js'
import useSidebarResize from './hooks/useSidebarResize.js'
import { api, socketUrl } from '../../services/api.js'
import { getErrorMessage } from '../../utils/errorMessage.js'
import ChatPanel from './components/ChatPanel.jsx'
import ConversationSidebar from './components/ConversationSidebar.jsx'
import '../../App.css'

export default function ChatWorkspace({ session, setSession, onLogout }) {
  const [conversations, setConversations] = useState([])
  const [active, setActive] = useState(null)
  const [messages, setMessages] = useState([])
  const [onlineIds, setOnlineIds] = useState(new Set())
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [messageSearchOpen, setMessageSearchOpen] = useState(false)
  const [messageQuery, setMessageQuery] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [typingIds, setTypingIds] = useState(new Set())
  const [connection, setConnection] = useState('connecting')
  const [toast, setToast] = useState('')
  const [mobileChat, setMobileChat] = useState(false)
  const [profileMenu, setProfileMenu] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const sidebarResize = useSidebarResize()
  const socketRef = useRef(null)
  const endRef = useRef(null)
  const typingTimeout = useRef(null)
  const emojiPickerRef = useRef(null)
  const fileInputRef = useRef(null)
  const pendingMessageRef = useRef(null)
  const activeRef = useRef(active)
  const user = session?.user
  const userId = user?._id

  useEffect(() => {
    activeRef.current = active
  }, [active])

  const request = useCallback((config) => api({ ...config, headers: { ...config.headers, Authorization: `Bearer ${session.token}` } }), [session.token])
  const activePerson = active?.participants?.find((person) => person._id !== user?._id)
  const activeOnline = Boolean(activePerson && onlineIds.has(activePerson._id))
  const activeMuted = Boolean(active?.mutedBy?.some((id) => id.toString() === userId))
  const activeBlocked = Boolean(active?.blockedBy?.length)
  const activeBlockedByMe = Boolean(active?.blockedBy?.some((id) => id.toString() === userId))
  const {
    accountSettingsOpen,
    accountSaving,
    accountError,
    accountForm,
    setAccountForm,
    avatarFile,
    avatarPreview,
    removeAvatar,
    profileFileInputRef,
    profileViewer,
    setProfileViewer,
    openAccountSettings,
    openProfileViewer,
    changePhotoFromViewer,
    removePhotoFromViewer,
    closeAccountSettings,
    selectProfilePicture,
    saveAccountSettings,
  } = useProfileSettings({
    user,
    userId,
    request,
    setSession,
    setActive,
    setConversations,
    setMessages,
    setToast,
    setProfileMenu,
  })
  const userSearch = useUserSearch({ request, search, showSearch, token: session.token, setToast })
  const messageSearch = useMessageSearch({
    request,
    conversationId: active?._id,
    query: messageQuery,
    open: messageSearchOpen,
    token: session.token,
    messages,
    setMessages,
    setOpen: setMessageSearchOpen,
    setQuery: setMessageQuery,
    pendingMessageRef,
    setToast,
  })
  const messageActions = useMessageActions({
    active,
    activeBlocked,
    draft,
    request,
    socketRef,
    typingTimeout,
    setDraft,
    setToast,
    setMessages,
    setConversations,
  })
  const logout = useCallback(() => {
    socketRef.current?.disconnect()
    onLogout()
    setConversations([])
    setActive(null)
  }, [onLogout])

  const loadConversations = useCallback(async () => {
    const { data } = await request({ url: '/conversations' })
    setConversations(data.conversations)
    return data.conversations
  }, [request])
  const {
    settingsSaving,
    startConversation,
    selectConversation,
    closeCurrentChat,
    updateConversationSettings,
    clearConversationHistory,
    deleteConversationForMe,
  } = useConversationActions({
    active,
    activePerson,
    userId,
    request,
    socketRef,
    typingTimeout,
    loadConversations,
    setConversations,
    setMessages,
    setTypingIds,
    setActive,
    setMobileChat,
    setShowSearch,
    setSearch,
    setMessageSearchOpen,
    setMessageQuery,
    setSettingsOpen,
    setShowEmojiPicker,
    setDraft,
    setToast,
  })

  useEffect(() => {
    if (!session?.token) return undefined
    let cancelled = false
    request({ url: '/auth/me' }).then(({ data }) => {
      if (!cancelled) setSession((current) => current ? { ...current, user: data.user } : current)
    }).catch(logout)
    return () => { cancelled = true }
  }, [session?.token, request, logout, setSession])

  useEffect(() => {
    if (!session?.token || !userId) return undefined
    request({ url: '/conversations' })
      .then(({ data }) => setConversations(data.conversations))
      .catch((error) => setToast(getErrorMessage(error, 'Could not load your conversations.')))
    const socket = io(socketUrl, { auth: { token: session.token }, reconnection: true })
    socketRef.current = socket
    socket.on('connect', () => setConnection('connected'))
    socket.on('disconnect', () => setConnection('reconnecting'))
    socket.on('connect_error', (error) => {
      setConnection('reconnecting')
      if (/expired|invalid/i.test(error.message)) logout()
    })
    socket.on('presence:update', ({ userId, online }) => {
      setOnlineIds((current) => {
        const next = new Set(current)
        if (online) next.add(userId)
        else next.delete(userId)
        return next
      })
    })
    socket.on('presence:snapshot', (userIds) => setOnlineIds(new Set(userIds)))
    socket.on('message:new', (message) => {
      const current = activeRef.current
      if (current?._id === message.conversation) {
        setMessages((items) => items.some((item) => item._id === message._id) ? items : [...items, message])
        if (message.sender._id !== userId) socket.emit('messages:read', { conversationId: message.conversation })
      }
      setConversations((items) => {
        const match = items.find((item) => item._id === message.conversation)
        if (!match) {
          loadConversations().catch((error) => setToast(getErrorMessage(error, 'Could not refresh conversations.')))
          return items
        }
        return [{ ...match, lastMessage: message, updatedAt: message.createdAt }, ...items.filter((item) => item._id !== match._id)]
      })
    })
    socket.on('typing:update', ({ conversationId, userId, typing }) => {
      if (activeRef.current?._id !== conversationId) return
      setTypingIds((current) => {
        const next = new Set(current)
        if (typing) next.add(userId)
        else next.delete(userId)
        return next
      })
    })
    socket.on('messages:read', ({ conversationId, readerId, messageIds }) => {
      if (readerId === userId || activeRef.current?._id !== conversationId) return
      setMessages((items) => items.map((item) => messageIds.includes(item._id) && !item.readBy.includes(readerId) ? { ...item, readBy: [...item.readBy, readerId] } : item))
    })
    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [session?.token, userId, request, loadConversations, logout])

  useEffect(() => {
    if (!session?.token || !active?._id) return undefined
    let cancelled = false
    request({ url: `/conversations/${active._id}/messages` }).then(({ data }) => {
      if (cancelled) return
      setMessages(data.messages)
      socketRef.current?.emit('messages:read', { conversationId: active._id })
    }).catch((error) => setToast(getErrorMessage(error, 'Could not load messages.')))
    return () => { cancelled = true }
  }, [active?._id, session?.token, request])

  useEffect(() => {
    const messageId = pendingMessageRef.current
    if (messageId) {
      const element = document.getElementById(`message-${messageId}`)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        pendingMessageRef.current = null
        return
      }
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typingIds])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    if (!showEmojiPicker) return undefined
    const closeOnOutsideClick = (event) => {
      if (!emojiPickerRef.current?.contains(event.target)) setShowEmojiPicker(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowEmojiPicker(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [showEmojiPicker])

  return (
    <main className="app-shell" style={{ '--sidebar-width': `${sidebarResize.width}px` }}>
      <ConversationSidebar
        user={user}
        token={session.token}
        conversations={conversations}
        active={active}
        onlineIds={onlineIds}
        search={search}
        onSearchChange={(event) => { setSearch(event.target.value); if (showSearch) userSearch.setSearching(event.target.value.trim().length >= 2) }}
        showSearch={showSearch}
        onToggleSearch={(open) => { setShowSearch((current) => open ?? !current); setSearch('') }}
        searchResults={userSearch.results}
        searching={userSearch.searching}
        onStartConversation={startConversation}
        onSelectConversation={selectConversation}
        onOpenProfileViewer={openProfileViewer}
        profileMenu={profileMenu}
        onToggleProfileMenu={() => setProfileMenu((current) => !current)}
        onOpenAccountSettings={openAccountSettings}
        onLogout={logout}
        connection={connection}
        mobileChat={mobileChat}
        onShowHelp={() => setToast('Setup instructions and the Postman collection are in README.md.')}
      />
      <div {...sidebarResize.resizerProps} />
      <section className={`chat-panel ${mobileChat ? 'chat-visible' : ''}`}>
        <ChatPanel
          active={active}
          activePerson={activePerson}
          activeOnline={activeOnline}
          activeBlocked={activeBlocked}
          activeBlockedByMe={activeBlockedByMe}
          session={session}
          userId={userId}
          messages={messages}
          typingIds={typingIds}
          endRef={endRef}
          messageSearchOpen={messageSearchOpen}
          messageQuery={messageQuery}
          messageResults={messageSearch.results}
          messageSearchLoading={messageSearch.loading}
          settingsOpen={settingsOpen}
          draft={draft}
          uploading={messageActions.uploading}
          fileInputRef={fileInputRef}
          emojiPickerRef={emojiPickerRef}
          showEmojiPicker={showEmojiPicker}
          onMobileBack={() => setMobileChat(false)}
          onOpenProfileViewer={openProfileViewer}
          onCloseChat={closeCurrentChat}
          onToggleMessageSearch={() => { setMessageSearchOpen((open) => !open); setMessageQuery(''); messageSearch.clearResults(); setSettingsOpen(false) }}
          onCloseMessageSearch={() => { setMessageSearchOpen(false); setMessageQuery(''); messageSearch.clearResults() }}
          onMessageQueryChange={(value) => { setMessageQuery(value); messageSearch.clearResults() }}
          onOpenSearchResult={messageSearch.openSearchResult}
          onToggleSettings={() => { setSettingsOpen((open) => !open); setMessageSearchOpen(false) }}
          onDraftChange={messageActions.handleDraft}
          onSendMessage={messageActions.sendMessage}
          onUploadAttachment={messageActions.uploadAttachment}
          onToggleEmojiPicker={(open) => setShowEmojiPicker(open ?? !showEmojiPicker)}
        />
      </section>
      {settingsOpen && active && activePerson && <ConversationSettingsDialog
        person={activePerson}
        online={activeOnline}
        token={session.token}
        muted={activeMuted}
        blocked={activeBlocked}
        blockedByMe={activeBlockedByMe}
        saving={settingsSaving}
        onClose={() => setSettingsOpen(false)}
        onOpenProfileViewer={openProfileViewer}
        onToggleMuted={() => updateConversationSettings({ muted: !activeMuted })}
        onToggleBlocked={() => updateConversationSettings({ blocked: !activeBlockedByMe })}
        onClearHistory={clearConversationHistory}
        onDeleteConversation={deleteConversationForMe}
      />}
      {accountSettingsOpen && <AccountSettingsDialog
        user={user}
        online={onlineIds.has(userId)}
        token={session.token}
        accountForm={accountForm}
        accountError={accountError}
        avatarPreview={avatarPreview}
        avatarFile={avatarFile}
        removeAvatar={removeAvatar}
        profileFileInputRef={profileFileInputRef}
        accountSaving={accountSaving}
        onFormChange={(field, value) => setAccountForm((current) => ({ ...current, [field]: value }))}
        onChoosePhoto={selectProfilePicture}
        onCancelPhoto={() => {
          if (avatarPreviewRef.current) URL.revokeObjectURL(avatarPreviewRef.current)
          avatarPreviewRef.current = ''
          setAvatarPreview('')
          setAvatarFile(null)
        }}
        onToggleRemovePhoto={() => setRemoveAvatar((value) => !value)}
        onOpenProfileViewer={openProfileViewer}
        onClose={closeAccountSettings}
        onSubmit={saveAccountSettings}
      />}
      {profileViewer && <ProfilePhotoDialog
        profile={profileViewer}
        token={session.token}
        onClose={() => setProfileViewer(null)}
        onChangePhoto={changePhotoFromViewer}
        onRemovePhoto={removePhotoFromViewer}
      />}
      {toast && <div className="toast"><span className="toast-dot" />{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={15} /></button></div>}
      <button className="scroll-bottom" aria-label="Scroll to latest" onClick={() => endRef.current?.scrollIntoView({ behavior: 'smooth' })}><ArrowDown size={16} /></button>
    </main>
  )
}
