import { useState } from 'react'
import { getErrorMessage } from '../../../utils/errorMessage.js'

export default function useMessageActions({
  active,
  activeBlocked,
  draft,
  request,
  socketRef,
  typingTimeoutRef,
  setDraft,
  setToast,
  setMessages,
  setConversations,
}) {
  const [uploading, setUploading] = useState(false)

  async function sendMessage(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !active || activeBlocked || !socketRef.current) return
    setDraft('')
    socketRef.current.emit('typing:update', { conversationId: active._id, typing: false })
    socketRef.current.timeout(8000).emit('message:send', { conversationId: active._id, text }, (error, result) => {
      if (error || result?.error) {
        setDraft(text)
        setToast(result?.error || 'Message could not be sent. Check your connection.')
      }
    })
  }

  function handleDraft(value) {
    setDraft(value)
    if (!active) return
    socketRef.current?.emit('typing:update', { conversationId: active._id, typing: Boolean(value.trim()) })
    clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => socketRef.current?.emit('typing:update', { conversationId: active._id, typing: false }), 1300)
  }

  async function uploadAttachment(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !active || activeBlocked) return
    const formData = new FormData()
    formData.append('file', file)
    const text = draft.trim()
    if (text) formData.append('text', text)
    setUploading(true)
    try {
      const { data } = await request({
        method: 'POST',
        url: `/conversations/${active._id}/attachments`,
        data: formData,
      })
      setDraft('')
      socketRef.current?.emit('typing:update', { conversationId: active._id, typing: false })
      setMessages((items) => items.some((item) => item._id === data.message._id) ? items : [...items, data.message])
      setConversations((items) => {
        const conversation = items.find((item) => item._id === data.message.conversation)
        if (!conversation) return items
        return [{ ...conversation, lastMessage: data.message, updatedAt: data.message.createdAt }, ...items.filter((item) => item._id !== conversation._id)]
      })
    } catch (error) {
      setToast(getErrorMessage(error, `Could not upload ${file.name}.`))
    } finally {
      setUploading(false)
    }
  }

  return { uploading, sendMessage, handleDraft, uploadAttachment }
}
