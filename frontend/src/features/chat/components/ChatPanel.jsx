import { ArrowLeft, MoreHorizontal, Search, Shield, X } from 'lucide-react'
import Avatar from '../../profile/components/Avatar.jsx'
import MessageComposer from '../../messages/components/MessageComposer.jsx'
import MessageList from '../../messages/components/MessageList.jsx'
import MessageSearchPanel from '../../messages/components/MessageSearchPanel.jsx'
import { timeLabel } from '../../../utils/formatDate.js'
import BrandLogo from '../../../components/BrandLogo.jsx'

function WelcomePanel() {
  return (
    <div className="welcome-panel">
      <BrandLogo className="welcome-brand-logo" label="Mellow" />
    </div>
  )
}

export default function ChatPanel({
  active,
  activePerson,
  activeOnline,
  activeBlocked,
  activeBlockedByMe,
  session,
  userId,
  messages,
  typingIds,
  endRef,
  messageSearchOpen,
  messageQuery,
  messageResults,
  messageSearchLoading,
  settingsOpen,
  draft,
  uploading,
  fileInputRef,
  emojiPickerRef,
  showEmojiPicker,
  onMobileBack,
  onOpenProfileViewer,
  onCloseChat,
  onToggleMessageSearch,
  onCloseMessageSearch,
  onMessageQueryChange,
  onOpenSearchResult,
  onToggleSettings,
  onDraftChange,
  onSendMessage,
  onUploadAttachment,
  onToggleEmojiPicker,
}) {
  if (!active || !activePerson) return <WelcomePanel />

  return (
    <>
      <header className="chat-header">
        <button className="mobile-back" aria-label="Back to conversations" onClick={onMobileBack}><ArrowLeft size={19} /></button>
        <Avatar name={activePerson.name} online={activeOnline} small avatarUrl={activePerson.avatarUrl} token={session.token} color="tone-1" onClick={() => onOpenProfileViewer(activePerson, activeOnline)} />
        <div className="chat-person"><strong>{activePerson.name}</strong><span>{activeOnline ? <><i className="status-dot" />Online now</> : `Last seen ${timeLabel(activePerson.lastSeen) || 'a while ago'}`}</span></div>
        <button className="icon-button chat-close-button" aria-label="Close chat" title="Close chat" onClick={onCloseChat}><X size={18} /></button>
        <div className="header-actions"><button className={`icon-button ${messageSearchOpen ? 'active-action' : ''}`} aria-label="Search messages" onClick={onToggleMessageSearch}><Search size={18} /></button><button className={`icon-button ${settingsOpen ? 'active-action' : ''}`} aria-label="Conversation settings" onClick={onToggleSettings}><MoreHorizontal size={20} /></button></div>
      </header>
      {messageSearchOpen && <MessageSearchPanel
        query={messageQuery}
        results={messageResults}
        loading={messageSearchLoading}
        onQueryChange={onMessageQueryChange}
        onClose={onCloseMessageSearch}
        onSelectResult={onOpenSearchResult}
      />}
      <MessageList
        messages={messages}
        userId={userId}
        activePerson={activePerson}
        activeOnline={activeOnline}
        token={session.token}
        typingIds={typingIds}
        endRef={endRef}
        onOpenProfileViewer={onOpenProfileViewer}
      />
      {activeBlocked && <div className="blocked-notice"><Shield size={14} />{activeBlockedByMe ? `You blocked ${activePerson.name}.` : `${activePerson.name} has blocked this conversation.`} Messaging is unavailable.</div>}
      <MessageComposer
        activePerson={activePerson}
        activeBlocked={activeBlocked}
        uploading={uploading}
        draft={draft}
        fileInputRef={fileInputRef}
        emojiPickerRef={emojiPickerRef}
        showEmojiPicker={showEmojiPicker}
        onUploadAttachment={onUploadAttachment}
        onDraftChange={onDraftChange}
        onToggleEmojiPicker={onToggleEmojiPicker}
        onSendMessage={onSendMessage}
      />
    </>
  )
}
