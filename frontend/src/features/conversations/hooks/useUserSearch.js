import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../utils/errorMessage.js'

export default function useUserSearch({ request, search, showSearch, token, setToast }) {
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!showSearch || search.trim().length < 2 || !token) return undefined
    let cancelled = false
    const timeout = setTimeout(() => {
      setSearching(true)
      request({ url: '/users', params: { search: search.trim() } })
        .then(({ data }) => { if (!cancelled) setResults(data.users) })
        .catch((error) => { if (!cancelled) setToast(getErrorMessage(error, 'Search is unavailable.')) })
        .finally(() => { if (!cancelled) setSearching(false) })
    }, 250)
    return () => { cancelled = true; clearTimeout(timeout) }
  }, [request, search, setToast, showSearch, token])

  return { results, searching, setSearching }
}
