import { Camera, Trash2, X } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { timeLabel } from '../../../utils/formatDate.js'

export default function ProfilePhotoDialog({ profile, token, onClose, onChangePhoto, onRemovePhoto }) {
  const { person, online, mine, src } = profile
  return (
    <div className="modal-backdrop profile-photo-backdrop" onClick={onClose}>
      <section className="profile-photo-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-photo-title" onClick={(event) => event.stopPropagation()}>
        <header className="profile-photo-toolbar">
          <div>
            <strong id="profile-photo-title">{person?.name || 'Profile'}</strong>
            <small>{mine ? 'Your profile picture' : online ? 'Online now' : `Last seen ${timeLabel(person?.lastSeen) || 'a while ago'}`}</small>
          </div>
          <button className="icon-button" aria-label="Close profile photo" onClick={onClose}><X size={18} /></button>
        </header>
        <Avatar name={person?.name} online={online} avatarUrl={person?.avatarUrl} token={token} src={src} large round color="tone-1" />
        <div className="profile-photo-info">
          {person?.email && <p>{person.email}</p>}
          {!mine && person?.bio && <p className="profile-photo-bio">{person.bio}</p>}
        </div>
        {mine && <div className="profile-photo-actions">
          <button type="button" onClick={onChangePhoto}><Camera size={15} />{person?.avatarUrl || src ? 'Change photo' : 'Add photo'}</button>
          {(person?.avatarUrl || src) && <button type="button" className="remove-photo-action" onClick={onRemovePhoto}><Trash2 size={15} />Remove photo</button>}
        </div>}
      </section>
    </div>
  )
}

