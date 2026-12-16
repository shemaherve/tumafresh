import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { faEnvelope, faUser, faClipboard } from '@fortawesome/free-regular-svg-icons'
import { faCamera, faGear, faLocationDot, faPhone } from '@fortawesome/free-solid-svg-icons'
import { Button, Icon, Modal } from '@/components/common/Shared'
import { useProfilePhoto } from '@/hooks/useProfilePhoto'
import { updateProfileApi } from '@/services/authService'
import { useShop } from '@/stores/shop'

const sections = [
  ['profile', 'Overview', faUser],
  ['addresses', 'Saved addresses', faLocationDot],
  ['orders', 'My orders', faClipboard],
  ['settings', 'Settings', faGear],
]

function Avatar({ name, photo }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
  return photo ? (
    <img src={photo} alt={name + ' profile photo'} />
  ) : (
    <span aria-label="Profile initials">{initials}</span>
  )
}

function PhotoEditor({ initial, close }) {
  const setAuth = useShop((s) => s.setAuth)
  const { photo, file, busy, error, upload, remove } = useProfilePhoto(initial)
  const [saving, setSaving] = useState(false)
  async function savePhoto() {
    setSaving(true)
    try {
      const formData = new FormData()
      if (file) formData.append('photo', file)
      else if (!photo) formData.append('removePhoto', 'true')
      const { user } = await updateProfileApi(formData)
      setAuth(user)
      close()
      toast.success('Profile photo updated')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update profile photo.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="stack">
      <div className="profile-picture mx-auto">
        <Avatar name={useShop.getState().authUser?.name || 'User'} photo={photo} />
      </div>
      <label className="grid min-w-0 gap-2 text-sm font-semibold">
        Choose a photo
        <input
          type="file"
          className="w-full text-sm font-normal file:mr-3 file:cursor-pointer file:bg-accent file:text-primary file:rounded-md file:px-3 file:py-2"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy || saving}
          onChange={upload}
        />
      </label>
      <p className="text-sm">JPG, PNG or WebP up to 8 MB.</p>
      {error && (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      )}
      <div className="between flex-wrap">
        {photo && (
          <Button variant="ghost" disabled={busy || saving} onClick={remove}>
            Remove photo
          </Button>
        )}
        <Button
          className="ml-auto"
          disabled={busy || saving || initial === photo}
          onClick={savePhoto}
        >
          {saving ? 'Uploading…' : 'Save photo'}
        </Button>
      </div>
    </div>
  )
}

export default function ProfileHeader({ customer, tab }) {
  const [editing, edit] = useState(false)
  const { name, email, phone, username, id, addresses, country } = customer
  const photo = customer.photo ?? (id === 'CU-1' ? '/images/alice.webp' : '')
  const address = addresses[0]
  const area = address
    ? [address.sector, address.district].filter(Boolean).join(', ')
    : country || 'Rwanda'
  const active = tab === 'transactions' ? 'orders' : tab === 'coupons' ? 'settings' : tab || 'profile'
  return (
    <>
      <section className="profile-summary" aria-label="Customer profile">
        <div className="profile-cover" />
        <div className="profile-identity">
          <button
            className="profile-picture"
            aria-label="Change profile photo"
            onClick={() => edit(true)}
          >
            <Avatar name={name} photo={photo} />
            <span className="profile-camera">
              <Icon icon={faCamera} />
            </span>
          </button>
          <div className="profile-name">
            <div className="flex items-center flex-wrap gap-2.5">
              <h1>{name}</h1>
              <div className="flex gap-2">
                <span className="profile-active">Active</span>
                <span className="profile-id">#{id}</span>
              </div>
            </div>
            <p>
              TumaFresh customer <span>·</span> @{username || email.split('@')[0]}
            </p>
          </div>
          <div className="profile-contact">
            <span>
              <Icon icon={faLocationDot} />
              {area}
            </span>
            {email && (
              <span>
                <Icon icon={faEnvelope} />
                {email}
              </span>
            )}
            <span>
              <Icon icon={faPhone} />
              {phone}
            </span>
          </div>
        </div>
      </section>
      <nav aria-label="Account navigation" className="profile-tabs">
        {sections.map(([path, label, icon]) => (
          <Link key={path} to={'/account/' + path} aria-current={active === path ? 'page' : undefined}>
            <Icon icon={icon} />
            {label}
          </Link>
        ))}
      </nav>
      <Modal open={editing} title="Profile photo" onClose={() => edit(false)}>
        {editing && <PhotoEditor initial={photo} close={() => edit(false)} />}
      </Modal>
    </>
  )
}
