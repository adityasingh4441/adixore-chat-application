import { lazy, Suspense } from 'react'
import { Paperclip, Send, Smile } from 'lucide-react'

const EmojiPicker = lazy(() => import('emoji-picker-react'))

export default function MessageComposer({
  activePerson,
  activeBlocked,
  uploading,
  draft,
  fileInputRef,
  emojiPickerRef,
  showEmojiPicker,
  onUploadAttachment,
  onDraftChange,
  onToggleEmojiPicker,
  onSendMessage,
}) {
  return (
    <form className="composer" onSubmit={onSendMessage}>
      <input ref={fileInputRef} className="hidden-file-input" type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/avif,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip" onChange={onUploadAttachment} />
      <button type="button" className="composer-tool" aria-label="Attach a file" title="Attach image or file (max 10 MB)" disabled={uploading || activeBlocked} onClick={() => fileInputRef.current?.click()}><Paperclip size={19} /></button>
      <div className="composer-field">
        <input value={draft} onChange={(event) => onDraftChange(event.target.value)} placeholder={activeBlocked ? 'Messaging is blocked in this conversation' : `Message ${activePerson.name.split(' ')[0]}…`} aria-label="Write a message" maxLength={4000} disabled={activeBlocked} />
        <span className="emoji-picker-anchor" ref={emojiPickerRef}>
          <button type="button" className="emoji-button" aria-label="Emoji" aria-haspopup="dialog" aria-expanded={showEmojiPicker} onClick={onToggleEmojiPicker}><Smile size={19} /></button>
          {showEmojiPicker && <div className="emoji-picker-popover"><Suspense fallback={<div className="emoji-picker-loading">Loading emojis…</div>}><EmojiPicker width={320} height={360} autoFocusSearch={false} lazyLoadEmojis onEmojiClick={({ emoji }) => { onDraftChange(`${draft}${emoji}`); onToggleEmojiPicker(false) }} /></Suspense></div>}
        </span>
      </div>
      <button className={`send-button ${draft.trim() && !activeBlocked ? 'send-ready' : ''}`} type="submit" aria-label="Send message" disabled={!draft.trim() || uploading || activeBlocked}><Send size={17} /></button>
      <p className="composer-hint">{activeBlocked ? 'This conversation is blocked' : uploading ? 'Uploading your file…' : <>Press <kbd>Enter</kbd> to send <span>·</span> Be kind, always</>}</p>
    </form>
  )
}
