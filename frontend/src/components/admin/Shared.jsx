import { useState } from 'react'
import { Button, Pager, Empty, Search, Field, Select, Status } from '@/components/common/Shared'
import { matches } from '@/utils/format'
import { toast } from 'sonner'
export function Table({ columns, rows, limit = 10, selection, onSelect }) {
  const [index, set] = useState(1)
  const pages = Math.ceil(rows.length / limit),
    page = Math.min(index, pages) || 1
  if (!rows.length) return <Empty title="No records found" />
  const current = rows.slice((page - 1) * limit, page * limit)
  const all = selection && current.every((r) => selection.includes(r.id))
  function toggle(ids, checked) {
    onSelect(
      checked ? [...new Set([...selection, ...ids])] : selection.filter((id) => !ids.includes(id)),
    )
  }
  return (
    <div className="data-table">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {selection && (
                <th>
                  <input
                    aria-label="Select page"
                    type="checkbox"
                    checked={all}
                    onChange={() =>
                      toggle(
                        current.map((r) => r.id),
                        !all,
                      )
                    }
                  />
                </th>
              )}
              {columns.map(([label]) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {current.map((row) => (
              <tr key={row.id}>
                {selection && (
                  <td data-label="Select">
                    <input
                      type="checkbox"
                      aria-label={'Select ' + row.name}
                      checked={selection.includes(row.id)}
                      onChange={(e) => toggle([row.id], e.target.checked)}
                    />
                  </td>
                )}
                {columns.map(([label, key]) => (
                  <td key={label} data-label={label}>
                    {typeof key === 'function' ? key(row) : row[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} count={pages} onChange={set} />
    </div>
  )
}
export function FilterTable({
  rows,
  filters = [],
  columns,
  actions,
  search = 'Search records',
  ...props
}) {
  const [term, set] = useState(''),
    [values, select] = useState({})
  const filtered = rows.filter(
    (r) =>
      matches(term, ...Object.values(r).filter((v) => typeof v === 'string' && v.length < 200)) &&
      filters.every(([key]) => !values[key] || r[key] === values[key]),
  )
  return (
    <>
      <div className="admin-filters">
        <Search placeholder={search} value={term} onChange={(e) => set(e.target.value)} />
        {filters.map(([key, label, options]) => (
          <Select
            key={key}
            options={options}
            value={values[key] || ''}
            placeholder={label}
            aria-label={label}
            onChange={(e) => select({ ...values, [key]: e.target.value })}
          />
        ))}
        {actions}
      </div>
      <Table key={term + JSON.stringify(values)} columns={columns} rows={filtered} {...props} />
    </>
  )
}
export function Stat({ title, value }) {
  return (
    <article className="panel stat">
      <span>{title}</span>
      <strong>{value}</strong>
    </article>
  )
}
export function Tool({ children, ...props }) {
  return (
    <Button variant="secondary" size="sm" {...props}>
      {children}
    </Button>
  )
}
export function ProductName({ product }) {
  return (
    <div className="flex items-center gap-3 w-max">
      <img className="size-10 object-contain" src={product.images[0]} alt="" />
      <div>
        <strong>{product.name}</strong>
        <small className="block text-dim">{product.sku}</small>
      </div>
    </div>
  )
}
export const statusColumn = ['Status', (r) => <Status>{r.status}</Status>]
export function Dates({ from, to, setFrom, setTo }) {
  return (
    <>
      <Field
        label="From"
        type="date"
        value={from}
        max={to || undefined}
        onChange={(e) => setFrom(e.target.value)}
      />
      <Field
        label="To"
        type="date"
        min={from || undefined}
        value={to}
        onChange={(e) => setTo(e.target.value)}
      />
    </>
  )
}
export async function guarded(action) {
  try {
    await action()
  } catch (error) {
    toast.error(error.message)
  }
}
