import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../utils/errorMessage.js'

export default function useMessageSearch({
  request,
  conversationId,
  query,
  open,
  token,
  messages,
  setMessages,
  setOpen,
  setQuery,
  pendingMessageRef,
  setToast,
}) {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !conversationId || query.trim().length < 2 || !token) return undefined
    let cancelled = false
    const timeout = setTimeout(() => {
      setLoading(true)
      request({ url: `/conversations/${conversationId}/search`, params: { q: query.trim() } })
        .then(({ data }) => { if (!cancelled) setResults(data.messages) })
        .catch((error) => { if (!cancelled) setToast(getErrorMessage(error, 'Message search is unavailable.')) })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 250)
    return () => { cancelled = true; clearTimeout(timeout) }
  }, [conversationId, open, query, request, setToast, token])

  function clearResults() {
    setResults([])
    setLoading(false)
  }

  async function openSearchResult(message) {
    setOpen(false)
    setQuery('')
    if (!messages.some((item) => item._id === message._id)) {
      try {
        const before = new Date(new Date(message.createdAt).getTime() + 1).toISOString()
        const { data } = await request({ url: `/conversations/${conversationId}/messages`, params: { before } })
        setMessages(data.messages)
      } catch (error) {
        setToast(getErrorMessage(error, 'Could not open that message.'))
        return
      }
    }
    pendingMessageRef.current = message._id
    requestAnimationFrame(() => {
      document.getElementById(`message-${message._id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  return { results, loading, clearResults, openSearchResult }
}
