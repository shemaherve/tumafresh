import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { faCamera, faFloppyDisk, faLock } from '@fortawesome/free-solid-svg-icons'
import { Button, Field, Icon, Input } from '@/components/common/Shared'
import { useProfilePhoto } from '@/hooks/useProfilePhoto'
import { changePasswordApi, updateProfileApi } from '@/services/authService'
import { useAdminUser, useShop } from '@/stores/shop'

export default function AdminProfile() {
  const user = useAdminUser()
  const setAuth = useShop((s) => s.setAuth)
  const picture = useProfilePhoto(user?.photo || '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileErrors, setProfileErrors] = useState({})
  const [passwordErrors, setPasswordErrors] = useState({})

  if (!user) return null

  async function saveProfile(e) {
    e.preventDefault()
    setProfileErrors({})
    const raw = new FormData(e.target)
    const body = new FormData()
    body.append('name', String(raw.get('name') || '').trim())
    body.append('username', String(raw.get('username') || '').trim())
    body.append('email', String(raw.get('email') || '').trim())
    body.append('phone', String(raw.get('phone') || '').trim())
    body.append('country', String(raw.get('country') || 'Rwanda').trim())
    if (picture.file) body.append('photo', picture.file)
    else if (user.photo && !picture.photo) body.append('removePhoto', 'true')

    setSavingProfile(true)
    try {
      const { user: updated } = await updateProfileApi(body)
      setAuth(updated)
      toast.success('Admin profile updated')
    } catch (error) {
      const data = error.response?.data
      if (data?.field) setProfileErrors({ [data.field]: data.message })
      else toast.error(data?.message || 'Unable to update profile.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function savePassword(e) {
    e.preventDefault()
    setPasswordErrors({})
    const formEl = e.target
    const raw = new FormData(formEl)
    const currentPassword = String(raw.get('currentPassword') || '')
    const newPassword = String(raw.get('newPassword') || '')
    const confirmPassword = String(raw.get('confirmPassword') || '')

    if (newPassword.length < 8) {
      setPasswordErrors({ newPassword: 'Use at least 8 characters.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordErrors({ confirmPassword: 'Passwords do not match.' })
      return
    }

    setSavingPassword(true)
    try {
      await changePasswordApi({ currentPassword, newPassword })
      formEl.reset()
      toast.success('Password updated successfully')
    } catch (error) {
      const data = error.response?.data
      if (data?.field) setPasswordErrors({ [data.field]: data.message })
      else toast.error(data?.message || 'Unable to update password.')
    } finally {
      setSavingPassword(false)
    }
  }

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="dashboard-grid items-start">
      <form onSubmit={saveProfile} className="panel stack">
        <div className="between flex-wrap">
          <h3>Personal & account details</h3>
          <Link className="more text-xs" to="/admin/settings">
            Store settings
          </Link>
        </div>

        <div className="flex items-center gap-4">
          {picture.photo ? (
            <img
              src={picture.photo}
              alt={user.name}
              className="size-16 rounded-full object-cover border"
            />
          ) : (
            <span className="size-16 rounded-full bg-primary text-white grid place-items-center text-lg font-bold">
              {initials}
            </span>
          )}
          <div className="grid gap-1 text-sm">
            <label className="more cursor-pointer">
              <Icon icon={faCamera} /> {picture.photo ? 'Change photo' : 'Upload photo'}
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                disabled={picture.busy || savingProfile}
                onChange={picture.upload}
              />
            </label>
            {picture.photo && (
              <button
                type="button"
                className="text-left text-xs text-red-700 hover:underline"
                disabled={picture.busy || savingProfile}
                onClick={picture.remove}
              >
                Remove photo
              </button>
            )}
            <span className="text-xs text-dim">JPG, PNG or WebP up to 8 MB</span>
          </div>
        </div>

        <div className="form-grid">
          <Field label="Full name" error={profileErrors.name}>
            <Input name="name" required defaultValue={user.name} />
          </Field>
          <Field label="Username" error={profileErrors.username}>
            <Input name="username" required defaultValue={user.username} />
          </Field>
          <Field label="Email" error={profileErrors.email}>
            <Input name="email" type="email" defaultValue={user.email} />
          </Field>
          <Field label="Phone number" error={profileErrors.phone}>
            <Input name="phone" type="tel" required defaultValue={user.phone} />
          </Field>
          <Field label="Country" error={profileErrors.country}>
            <Input name="country" required defaultValue={user.country || 'Rwanda'} />
          </Field>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={savingProfile || picture.busy}>
            <Icon icon={faFloppyDisk} />
            {savingProfile ? 'Saving…' : 'Save profile'}
          </Button>
        </div>
      </form>

      <form onSubmit={savePassword} className="panel stack">
        <div className="flex items-center gap-2">
          <Icon icon={faLock} className="text-primary" />
          <h3>Security & password</h3>
        </div>
        <p className="text-sm">Update your administrator login password.</p>
        <Field label="Current password" error={passwordErrors.currentPassword}>
          <Input
            name="currentPassword"
            type="password"
            required
            autoComplete="current-password"
            placeholder="Enter current password"
          />
        </Field>
        <Field label="New password" error={passwordErrors.newPassword}>
          <Input
            name="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </Field>
        <Field label="Confirm new password" error={passwordErrors.confirmPassword}>
          <Input
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Repeat new password"
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" disabled={savingPassword}>
            {savingPassword ? 'Updating…' : 'Update password'}
          </Button>
        </div>
      </form>
    </div>
  )
}
