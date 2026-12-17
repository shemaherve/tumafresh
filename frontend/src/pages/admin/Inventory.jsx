import { useState } from 'react'
import { toast } from 'sonner'
import { Button, Modal, Field, Select, Status } from '@/components/common/Shared'
import { FilterTable, Tool, ProductName, statusColumn, guarded } from '@/components/admin/Shared'
import { useCatalog, useShop } from '@/stores/shop'
import { api } from '@/services/api'
import { expiryStatus, stockStatus } from '@/services/productService'
import { day, dateText, id } from '@/utils/format'
function Movement({ action, product, batch, close }) {
  const state = useShop()
  const [key, set] = useState(product || state.products[0]?.id)
  const adding = action === 'Stock in'
  const lots = state.batches.filter((b) => b.product === key && (b.qty || action === 'Adjustment'))
  const [lot, choose] = useState(batch || lots[0]?.id)
  const current = lots.find((b) => b.id === lot)
  const [batchId] = useState(() => id('LOT'))
  const [busy, setBusy] = useState(false)
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    if (busy) return
    setBusy(true)
    guarded(async () => {
      const qty =
        action === 'Adjustment' ? Number(data.qty) - current.qty : Number(data.qty) * (adding ? 1 : -1)
      if (
        adding &&
        (!data.batch.trim() ||
          state.batches.some((b) => b.id.toLowerCase() === data.batch.trim().toLowerCase()))
      )
        throw Error('Use a unique batch number.')
      await api.post('/stock', {
        product: key,
        batch: adding ? data.batch.trim() : lot,
        qty,
        reason: data.reason || (adding ? 'Received' : action),
        expected: adding ? undefined : current.qty,
        dates: adding ? { received: data.received, expires: data.expires } : undefined,
      })
      await state.hydrateCatalog()
      toast.success('Movement recorded')
      close()
    }).finally(() => setBusy(false))
  }
  return (
    <form className="stack" onSubmit={submit}>
      <Field label="Product">
        <Select
          value={key}
          options={state.products}
          onChange={(e) => {
            const p = e.target.value
            set(p)
            choose(state.batches.find((b) => b.product === p && (b.qty || action === 'Adjustment'))?.id)
          }}
        />
      </Field>
      {adding ? (
        <>
          <Field label="Batch number" name="batch" defaultValue={batchId} required />
          <Field
            label="Received date"
            type="date"
            name="received"
            defaultValue={day()}
            max={day()}
            required
          />
          <Field label="Expiration date" type="date" name="expires" defaultValue={day(7)} required />
        </>
      ) : (
        <>
          <Field label="Batch">
            <Select
              aria-label="Batch"
              value={lot || ''}
              options={lots.map((b) => ({
                id: b.id,
                name: b.id + ' · ' + b.qty + ' units · ' + expiryStatus(b),
              }))}
              onChange={(e) => choose(e.target.value)}
              required
            />
          </Field>
          {!current && <p>No stock recorded for this product. Receive a batch first.</p>}
          {action === 'Stock out' && (
            <Field label="Reason">
              <Select
                name="reason"
                options={['Spoiled', 'Damaged', 'Expired', 'Supplier return', 'Sample', 'Other']}
              />
            </Field>
          )}
        </>
      )}
      <Field
        key={lot}
        label={action === 'Adjustment' ? 'New batch quantity' : 'Quantity'}
        type="number"
        name="qty"
        required
        min={action === 'Adjustment' ? 0 : 1}
        max={action === 'Stock out' ? current?.qty : 1000000}
        defaultValue={action === 'Adjustment' ? current?.qty : 1}
      />
      <Button disabled={busy || (!adding && !current)}>{busy ? 'Saving…' : 'Record movement'}</Button>
    </form>
  )
}
export default function Inventory({ module }) {
  const products = useCatalog(),
    { batches, movements } = useShop()
  const [form, open] = useState(null)
  const overview = module === 'inventory',
    low = module === 'low-stock',
    expiry = module === 'expiring'
  const stockIn = module === 'stock-in'
  const catalog = products.map((p) => ({ ...p, status: stockStatus(p) }))
  const names = new Map(products.map((p) => [p.id, p.name]))
  const lots = batches
    .filter((b) => b.qty)
    .map((b) => ({ ...b, name: names.get(b.product), status: expiryStatus(b) }))
    .sort((a, b) => a.expires.localeCompare(b.expires))
  const records = movements
    .filter((m) => overview || stockIn === m.qty > 0)
    .map((m) => ({ ...m, name: names.get(m.product) }))
  const stockCols = [
    ['Product', (p) => <ProductName product={p} />],
    ['Available', 'stock'],
    ['Unit', 'unit'],
    ['Minimum', 'minimum'],
    statusColumn,
    [
      'Actions',
      (p) => (
        <div className="flex gap-2">
          <Tool onClick={() => open({ action: 'Stock in', product: p.id })}>Stock in</Tool>
          <Tool onClick={() => open({ action: 'Adjustment', product: p.id })}>Adjust</Tool>
        </div>
      ),
    ],
  ]
  const batchCols = [
    ['Batch', 'id'],
    ['Product', 'name'],
    ['Units', 'qty'],
    ['Received', (b) => dateText(b.received)],
    ['Expires', (b) => dateText(b.expires)],
    statusColumn,
    [
      'Action',
      (b) => (
        <Tool onClick={() => open({ action: 'Stock out', product: b.product, batch: b.id })}>
          Stock out
        </Tool>
      ),
    ],
  ]
  return (
    <div className="stack">
      <div className="flex gap-3 flex-wrap">
        {['Stock in', 'Stock out', 'Adjustment'].map((a) => (
          <Button
            key={a}
            disabled={!products.length}
            variant={
              a === (stockIn || overview || low ? 'Stock in' : 'Stock out') ? 'default' : 'outline'
            }
            onClick={() => open({ action: a })}
          >
            {a}
          </Button>
        ))}
      </div>
      {(overview || low) && (
        <>
          <p>
            Available units exclude expired batches. Low-stock alerts include products at or below their
            minimum.
          </p>
          <FilterTable
            search="Search products"
            rows={low ? catalog.filter((p) => p.stock <= p.minimum) : catalog}
            columns={stockCols}
            filters={[['status', 'All statuses', ['In stock', 'Low stock', 'Out of stock']]]}
          />
        </>
      )}
      {(overview || expiry) && (
        <>
          <h2>{expiry ? 'Expired or due within three days' : 'Product batches'}</h2>
          <FilterTable
            columns={batchCols}
            rows={expiry ? lots.filter((b) => b.status !== 'In stock') : lots}
            search="Search batches"
            filters={[['status', 'All statuses', ['In stock', 'Expiring soon', 'Expired']]]}
          />
        </>
      )}
      {!expiry && !low && (
        <>
          <h2>Movement history</h2>
          <FilterTable
            rows={records}
            search="Search movements"
            columns={[
              ['Date', (m) => dateText(m.date)],
              ['Product', 'name'],
              ['Batch', 'batch'],
              ['Quantity', (m) => <Status>{(m.qty > 0 ? '+' : '') + m.qty}</Status>],
              ['Reason', 'reason'],
            ]}
          />
        </>
      )}
      <Modal title={form?.action} open={form} onClose={() => open(null)}>
        {form && <Movement {...form} close={() => open(null)} />}
      </Modal>
    </div>
  )
}
