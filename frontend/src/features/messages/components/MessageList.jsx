import { Check, CheckCheck, Sparkles } from 'lucide-react'
import Avatar from '../../profile/components/Avatar.jsx'
import ChatAttachment from './ChatAttachment.jsx'
import { timeLabel } from '../../../utils/formatDate.js'

export default function MessageList({
  messages,
  userId,
  activePerson,
  activeOnline,
  token,
  typingIds,
  endRef,
  onOpenProfileViewer,
}) {
  return (
    <div className="message-area">
      <div className="day-divider"><span>THIS IS THE BEGINNING</span></div>
      {messages.map((message, index) => {
        const mine = message.sender?._id === userId
        const prior = messages[index - 1]
        const grouped = prior?.sender?._id === message.sender?._id && new Date(message.createdAt) - new Date(prior.createdAt) < 3 * 60 * 1000
        const read = message.readBy?.length > 1
        return <div id={`message-${message._id}`} key={message._id} className={`message-row ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''}`}>
          {!mine && !grouped && <Avatar name={message.sender?.name} small avatarUrl={message.sender?.avatarUrl} token={token} color="tone-2" onClick={() => onOpenProfileViewer(activePerson, activeOnline)} />}
          {!mine && grouped && <span className="avatar-spacer" />}
          <div className="message-content">{!mine && !grouped && <span className="message-author">{message.sender?.name}</span>}
            <div className={`message-bubble ${mine ? 'mine-bubble' : ''}`}>
              {message.text && <div>{message.text}</div>}
              {message.attachments?.map((attachment) => <ChatAttachment key={attachment._id} attachment={attachment} messageId={message._id} token={token} />)}
            </div>
            <div className="message-meta"><time>{timeLabel(message.createdAt)}</time>{mine && (read ? <CheckCheck className="read-check" size={14} /> : <Check size={13} />)}</div>
          </div>
        </div>
      })}
      {typingIds.size > 0 && <div className="typing-row"><Avatar name={activePerson.name} small avatarUrl={activePerson.avatarUrl} token={token} color="tone-2" /><span className="typing-bubble"><i /><i /><i /></span><span className="typing-label">typing</span></div>}
      {messages.length === 0 && <div className="first-message"><Sparkles size={15} /><span>It’s a fresh start. Say something nice.</span></div>}
      <div ref={endRef} />
    </div>
  )
}
