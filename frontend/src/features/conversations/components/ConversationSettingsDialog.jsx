import { Eraser, MessageCircle, Shield, Trash2, X } from 'lucide-react'
import Avatar from '../../profile/components/Avatar.jsx'
import { timeLabel } from '../../../utils/formatDate.js'

export default function ConversationSettingsDialog({
  person,
  online,
  token,
  muted,
  blocked,
  blockedByMe,
  saving,
  onClose,
  onOpenProfileViewer,
  onToggleMuted,
  onToggleBlocked,
  onClearHistory,
  onDeleteConversation,
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="conversation-settings" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(event) => event.stopPropagation()}>
        <header className="settings-header"><div><p className="eyebrow">CONVERSATION</p><h2 id="settings-title">Details & settings</h2></div><button className="icon-button" aria-label="Close settings" onClick={onClose}><X size={18} /></button></header>
        <div className="settings-contact"><Avatar name={person.name} online={online} avatarUrl={person.avatarUrl} token={token} onClick={() => onOpenProfileViewer(person, online)} /><div><strong>{person.name}</strong><span>{online ? 'Online now' : `Last seen ${timeLabel(person.lastSeen) || 'a while ago'}`}</span></div></div>
        <div className="settings-details"><span>Email</span><strong>{person.email}</strong><span>About</span><strong>{person.bio || 'No bio yet.'}</strong></div>
        <div className="settings-actions">
          <button className="settings-action" disabled={saving} onClick={onToggleMuted}><span className="settings-action-icon"><MessageCircle size={17} /></span><span><strong>{muted ? 'Unmute conversation' : 'Mute conversation'}</strong><small>{muted ? 'Muted status is shown in your conversation list' : 'Mark this conversation as muted'}</small></span><span className={`settings-switch ${muted ? 'switch-on' : ''}`} /></button>
          <button className="settings-action" disabled={saving || (blocked && !blockedByMe)} onClick={onToggleBlocked}><span className="settings-action-icon danger-icon"><Shield size={17} /></span><span><strong>{blockedByMe ? 'Unblock contact' : 'Block contact'}</strong><small>{blocked && !blockedByMe ? 'This contact has blocked you' : 'Blocking prevents messages in either direction'}</small></span><span className={`settings-switch ${blockedByMe ? 'switch-on' : ''}`} /></button>
        </div>
        <div className="settings-destructive">
          <button onClick={onClearHistory}><Eraser size={16} /><span><strong>Clear history for me</strong><small>Remove messages from your view only</small></span></button>
          <button onClick={onDeleteConversation}><Trash2 size={16} /><span><strong>Delete conversation for me</strong><small>Remove it from your list; their copy stays</small></span></button>
        </div>
      </section>
    </div>
  )
}
