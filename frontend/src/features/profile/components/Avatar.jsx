import { useEffect, useState } from 'react'
import { api } from '../../../services/api.js'

function initials(name = '?') {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

export default function Avatar({ name, online, small = false, large = false, round = false, color = '', avatarUrl, token, src, onClick }) {
  const [image, setImage] = useState(null)

  useEffect(() => {
    if (src || !avatarUrl || !token) return undefined
    let objectUrl
    let cancelled = false
    api.get(avatarUrl, { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data)
        if (!cancelled) setImage({ avatarUrl, src: objectUrl })
        else URL.revokeObjectURL(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setImage({ avatarUrl, src: '' })
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [avatarUrl, token, src])

  const picture = src || (image && image.avatarUrl === avatarUrl ? image.src : '')
  return (
    <div
      className={`avatar ${picture ? 'avatar-with-image' : ''} ${small ? 'avatar-small' : ''} ${large ? 'avatar-large' : ''} ${round ? 'avatar-round' : ''} ${onClick ? 'avatar-clickable' : ''} ${color}`}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `${name}'s profile picture` : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      } : undefined}
    >
      {picture ? <img src={picture} alt="" /> : <span>{initials(name)}</span>}
      {online && <i className="online-dot" />}
    </div>
  )
}
