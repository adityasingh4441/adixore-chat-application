import { useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { api } from '../../../services/api.js'

export default function ChatAttachment({ attachment, messageId, token }) {
  const [blobUrl, setBlobUrl] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const image = attachment.mimeType.startsWith('image/')

  useEffect(() => {
    let objectUrl
    let cancelled = false
    api.get(`/messages/${messageId}/attachments/${attachment._id}`, {
      headers: { Authorization: `Bearer ${token}` },
      responseType: 'blob',
    }).then(({ data }) => {
      objectUrl = URL.createObjectURL(new Blob([data], { type: attachment.mimeType }))
      if (!cancelled) setBlobUrl(objectUrl)
      else URL.revokeObjectURL(objectUrl)
    }).catch(() => {
      if (!cancelled) setUnavailable(true)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment._id, attachment.mimeType, messageId, token])

  const size = attachment.size < 1024 * 1024
    ? `${Math.max(1, Math.round(attachment.size / 1024))} KB`
    : `${(attachment.size / (1024 * 1024)).toFixed(1)} MB`

  return (
    <div className="chat-attachment">
      {image && blobUrl && <img className="attachment-image" src={blobUrl} alt={attachment.originalName} />}
      <div className="attachment-file-row">
        <FileText size={18} />
        <span className="attachment-description"><strong title={attachment.originalName}>{attachment.originalName}</strong><small>{unavailable ? 'File unavailable' : size}</small></span>
        {blobUrl && <a className="attachment-download" href={blobUrl} download={attachment.originalName} aria-label={`Download ${attachment.originalName}`}><Download size={16} /></a>}
        {!blobUrl && !unavailable && <span className="attachment-loading">Loading…</span>}
      </div>
    </div>
  )
}
