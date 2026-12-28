import { useState } from 'react'
import { getErrorMessage } from '../../../utils/errorMessage.js'

export default function useConversationActions({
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
}) {
  const [settingsSaving, setSettingsSaving] = useState(false)

  async function startConversation(person) {
    try {
      const { data } = await request({ method: 'POST', url: '/conversations', data: { userId: person._id } })
      const hiddenForMe = data.conversation.hiddenBy?.some((id) => id.toString() === userId)
      setConversations((items) => hiddenForMe ? items : [data.conversation, ...items.filter((item) => item._id !== data.conversation._id)])
      setMessages([])
      setTypingIds(new Set())
      setActive(data.conversation)
      setMobileChat(true)
      setShowSearch(false)
      setSearch('')
      setMessageSearchOpen(false)
      setMessageQuery('')
      setSettingsOpen(false)
    } catch (error) {
      setToast(getErrorMessage(error, 'Could not start a conversation.'))
    }
  }

  function selectConversation(conversation) {
    setMessages([])
    setTypingIds(new Set())
    setMessageSearchOpen(false)
    setMessageQuery('')
    setSettingsOpen(false)
    setActive(conversation)
    setMobileChat(true)
  }

  function closeCurrentChat() {
    if (active) socketRef.current?.emit('typing:update', { conversationId: active._id, typing: false })
    clearTimeout(typingTimeout.current)
    setActive(null)
    setMessages([])
    setTypingIds(new Set())
    setDraft('')
    setMessageSearchOpen(false)
    setMessageQuery('')
    setSettingsOpen(false)
    setShowEmojiPicker(false)
    setMobileChat(false)
  }

  async function updateConversationSettings(changes) {
    if (!active) return
    setSettingsSaving(true)
    try {
      const { data } = await request({
        method: 'PATCH',
        url: `/conversations/${active._id}/settings`,
        data: changes,
      })
      const update = (conversation) => {
        if (!conversation || conversation._id !== active._id) return conversation
        const settings = data.settings
        return {
          ...conversation,
          mutedBy: settings.muted
            ? [...new Set([...(conversation.mutedBy || []).map(String), userId])]
            : (conversation.mutedBy || []).filter((id) => id.toString() !== userId),
          blockedBy: settings.blocked
            ? [...new Set([...(conversation.blockedBy || []).map(String), userId])]
            : (conversation.blockedBy || []).filter((id) => id.toString() !== userId),
        }
      }
      setActive(update)
      setConversations((items) => items.map(update))
      setToast('Conversation settings updated.')
    } catch (error) {
      setToast(getErrorMessage(error, 'Could not update conversation settings.'))
    } finally {
      setSettingsSaving(false)
    }
  }

  async function clearConversationHistory() {
    if (!active || !window.confirm(`Clear your message history with ${activePerson.name}? This only affects your account.`)) return
    try {
      await request({ method: 'DELETE', url: `/conversations/${active._id}/messages` })
      setMessages([])
      await loadConversations()
      setToast('Your conversation history was cleared.')
    } catch (error) {
      setToast(getErrorMessage(error, 'Could not clear conversation history.'))
    }
  }

  async function deleteConversationForMe() {
    if (!active || !window.confirm(`Delete this conversation from your list? ${activePerson.name} will keep their copy.`)) return
    try {
      await request({ method: 'DELETE', url: `/conversations/${active._id}` })
      setConversations((items) => items.filter((item) => item._id !== active._id))
      setMessages([])
      setActive(null)
      setSettingsOpen(false)
      setMessageSearchOpen(false)
      setMessageQuery('')
      setMobileChat(false)
      setToast('Conversation deleted from your list.')
    } catch (error) {
      setToast(getErrorMessage(error, 'Could not delete conversation.'))
    }
  }

  return {
    settingsSaving,
    startConversation,
    selectConversation,
    closeCurrentChat,
    updateConversationSettings,
    clearConversationHistory,
    deleteConversationForMe,
  }
}
