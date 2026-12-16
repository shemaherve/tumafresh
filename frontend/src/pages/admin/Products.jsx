import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import { Button, Modal, Field, Select, Confirm, Icon } from '@/components/common/Shared'
import { FilterTable, Tool, ProductName, statusColumn, guarded } from '@/components/admin/Shared'
import ImageUpload from '@/components/common/ImageUpload'
import { useCatalog, useShop } from '@/stores/shop'
import { changeQuantity } from '@/services/productService'
import { money, day, id } from '@/utils/format'
const numbers = [
  ['price', 'Selling price (RWF)'],
  ['cost', 'Cost price (RWF)'],
  ['previous', 'Regular price (optional)'],
  ['stock', 'Available stock'],
  ['minimum', 'Minimum stock'],
]
function ProductForm({ product = {}, close }) {
  const state = useShop(),
    { categories, suppliers, products } = state
  const [images, setImages] = useState(product.images || [])
  const [stock, setStock] = useState(product.stock || 0)
  const delta = Number(stock) - (product.stock || 0)
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    guarded(() => {
      for (const key in data) data[key] = data[key].trim()
      if (!data.name || !data.sku || !data.unit || !data.description || !data.origin || !data.storage)
        throw Error('Complete all product fields.')
      if (!images.length) throw Error('Choose at least one product image.')
      if (products.some((p) => p.sku.toLowerCase() === data.sku.toLowerCase() && p.id !== product.id))
        throw Error('This SKU is in use.')
      for (const [key] of numbers) data[key] = Number(data[key])
      if (data.previous && data.previous <= data.price)
        throw Error('Regular price must exceed the selling price.')
      const key = product.id || id('P')
      const inventory = delta
        ? changeQuantity(state, key, delta, { received: day(), expires: data.expires })
        : {}
      delete data.stock
      delete data.expires
      const item = {
        popularity: 0,
        ...products.find((p) => p.id === key),
        ...data,
        images,
        id: key,
        active: data.active === 'Active',
        seasonal: !!data.seasonal,
      }
      state.patch({
        ...inventory,
        products: product.id ? products.map((p) => (p.id === key ? item : p)) : [item, ...products],
      })
      toast.success('Product saved')
      close()
    })
  }
  return (
    <form className="form-grid" onSubmit={submit}>
      <Field label="Product name" defaultValue={product.name} name="name" required />
      <Field label="SKU" defaultValue={product.sku} name="sku" required />
      <Field label="Category">
        <Select
          name="category"
          required
          placeholder="Select category"
          options={categories}
          defaultValue={product.category ?? categories[0]?.id ?? ''}
        />
      </Field>
      <Field label="Supplier">
        <Select
          name="supplier"
          placeholder="Select supplier"
          options={suppliers}
          defaultValue={product.supplier ?? suppliers[0]?.id ?? ''}
          required
        />
      </Field>
      <Field label="Origin" name="origin" defaultValue={product.origin} required />
      <Field
        label="Selling unit"
        placeholder="kg, bunch, 500 g pack…"
        name="unit"
        required
        defaultValue={product.unit}
      />
      {numbers.map(([key, label]) => (
        <Field
          key={key}
          label={label}
          type="number"
          name={key}
          min={key === 'price' ? 1 : 0}
          max={100000000}
          required={key !== 'previous'}
          {...(key === 'stock'
            ? { value: stock, onChange: (e) => setStock(e.target.value) }
            : { defaultValue: product[key] ?? '' })}
        />
      ))}
      <Field label="Availability">
        <Select
          name="active"
          options={['Active', 'Archived']}
          defaultValue={product.active === false ? 'Archived' : 'Active'}
        />
      </Field>
      {delta > 0 && (
        <Field
          label="New stock expiration"
          type="date"
          name="expires"
          defaultValue={day(7)}
          min={day()}
          required
        />
      )}
      <Field label="Storage" name="storage" required defaultValue={product.storage} />
      <Field label="Description">
        <textarea className="field" name="description" required defaultValue={product.description} />
      </Field>
      <label>
        <input name="seasonal" type="checkbox" defaultChecked={product.seasonal} /> Seasonal product
      </label>
      <ImageUpload images={images} setImages={setImages} />
      <Button>Save product</Button>
    </form>
  )
}
export default function Products() {
  const state = useShop(),
    items = useCatalog()
  const [params, set] = useSearchParams()
  const [edit, setEdit] = useState(null),
    [selected, select] = useState([]),
    [archive, confirm] = useState([]),
    [remove, confirmDelete] = useState([])
  const view = items.find((p) => p.id === params.get('view'))
  const rows = items.map((p) => ({ ...p, status: p.active ? 'Active' : 'Archived' }))
  function deleteProducts() {
    const ids = new Set(remove)
    const nextCart = { ...state.cart }
    for (const key of remove) delete nextCart[key]
    state.patch({
      products: state.products.filter((p) => !ids.has(p.id)),
      batches: state.batches.filter((b) => !ids.has(b.product)),
      movements: state.movements.filter((m) => !ids.has(m.product)),
      cart: nextCart,
    })
    confirmDelete([])
    select([])
    toast.success('Product(s) deleted')
  }
  const columns = [
    ['Product', (p) => <ProductName product={p} />],
    ['Category', (p) => p.categoryName || 'Uncategorized'],
    ['Price', (p) => money(p.price) + ' / ' + p.unit],
    ['Stock', 'stock'],
    statusColumn,
    [
      'Actions',
      (p) => (
        <div className="flex gap-2">
          <Tool onClick={() => set({ view: p.id })}>View</Tool>
          <Tool onClick={() => setEdit(p)}>Edit</Tool>
          {p.active && <Tool onClick={() => confirm([p.id])}>Archive</Tool>}
          <Button
            type="button"
            size="sm"
            variant="destructive"
            title="Delete product"
            onClick={() => confirmDelete([p.id])}
          >
            <Icon icon={faTrash} />
          </Button>
        </div>
      ),
    ],
  ]
  return (
    <div className="stack">
      <div className="between">
        <span>{rows.length} products</span>
        <Button onClick={() => setEdit({})}>Add product</Button>
      </div>
      <FilterTable
        key={rows.length}
        rows={rows}
        columns={columns}
        search="Search name or SKU"
        filters={[
          ['category', 'All categories', state.categories],
          ['status', 'All statuses', ['Active', 'Archived']],
        ]}
        selection={selected}
        onSelect={select}
        actions={
          !!selected.length && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => confirm(selected)}>
                Archive ({selected.length})
              </Button>
              <Button variant="destructive" onClick={() => confirmDelete(selected)}>
                Delete ({selected.length})
              </Button>
            </div>
          )
        }
      />
      <Modal
        title={edit?.id ? 'Edit product' : 'Add product'}
        wide
        open={edit}
        onClose={() => setEdit(null)}
      >
        {edit && <ProductForm product={edit} close={() => setEdit(null)} />}
      </Modal>
      <Modal title={view?.name} open={view} onClose={() => set({})}>
        {view && (
          <div className="stack">
            <img className="h-44 object-contain" src={view.images[0]} alt={view.name} />
            <b>
              {view.sku} · {view.categoryName}
            </b>
            <p>{view.description}</p>
            <p>
              {money(view.price)} / {view.unit} · Cost {money(view.cost)}
              <br />
              {view.stock} available · Minimum {view.minimum}
              <br />
              {view.origin} · {state.suppliers.find((s) => s.id === view.supplier)?.name || 'Unassigned'}
            </p>
            <p>{view.storage}</p>
          </div>
        )}
      </Modal>
      <Confirm
        title={archive.length ? 'Archive ' + archive.length + ' product(s)?' : ''}
        onClose={() => confirm([])}
        onConfirm={() => {
          state.patch({
            products: state.products.map((p) => (archive.includes(p.id) ? { ...p, active: false } : p)),
          })
          confirm([])
          select([])
          toast.success('Products archived')
        }}
      >
        These products will be hidden from the storefront. You can reactivate them by editing their
        availability.
      </Confirm>
      <Confirm
        title={remove.length ? 'Delete ' + remove.length + ' product(s)?' : ''}
        onClose={() => confirmDelete([])}
        onConfirm={deleteProducts}
      >
        This permanently removes the selected product(s) and their inventory batches.
      </Confirm>
    </div>
  )
}
