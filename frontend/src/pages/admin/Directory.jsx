import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import { useShop } from '@/stores/shop'
import { Button, Confirm, Field, Icon, Select, Modal } from '@/components/common/Shared'
import { FilterTable, Tool } from '@/components/admin/Shared'
import ImageUpload from '@/components/common/ImageUpload'
import {
  createCategoryApi,
  deleteCategoryApi,
  updateCategoryApi,
} from '@/services/catalogService'
import { id, money, image } from '@/utils/format'
const config = {
  customers: ['customer', ['email', 'phone']],
  suppliers: ['supplier', ['location', 'phone']],
  users: ['user', ['email', 'role']],
  roles: ['role', ['permissions']],
  categories: ['category', ['title']],
}
const labels = {
  name: 'Name',
  phone: 'Phone',
  email: 'Email',
  location: 'Location',
  role: 'Role',
  title: 'Shop heading',
  permissions: 'Permissions',
}
const groups = ['Commerce', 'Inventory', 'Finance', 'Administration']
export function Directory({ module }) {
  const state = useShop(),
    [params, set] = useSearchParams()
  const [label, fields] = config[module],
    rows = state[module],
    item = rows.find((r) => r.id === params.get('view'))
  const [images, setImages] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const photos = images ?? (item?.image ? [item.image] : [])
  const orders = state.orders.filter((o) => o.customer === item?.id)
  const close = () => {
    set({})
    setImages(null)
  }
  async function submit(e) {
    e.preventDefault()
    const form = new FormData(e.target)
    const data = Object.fromEntries(form)
    for (const k in data) if (!data[k].trim()) return toast.error('Complete all fields.')
    if (
      data.email &&
      [...state.customers, ...state.users].some(
        (u) => u.id !== item?.id && u.email.toLowerCase() === data.email.toLowerCase(),
      )
    )
      return toast.error('Email already in use.')
    if (
      rows.some((r) => r.id !== item?.id && r.name.toLowerCase() === data.name.trim().toLowerCase()) &&
      !['users', 'customers'].includes(module)
    )
      return toast.error('Name already in use.')
    if (module === 'categories') {
      try {
        const payload = {
          name: data.name.trim(),
          title: data.title.trim(),
          image: photos[0] || image('basket'),
          color: item?.color || '#eef6df',
        }
        if (item?.id) await updateCategoryApi(item.id, payload)
        else await createCategoryApi(payload)
        await state.hydrateCatalog()
        toast.success('Saved ' + label)
        close()
      } catch (error) {
        toast.error(error.response?.data?.message || 'Unable to save category.')
      }
      return
    }
    if (module === 'roles')
      data.permissions = item?.id === 'manager' ? groups : form.getAll('permissions')
    if (module === 'customers') data.addresses = item?.addresses || []
    if (module === 'users' && item?.id === 'AD-1') data.role = 'manager'
    state.save(module, { id: id(label.slice(0, 2).toUpperCase()), ...item, ...data })
    toast.success('Saved ' + label)
    close()
  }
  const columns = [
    [
      'Name',
      (r) => (
        <div className="flex gap-2 items-center">
          {r.image && <img src={r.image} alt="" className="size-10 object-contain" />}
          {r.name}
        </div>
      ),
    ],
    ...fields.map((key) => [
      labels[key],
      (r) =>
        key === 'role'
          ? state.roles.find((a) => a.id === r.role)?.name
          : key === 'permissions'
            ? r.permissions.join(', ') || 'Overview only'
            : r[key],
    ]),
  ]
  if (module === 'customers')
    columns.push(['Orders', (r) => state.orders.filter((o) => o.customer === r.id).length])
  if (['categories', 'suppliers'].includes(module))
    columns.push(['Products', (r) => state.products.filter((p) => p[label] === r.id).length])
  columns.push([
    'Action',
    (r) => (
      <div className="flex items-center gap-2">
        <Tool onClick={() => set({ view: r.id })}>{module === 'customers' ? 'Details' : 'Edit'}</Tool>
        {module === 'categories' && (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            title="Delete category"
            onClick={() => setDeleteTarget(r)}
          >
            <Icon icon={faTrash} />
          </Button>
        )}
      </div>
    ),
  ])
  const linkedProducts = deleteTarget
    ? state.products.filter((p) => p.category === deleteTarget.id).length
    : 0
  async function confirmDeleteCategory() {
    if (!deleteTarget) return
    try {
      await deleteCategoryApi(deleteTarget.id)
      await state.hydrateCatalog()
      setDeleteTarget(null)
      toast.success('Category deleted')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to delete category.')
    }
  }
  return (
    <div className="stack">
      <FilterTable
        columns={columns}
        rows={rows}
        actions={<Button onClick={() => set({ view: 'new' })}>Add {label}</Button>}
      />
      <Modal
        title={(item ? 'Edit ' : 'Add ') + label}
        open={item || params.get('view') === 'new'}
        onClose={close}
      >
        <form onSubmit={submit} className="stack">
          {['name', ...fields].map((key) =>
            key === 'permissions' ? (
              <fieldset key={key}>
                <legend className="mb-3">Visible modules</legend>
                {groups.map((group) => (
                  <label className="block p-1" key={group}>
                    <input
                      name={key}
                      type="checkbox"
                      value={group}
                      defaultChecked={item?.permissions.includes(group)}
                      disabled={item?.id === 'manager'}
                    />{' '}
                    {group}
                  </label>
                ))}
              </fieldset>
            ) : key === 'role' ? (
              <Field key={key} label="Role">
                <Select
                  name="role"
                  disabled={item?.id === 'AD-1'}
                  options={state.roles}
                  defaultValue={item?.role}
                />
              </Field>
            ) : (
              <Field
                key={key}
                label={labels[key]}
                type={key === 'email' ? 'email' : 'text'}
                pattern={key === 'phone' ? '(\\+?250|0)7[0-9]{8}' : undefined}
                required
                name={key}
                defaultValue={item?.[key]}
              />
            ),
          )}
          {module === 'categories' && <ImageUpload images={photos} setImages={setImages} max={1} />}
          {module === 'customers' && item && (
            <p>
              {orders.length} orders ·{' '}
              {money(orders.filter((o) => o.status === 'Delivered').reduce((n, o) => n + o.total, 0))}{' '}
              delivered
              <br />
              {item.addresses.map((a) => a.address).join(' · ')}
            </p>
          )}
          {['users', 'roles'].includes(module) && (
            <p className="text-sm">
              Demo navigation permissions only. The main administrator always has full access.
            </p>
          )}
          <Button>Save {label}</Button>
        </form>
      </Modal>
      <Confirm
        title={deleteTarget ? 'Delete category ' + deleteTarget.name + '?' : ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCategory}
      >
        {linkedProducts > 0
          ? linkedProducts +
            ' product(s) currently belong to this category and will become uncategorized.'
          : 'This category will be removed from the storefront.'}
      </Confirm>
    </div>
  )
}
export function Settings() {
  const { settings, patch } = useShop()
  return (
    <form
      className="panel stack max-w-lg"
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.target))
        patch({
          settings: { fee: Number(data.fee), threshold: Number(data.threshold), pickup: data.pickup },
        })
        toast.success('Settings saved')
      }}
    >
      <h3>Delivery and pickup</h3>
      <Field
        label="Delivery fee (RWF)"
        type="number"
        min="0"
        required
        name="fee"
        defaultValue={settings.fee}
      />
      <Field
        label="Free delivery threshold (RWF)"
        type="number"
        min="1"
        required
        name="threshold"
        defaultValue={settings.threshold}
      />
      <Field label="Pickup location" required name="pickup" defaultValue={settings.pickup} />
      <Button>Save settings</Button>
    </form>
  )
}
