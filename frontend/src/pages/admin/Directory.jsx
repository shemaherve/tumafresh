import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import { useShop } from '@/stores/shop'
import { api } from '@/services/api'
import { Button, Confirm, Field, Icon, Modal } from '@/components/common/Shared'
import { FilterTable, Tool } from '@/components/admin/Shared'
import ImageUpload from '@/components/common/ImageUpload'
import { createCategoryApi, deleteCategoryApi, updateCategoryApi } from '@/services/catalogService'
import { image } from '@/utils/format'
export function Directory() {
  const { categories, products, hydrateCatalog } = useShop()
  const [params, set] = useSearchParams()
  const [images, setImages] = useState(null)
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const item = categories.find((c) => c.id === params.get('view'))
  const photos = images ?? (item?.image ? [item.image] : [])
  const count = (id) => products.filter((p) => p.category === id).length
  const close = () => {
    set({})
    setImages(null)
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const { name, title } = Object.fromEntries(new FormData(e.currentTarget))
    const data = {
      name: name.trim(),
      title: title.trim(),
      image: photos[0] || image('basket'),
      color: item?.color || '#eef6df',
    }
    try {
      setBusy(true)
      if (item) await updateCategoryApi(item.id, data)
      else await createCategoryApi(data)
      await hydrateCatalog()
      toast.success('Category saved')
      close()
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }
  async function remove() {
    if (!target || busy) return
    try {
      setBusy(true)
      await deleteCategoryApi(target.id)
      await hydrateCatalog()
      setTarget(null)
      toast.success('Category deleted')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="stack">
      <FilterTable
        rows={categories}
        search="Search categories"
        actions={<Button onClick={() => set({ view: 'new' })}>Add category</Button>}
        columns={[
          [
            'Name',
            (row) => (
              <div className="flex gap-2 items-center">
                <img className="size-10 object-contain" src={row.image} alt="" />
                {row.name}
              </div>
            ),
          ],
          ['Shop heading', 'title'],
          ['Products', (row) => count(row.id)],
          [
            'Actions',
            (row) => (
              <div className="flex gap-2">
                <Tool onClick={() => set({ view: row.id })}>Edit</Tool>
                <Button
                  size="sm"
                  variant="destructive"
                  title="Delete category"
                  aria-label={'Delete ' + row.name}
                  onClick={() => setTarget(row)}
                >
                  <Icon icon={faTrash} />
                </Button>
              </div>
            ),
          ],
        ]}
      />
      <Modal
        title={item ? 'Edit category' : 'Add category'}
        open={item || params.get('view') === 'new'}
        onClose={close}
      >
        <form onSubmit={submit} className="stack">
          <Field label="Name" name="name" required defaultValue={item?.name} />
          <Field label="Shop heading" name="title" required defaultValue={item?.title} />
          <ImageUpload images={photos} setImages={setImages} max={1} />
          <Button disabled={busy}>{busy ? 'Saving…' : 'Save category'}</Button>
        </form>
      </Modal>
      <Confirm
        title={target ? 'Delete category ' + target.name + '?' : ''}
        onClose={() => setTarget(null)}
        onConfirm={remove}
      >
        {target && count(target.id)
          ? count(target.id) + ' products will become uncategorized.'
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
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          const { data } = await api.put('/settings', Object.fromEntries(new FormData(e.currentTarget)))
          patch({ settings: data.settings })
          toast.success('Settings saved')
        } catch (error) {
          toast.error(error.message)
        }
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
      <hr />
      <h3>Payment details</h3>
      <p className="text-sm">
        Enter the full dial codes, including * and #. Check each destination before accepting payments.
      </p>
      {[
        ['merchantName', 'Merchant name'],
        ['airtelCode', 'Airtel Money dial code'],
        ['mtnCode', 'MTN Mobile Money dial code'],
        ['bkCode', 'BK dial code'],
        ['bkAccount', 'BK account number'],
      ].map(([name, label]) => (
        <Field key={name} label={label} required name={name} defaultValue={settings[name]} />
      ))}
      <Button>Save settings</Button>
    </form>
  )
}
