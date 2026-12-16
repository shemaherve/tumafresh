import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { faLocationDot, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons'
import { Button, Confirm, Field, Icon, Input, Modal } from '@/components/common/Shared'
import { FilterTable, Stat, Tool } from '@/components/admin/Shared'
import AddressFields, { address } from '@/components/customer/AddressFields'
import { required } from '@/components/customer/Forms'
import { addressDefaults } from '@/services/locations'
import {
  createSupplierApi,
  deleteSupplierApi,
  updateSupplierApi,
} from '@/services/catalogService'
import { useShop } from '@/stores/shop'
import { formatAddress } from '@/utils/format'

const supplierSchema = address.safeExtend({
  name: required,
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?250|0)7\d{8}$/, 'Use 07XXXXXXXX or +2507XXXXXXXX.'),
  notes: z.string().trim().max(200).optional(),
})

function SupplierForm({ item, existing, onSave, onClose }) {
  const defaults = addressDefaults(
    item
      ? {
          province: item.province,
          district: item.district || item.location,
          sector: item.sector,
          cell: item.cell,
          village: item.village,
          address: item.address || item.location || '',
        }
      : { district: 'Gasabo' },
    'Kigali',
  )

  const form = useForm({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: item?.name || '',
      phone: item?.phone || '',
      notes: item?.notes || '',
      ...defaults,
    },
  })

  const [saving, setSaving] = useState(false)

  async function submit(values) {
    const duplicate = existing.some(
      (s) => s.id !== item?.id && s.name.trim().toLowerCase() === values.name.trim().toLowerCase(),
    )
    if (duplicate) {
      form.setError('name', { message: 'This supplier name is already in use.' })
      return
    }
    const location =
      [values.sector, values.district].filter(Boolean).join(', ') || values.province || values.address
    setSaving(true)
    try {
      await onSave({
        ...values,
        location,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(submit)} className="stack">
        <div className="form-grid">
          <Field
            label="Supplier / farm name"
            placeholder="e.g. Virunga Growers"
            error={form.formState.errors.name?.message}
          >
            <Input {...form.register('name')} />
          </Field>
          <Field
            label="Phone number"
            type="tel"
            placeholder="0788000000"
            error={form.formState.errors.phone?.message}
          >
            <Input {...form.register('phone')} />
          </Field>
          <AddressFields />
        </div>
        <Field label="Supply notes (optional)" error={form.formState.errors.notes?.message}>
          <Input
            {...form.register('notes')}
            placeholder="e.g. Fresh vegetables, Tuesday & Friday deliveries"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : item ? 'Save supplier' : 'Create supplier'}
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}

function supplierPlace(s) {
  return formatAddress(s) || s.location || '—'
}

export default function Supply() {
  const state = useShop()
  const [params, set] = useSearchParams()
  const [deleteTarget, setDeleteTarget] = useState(null)

  const rows = state.suppliers.map((s) => ({
    ...s,
    place: supplierPlace(s),
    productCount: state.products.filter((p) => p.supplier === s.id).length,
  }))

  const viewParam = params.get('view')
  const editing = rows.find((s) => s.id === viewParam) || null
  const modalOpen = viewParam === 'new' || !!editing

  const provinceOptions = [...new Set(rows.map((s) => s.province).filter(Boolean))]

  async function handleSave(supplier) {
    try {
      if (editing) await updateSupplierApi(editing.id, supplier)
      else await createSupplierApi(supplier)
      await state.hydrateCatalog()
      toast.success(editing ? 'Supplier updated' : 'Supplier added')
      set({})
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save supplier.')
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      await deleteSupplierApi(deleteTarget.id)
      await state.hydrateCatalog()
      setDeleteTarget(null)
      toast.success('Supplier deleted')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to delete supplier.')
    }
  }

  const linkedProducts = deleteTarget
    ? state.products.filter((p) => p.supplier === deleteTarget.id).length
    : 0

  return (
    <div className="stack">
      <div className="stats">
        <Stat title="Total suppliers" value={rows.length} />
        <Stat title="Products supplied" value={state.products.filter((p) => p.supplier).length} />
        <Stat
          title="Districts covered"
          value={new Set(rows.map((s) => s.district || s.location).filter(Boolean)).size}
        />
        <Stat title="Total stock batches" value={state.batches.filter((b) => b.qty > 0).length} />
      </div>

      <FilterTable
        rows={rows}
        search="Supplier, phone or Rwanda location"
        filters={
          provinceOptions.length
            ? [['province', 'All provinces', provinceOptions]]
            : []
        }
        actions={
          <Button onClick={() => set({ view: 'new' })}>
            <Icon icon={faPlus} /> Add supply / supplier
          </Button>
        }
        columns={[
          [
            'Supplier',
            (s) => (
              <button className="more text-left" onClick={() => set({ view: s.id })}>
                {s.name}
              </button>
            ),
          ],
          ['Phone', 'phone'],
          [
            'Location (Rwanda)',
            (s) => (
              <span className="inline-flex items-center gap-1.5 whitespace-normal max-w-xs">
                <Icon icon={faLocationDot} className="text-primary shrink-0" />
                <span>{s.place}</span>
              </span>
            ),
          ],
          ['Products', 'productCount'],
          [
            'Actions',
            (s) => (
              <div className="flex items-center gap-2">
                <Tool onClick={() => set({ view: s.id })}>Edit</Tool>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  title="Delete supplier"
                  onClick={() => setDeleteTarget(s)}
                >
                  <Icon icon={faTrash} />
                </Button>
              </div>
            ),
          ],
        ]}
      />

      <Modal
        title={editing ? 'Edit supplier' : 'Add supply / supplier'}
        open={modalOpen}
        onClose={() => set({})}
        wide
      >
        {modalOpen && (
          <SupplierForm
            key={editing?.id || 'new'}
            item={editing}
            existing={state.suppliers}
            onSave={handleSave}
            onClose={() => set({})}
          />
        )}
      </Modal>

      <Confirm
        title={deleteTarget ? 'Delete supplier ' + deleteTarget.name + '?' : ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      >
        {linkedProducts > 0
          ? linkedProducts + ' product(s) linked to this supplier will be unlinked.'
          : 'This permanently removes the supplier from your directory.'}
      </Confirm>
    </div>
  )
}
