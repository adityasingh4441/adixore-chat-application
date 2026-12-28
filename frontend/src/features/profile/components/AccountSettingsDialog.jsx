import { Camera, KeyRound, X } from 'lucide-react'
import Avatar from './Avatar.jsx'

export default function AccountSettingsDialog({
  user,
  online,
  token,
  accountForm,
  accountError,
  avatarPreview,
  avatarFile,
  removeAvatar,
  profileFileInputRef,
  accountSaving,
  onFormChange,
  onChoosePhoto,
  onCancelPhoto,
  onToggleRemovePhoto,
  onOpenProfileViewer,
  onClose,
  onSubmit,
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="account-settings" role="dialog" aria-modal="true" aria-labelledby="account-settings-title" onClick={(event) => event.stopPropagation()} onSubmit={onSubmit}>
        <header className="settings-header"><div><p className="eyebrow">YOUR ACCOUNT</p><h2 id="account-settings-title">Account settings</h2></div><button className="icon-button" type="button" aria-label="Close account settings" onClick={onClose}><X size={18} /></button></header>
        <div className="account-picture-row">
          <Avatar name={accountForm.name || user?.name} online={online} avatarUrl={user?.avatarUrl} token={token} src={avatarPreview} color="tone-self" onClick={() => onOpenProfileViewer(user, online, true, avatarPreview)} />
          <div className="account-picture-actions">
            <strong>Profile picture</strong><small>JPEG, PNG, GIF, WebP, or AVIF · no size limit</small>
            <div>
              <input ref={profileFileInputRef} className="hidden-file-input" type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/avif" onChange={onChoosePhoto} />
              <button type="button" className="secondary-button" disabled={accountSaving} onClick={() => profileFileInputRef.current?.click()}><Camera size={14} />Choose image</button>
              {avatarFile ? <button type="button" className="text-button" onClick={onCancelPhoto}>Cancel selection</button>
                : user?.avatarUrl && <button type="button" className="text-button" onClick={onToggleRemovePhoto}>{removeAvatar ? 'Keep current picture' : 'Remove picture'}</button>}
            </div>
            {removeAvatar && <small className="remove-photo-note">Your picture will be removed when you save.</small>}
          </div>
        </div>
        <div className="account-fields">
          <label>Display name<input value={accountForm.name} onChange={(event) => onFormChange('name', event.target.value)} minLength={2} maxLength={60} required autoComplete="name" /></label>
          <label>Email address<input value={user?.email || ''} readOnly disabled /><small>Email is read-only until email verification is available.</small></label>
          <label>Bio<textarea value={accountForm.bio} onChange={(event) => onFormChange('bio', event.target.value)} maxLength={160} rows={3} placeholder="A little about you…" /><small>{accountForm.bio.length}/160</small></label>
        </div>
        <div className="password-settings">
          <h3><KeyRound size={15} />Change password</h3>
          <label>Current password<input type="password" autoComplete="current-password" value={accountForm.currentPassword} onChange={(event) => onFormChange('currentPassword', event.target.value)} /></label>
          <div className="password-fields">
            <label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={accountForm.newPassword} onChange={(event) => onFormChange('newPassword', event.target.value)} placeholder="At least 8 characters" /></label>
            <label>Confirm new password<input type="password" autoComplete="new-password" value={accountForm.confirmPassword} onChange={(event) => onFormChange('confirmPassword', event.target.value)} /></label>
          </div>
        </div>
        {accountError && <div className="form-error" role="alert">{accountError}</div>}
        <footer className="account-settings-footer"><button type="button" className="secondary-button" disabled={accountSaving} onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={accountSaving}>{accountSaving ? 'Saving…' : 'Save changes'}</button></footer>
      </form>
    </div>
  )
}
