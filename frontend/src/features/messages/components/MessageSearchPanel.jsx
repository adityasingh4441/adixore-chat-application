import { Search, X } from 'lucide-react'
import { timeLabel } from '../../../utils/formatDate.js'

export default function MessageSearchPanel({
  query,
  results,
  loading,
  onQueryChange,
  onClose,
  onSelectResult,
}) {
  return (
    <div className="message-search-panel">
      <div className="message-search-field"><Search size={15} /><input autoFocus value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search messages and files…" aria-label="Search messages and files" maxLength={120} /><button className="icon-button" aria-label="Close message search" onClick={onClose}><X size={15} /></button></div>
      {query.trim().length < 2 ? <p className="message-search-hint">Type at least 2 characters to search this conversation.</p>
        : loading ? <p className="message-search-hint">Searching messages…</p>
          : results.length ? <div className="message-search-results">{results.map((message) => <button className="message-search-result" key={message._id} onClick={() => onSelectResult(message)}><span className="search-result-heading"><strong>{message.sender?.name || 'Message'}</strong><time>{timeLabel(message.createdAt)}</time></span><span className="search-result-preview">{message.text || `📎 ${message.attachments?.[0]?.originalName || 'Attachment'}`}</span></button>)}</div>
            : <p className="message-search-hint">No matching messages or files found.</p>}
    </div>
  )
}
