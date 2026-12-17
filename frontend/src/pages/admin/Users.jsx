import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { faPlus, faTrash } from '@fortawesome/free-solid-svg-icons'
import { Button, Confirm, Field, Icon, Input, Modal, Select, Skeleton } from '@/components/common/Shared'
import { FilterTable, Stat, Tool } from '@/components/admin/Shared'
import { useProfilePhoto } from '@/hooks/useProfilePhoto'
import { createUserApi, deleteUserApi, listUsersApi, updateUserApi } from '@/services/authService'
import { useShop } from '@/stores/shop'
import { dateText } from '@/utils/format'

const roleOptions = [
  { id: 'CUSTOMER', name: 'Customer' },
  { id: 'ADMIN', name: 'Administrator' },
  { id: 'CLERK', name: 'Store clerk' },
]

const roleBadgeStyles = {
  ADMIN: 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-semibold',
  CLERK: 'bg-amber-50 text-amber-900 border border-amber-200',
  CUSTOMER: 'bg-accent text-primary',
}

function RoleBadge({ role }) {
  const label = roleOptions.find((r) => r.id === role)?.name || role
  return (
    <span
      className={
        'rounded px-2 py-1 text-xs font-medium whitespace-nowrap ' +
        (roleBadgeStyles[role] || 'bg-muted')
      }
    >
      {label}
    </span>
  )
}

function UserFormModal({ item, open, onClose, onSaved }) {
  const authUser = useShop((s) => s.authUser)
  const setAuth = useShop((s) => s.setAuth)
  const picture = useProfilePhoto(item?.photo || '')
  const [busy, setBusy] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const editing = !!item

  async function handleSubmit(e) {
    e.preventDefault()
    setFieldErrors({})
    const raw = new FormData(e.target)
    const password = String(raw.get('password') || '')

    if (!editing && password.length < 8) {
      setFieldErrors({ password: 'Use at least 8 characters.' })
      return
    }
    if (editing && password && password.length < 8) {
      setFieldErrors({ password: 'Use at least 8 characters.' })
      return
    }

    const body = new FormData()
    body.append('name', String(raw.get('name') || '').trim())
    body.append('username', String(raw.get('username') || '').trim())
    body.append('email', String(raw.get('email') || '').trim())
    body.append('phone', String(raw.get('phone') || '').trim())
    body.append('country', String(raw.get('country') || 'Rwanda').trim())
    body.append('role', String(raw.get('role') || 'CUSTOMER'))
    if (password) body.append('password', password)
    if (picture.file) body.append('photo', picture.file)
    else if (editing && item.photo && !picture.photo) body.append('removePhoto', 'true')

    setBusy(true)
    try {
      const { user } = editing ? await updateUserApi(item.id, body) : await createUserApi(body)
      if (authUser?.id === user.id) setAuth(user)
      onSaved(user, editing)
      toast.success(editing ? 'User updated' : 'User added')
      onClose()
    } catch (error) {
      const data = error.response?.data
      if (data?.field) setFieldErrors({ [data.field]: data.message })
      else toast.error(data?.message || 'Unable to save user.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit user' : 'Add user'} open={open} onClose={onClose}>
      <form onSubmit={handleSubmit} className="stack">
        <div className="flex items-center gap-4">
          {picture.photo ? (
            <img
              src={picture.photo}
              alt="Preview"
              className="size-14 rounded-full object-cover border"
            />
          ) : (
            <span className="size-14 rounded-full bg-muted border grid place-items-center text-sm font-bold text-dim">
              {(item?.name || 'U')
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
          )}
          <div className="grid gap-1 text-xs">
            <label className="more cursor-pointer">
              {picture.photo ? 'Change photo' : 'Upload photo'}
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                disabled={picture.busy || busy}
                onChange={picture.upload}
              />
            </label>
            {picture.photo && (
              <button
                type="button"
                className="text-left text-red-700 hover:underline"
                onClick={picture.remove}
              >
                Remove photo
              </button>
            )}
          </div>
        </div>

        <Field label="Full name" error={fieldErrors.name}>
          <Input name="name" required defaultValue={item?.name || ''} placeholder="Full name" />
        </Field>
        <Field label="Username" error={fieldErrors.username}>
          <Input name="username" required defaultValue={item?.username || ''} placeholder="username" />
        </Field>
        <Field label="Email" error={fieldErrors.email}>
          <Input
            name="email"
            type="email"
            defaultValue={item?.email || ''}
            placeholder="name@example.com"
          />
        </Field>
        <Field label="Phone number" error={fieldErrors.phone}>
          <Input
            name="phone"
            type="tel"
            required
            defaultValue={item?.phone || ''}
            placeholder="0788000000"
          />
        </Field>
        <Field label="Country" error={fieldErrors.country}>
          <Input name="country" required defaultValue={item?.country || 'Rwanda'} />
        </Field>
        <Field label="Role" error={fieldErrors.role}>
          <Select
            name="role"
            defaultValue={item?.role || 'CUSTOMER'}
            disabled={item?.id === authUser?.id}
            options={roleOptions}
          />
        </Field>
        <Field label={editing ? 'New password (optional)' : 'Password'} error={fieldErrors.password}>
          <Input
            name="password"
            type="password"
            required={!editing}
            minLength={8}
            placeholder={editing ? 'Leave blank to keep current password' : 'At least 8 characters'}
          />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || picture.busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create user'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Users({ module }) {
  const customersOnly = module === 'customers'
  const authUser = useShop((s) => s.authUser)
  const [params, set] = useSearchParams()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    listUsersApi()
      .then(({ users: rows }) => {
        if (active) setUsers(rows)
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load users.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (loading) return <Skeleton />

  const viewId = params.get('view')
  const editingItem = users.find((u) => u.id === viewId) || null
  const modalOpen = viewId === 'new' || !!editingItem

  function handleSaved(savedUser, wasEdit) {
    setUsers((prev) =>
      wasEdit ? prev.map((u) => (u.id === savedUser.id ? savedUser : u)) : [savedUser, ...prev],
    )
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await deleteUserApi(deleteTarget.id)
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id))
      toast.success('User deleted')
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to delete user.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="stack">
      {!customersOnly && (
        <div className="stats">
          <Stat title="Total users" value={users.length} />
          <Stat title="Customers" value={users.filter((u) => u.role === 'CUSTOMER').length} />
          <Stat title="Administrators" value={users.filter((u) => u.role === 'ADMIN').length} />
          <Stat title="Store clerks" value={users.filter((u) => u.role === 'CLERK').length} />
        </div>
      )}
      {module === 'roles' && (
        <section className="panel stack">
          <h3>Account permissions</h3>
          <p>
            Administrators manage every section. Store clerks manage the catalog, inventory, orders and
            delivery. Customers can shop and track their orders.
          </p>
          <p>Choose Edit to change a user’s role.</p>
        </section>
      )}

      <FilterTable
        rows={customersOnly ? users.filter((u) => u.role === 'CUSTOMER') : users}
        search="Name, username, email or phone"
        filters={customersOnly ? [] : [['role', 'All roles', roleOptions]]}
        actions={
          <Button onClick={() => set({ view: 'new' })}>
            <Icon icon={faPlus} /> Add user
          </Button>
        }
        columns={[
          [
            'User',
            (u) => (
              <div className="flex items-center gap-2.5 w-max">
                {u.photo ? (
                  <img src={u.photo} alt={u.name} className="size-9 rounded-full object-cover border" />
                ) : (
                  <span className="size-9 rounded-full bg-accent text-primary grid place-items-center text-xs font-bold">
                    {u.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                )}
                <div>
                  <strong className="block">{u.name}</strong>
                  <small className="text-dim">@{u.username}</small>
                </div>
              </div>
            ),
          ],
          ['Email', (u) => u.email || '—'],
          ['Phone', 'phone'],
          ['Role', (u) => <RoleBadge role={u.role} />],
          ['Joined', (u) => (u.createdAt ? dateText(u.createdAt) : '—')],
          [
            'Action',
            (u) => (
              <div className="flex items-center gap-2">
                <Tool onClick={() => set({ view: u.id })}>Edit</Tool>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={u.id === authUser?.id}
                  title={u.id === authUser?.id ? 'Cannot delete your active account' : 'Delete user'}
                  onClick={() => setDeleteTarget(u)}
                >
                  <Icon icon={faTrash} />
                </Button>
              </div>
            ),
          ],
        ]}
      />

      {modalOpen && (
        <UserFormModal
          key={editingItem?.id || 'new'}
          item={editingItem}
          open={modalOpen}
          onClose={() => set({})}
          onSaved={handleSaved}
        />
      )}

      <Confirm
        title={deleteTarget ? 'Delete user ' + deleteTarget.name + '?' : ''}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
      >
        This permanently deletes <b>@{deleteTarget?.username}</b> from the database.
      </Confirm>
    </div>
  )
}
