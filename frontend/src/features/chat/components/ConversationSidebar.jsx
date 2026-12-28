import { useMemo } from 'react'
import {
  ArrowUpRight, Check, ChevronDown, CircleHelp, LockKeyhole, LogOut, MessageCircle, Search, UserRound,
} from 'lucide-react'
import Avatar from '../../profile/components/Avatar.jsx'
import { timeLabel } from '../../../utils/formatDate.js'
import BrandLogo from '../../../components/BrandLogo.jsx'

export default function ConversationSidebar({
  user,
  token,
  conversations,
  active,
  onlineIds,
  search,
  onSearchChange,
  showSearch,
  onToggleSearch,
  searchResults,
  searching,
  onStartConversation,
  onSelectConversation,
  onOpenProfileViewer,
  profileMenu,
  onToggleProfileMenu,
  onOpenAccountSettings,
  onLogout,
  connection,
  mobileChat,
  onShowHelp,
}) {
  const visibleConversations = useMemo(() => conversations.filter((conversation) => {
    const person = conversation.participants?.find((item) => item._id !== user?._id)
    return `${person?.name || ''} ${person?.email || ''}`.toLowerCase().includes(search.toLowerCase())
  }), [conversations, search, user?._id])

  return (
    <aside className={`sidebar ${mobileChat ? 'sidebar-hidden' : ''}`}>
      <div className="sidebar-top">
        <div className="brand-lockup"><BrandLogo className="sidebar-brand-logo" /><span>mellow<span className="brand-period">.</span></span></div>
        <button className="icon-button" aria-label="Help" onClick={onShowHelp}><CircleHelp size={18} /></button>
      </div>
      <div className="sidebar-heading"><h2>Messages <span>{conversations.length || ''}</span></h2></div>
      <div className="search-box"><Search size={16} /><input aria-label="Filter conversations" placeholder="Find a conversation" value={search} onChange={onSearchChange} /><kbd>⌘ K</kbd></div>
      <div className="list-label"><span>RECENT</span></div>
      {showSearch && (
        <div className="search-results">
          <p className="search-hint">Search by name or email</p>
          {search.length < 2 && <p className="subtle-result">Type at least 2 characters</p>}
          {searching && search.length >= 2 && <p className="subtle-result">Searching…</p>}
          {!searching && search.length >= 2 && !searchResults.length && <p className="subtle-result">No people found. Try another name.</p>}
          {search.length >= 2 && !searching && searchResults.map((person, index) => <button className="person-result" key={person._id} onClick={() => onStartConversation(person)}><Avatar name={person.name} avatarUrl={person.avatarUrl} token={token} color={`tone-${index % 5}`} /><span><strong>{person.name}</strong><small>{person.email}</small></span><ArrowUpRight size={16} /></button>)}
        </div>
      )}
      <div className="conversation-list">
        {!visibleConversations.length && !showSearch && <div className="empty-list"><div className="empty-illustration"><MessageCircle size={22} /></div><strong>Your space is quiet</strong><p>Find someone and start a conversation.</p><button onClick={() => onToggleSearch(true)}>Find people <ArrowUpRight size={14} /></button></div>}
        {visibleConversations.map((conversation, index) => {
          const person = conversation.participants?.find((item) => item._id !== user?._id)
          const selected = active?._id === conversation._id
          const online = onlineIds.has(person?._id)
          return <button className={`conversation-row ${selected ? 'selected' : ''}`} key={conversation._id} onClick={() => onSelectConversation(conversation)}>
            <Avatar name={person?.name} online={online} avatarUrl={person?.avatarUrl} token={token} color={`tone-${index % 5}`} />
            <span className="conversation-copy"><span className="conversation-name">{person?.name || 'New conversation'}{online && <i className="list-online" />}</span><span className="conversation-preview">{conversation.lastMessage?.text || (conversation.lastMessage?.attachments?.[0]?.originalName ? `📎 ${conversation.lastMessage.attachments[0].originalName}` : person?.email || 'Say hello 👋')}</span></span>
            <span className="conversation-meta"><time>{timeLabel(conversation.lastMessage?.createdAt || conversation.updatedAt)}</time>{conversation.mutedBy?.some((id) => id.toString() === user?._id) && <span className="muted-indicator">MUTED</span>}{conversation.lastMessage?.sender?._id === user?._id && <span className="sent-indicator"><Check size={12} /></span>}</span>
          </button>
        })}
      </div>
      <div className="sidebar-footer">
        <div className="profile-control">
          <Avatar name={user?.name} small avatarUrl={user?.avatarUrl} token={token} color="tone-self" onClick={() => onOpenProfileViewer(user, onlineIds.has(user?._id), true)} />
          <button className="profile-info-button" onClick={onToggleProfileMenu}><span className="profile-copy"><strong>{user?.name || 'Your profile'}</strong><small>Personal space</small></span><ChevronDown size={15} /></button>
        </div>
        {profileMenu && <div className="profile-popover"><div className="popover-person"><strong>{user?.name}</strong><small>{user?.email}</small></div><button onClick={onOpenAccountSettings}><UserRound size={15} />Account settings</button><button onClick={onLogout}><LogOut size={15} />Sign out</button></div>}
        <div className="sidebar-footnote"><span className={`connection-dot ${connection}`} />{connection === 'connected' ? 'All caught up' : 'Reconnecting…'}<span className="footnote-lock"><LockKeyhole size={12} />Private</span></div>
      </div>
    </aside>
  )
}
