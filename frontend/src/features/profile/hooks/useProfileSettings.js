import { useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../utils/errorMessage.js'

export default function useProfileSettings({
  user,
  userId,
  request,
  setSession,
  setActive,
  setConversations,
  setMessages,
  setToast,
  setProfileMenu,
}) {
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false)
  const [profileViewer, setProfileViewer] = useState(null)
  const [accountSaving, setAccountSaving] = useState(false)
  const [accountError, setAccountError] = useState('')
  const [accountForm, setAccountForm] = useState({ name: '', bio: '', currentPassword: '', newPassword: '', confirmPassword: '' })
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState('')
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const profileFileInputRef = useRef(null)
  const avatarPreviewRef = useRef('')

  useEffect(() => {
    if (!profileViewer) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setProfileViewer(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [profileViewer])

  function openAccountSettings() {
    setAccountForm({
      name: user?.name || '',
      bio: user?.bio || '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    })
    setAccountError('')
    setProfileMenu(false)
    setAccountSettingsOpen(true)
  }

  function openProfileViewer(person, online, mine = false, src = '') {
    setProfileMenu(false)
    setProfileViewer({ person, online, mine, src })
  }

  function changePhotoFromViewer() {
    setProfileViewer(null)
    if (!accountSettingsOpen) openAccountSettings()
    setTimeout(() => profileFileInputRef.current?.click(), 0)
  }

  function removePhotoFromViewer() {
    setProfileViewer(null)
    if (!accountSettingsOpen) openAccountSettings()
    if (avatarPreviewRef.current) URL.revokeObjectURL(avatarPreviewRef.current)
    avatarPreviewRef.current = ''
    setAvatarPreview('')
    setAvatarFile(null)
    setRemoveAvatar(true)
  }

  function closeAccountSettings() {
    if (avatarPreviewRef.current) URL.revokeObjectURL(avatarPreviewRef.current)
    avatarPreviewRef.current = ''
    setAvatarPreview('')
    setAvatarFile(null)
    setRemoveAvatar(false)
    setAccountForm((current) => ({ ...current, currentPassword: '', newPassword: '', confirmPassword: '' }))
    setAccountError('')
    setAccountSettingsOpen(false)
  }

  function selectProfilePicture(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setAccountError('Choose a JPEG, PNG, GIF, WebP, or AVIF image.')
      return
    }
    if (avatarPreviewRef.current) URL.revokeObjectURL(avatarPreviewRef.current)
    avatarPreviewRef.current = URL.createObjectURL(file)
    setAvatarPreview(avatarPreviewRef.current)
    setAvatarFile(file)
    setRemoveAvatar(false)
    setAccountError('')
  }

  async function saveAccountSettings(event) {
    event.preventDefault()
    setAccountError('')
    if (accountForm.newPassword !== accountForm.confirmPassword) {
      setAccountError('New password and confirmation do not match.')
      return
    }
    if (Boolean(accountForm.currentPassword) !== Boolean(accountForm.newPassword)) {
      setAccountError('Enter both your current and new password to change it.')
      return
    }
    const formData = new FormData()
    formData.append('name', accountForm.name)
    formData.append('bio', accountForm.bio)
    if (accountForm.currentPassword) formData.append('currentPassword', accountForm.currentPassword)
    if (accountForm.newPassword) formData.append('newPassword', accountForm.newPassword)
    if (avatarFile) formData.append('avatar', avatarFile)
    if (removeAvatar) formData.append('removeAvatar', 'true')
    setAccountSaving(true)
    try {
      const { data } = await request({ method: 'PATCH', url: '/auth/profile', data: formData })
      setSession((current) => current ? { ...current, user: data.user } : current)
      const updatePerson = (person) => person._id === userId ? { ...person, ...data.user } : person
      setActive((current) => current ? { ...current, participants: current.participants.map(updatePerson) } : current)
      setConversations((items) => items.map((conversation) => ({
        ...conversation,
        participants: conversation.participants.map(updatePerson),
        lastMessage: conversation.lastMessage?.sender?._id === userId
          ? { ...conversation.lastMessage, sender: { ...conversation.lastMessage.sender, name: data.user.name, avatarUrl: data.user.avatarUrl } }
          : conversation.lastMessage,
      })))
      setMessages((items) => items.map((message) => message.sender?._id === userId
        ? { ...message, sender: { ...message.sender, name: data.user.name, avatarUrl: data.user.avatarUrl } }
        : message))
      closeAccountSettings()
      setToast('Account settings saved.')
    } catch (error) {
      setAccountError(getErrorMessage(error, 'Could not save account settings.'))
    } finally {
      setAccountSaving(false)
    }
  }

  return {
    accountSettingsOpen,
    accountSaving,
    accountError,
    accountForm,
    setAccountForm,
    avatarFile,
    avatarPreview,
    removeAvatar,
    profileFileInputRef,
    profileViewer,
    setProfileViewer,
    openAccountSettings,
    openProfileViewer,
    changePhotoFromViewer,
    removePhotoFromViewer,
    closeAccountSettings,
    selectProfilePicture,
    saveAccountSettings,
  }
}
