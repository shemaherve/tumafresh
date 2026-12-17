import { useState } from 'react'
import { toast } from 'sonner'
import { faFileExcel, faFilePdf } from '@fortawesome/free-solid-svg-icons'
import { Button, Field, Icon, Select } from '@/components/common/Shared'
import { Dates, Stat, Table, statusColumn } from '@/components/admin/Shared'
import { expiryStatus, stockStatus } from '@/services/productService'
import { methods, transactionsFor } from '@/services/orderService'
import { useCatalog, useShop } from '@/stores/shop'
import { exportReportExcel, exportReportPdf } from '@/utils/exportReports'
import { dateText, downloadCsv, formatAddress, money } from '@/utils/format'

const reportDefinitions = {
  sales: {
    label: 'Sales & Revenue',
    hasDateFilter: true,
    types: {
      category: 'Summary by category',
      method: 'Summary by payment method',
      transactions: 'Detailed transactions',
    },
  },
  inventory: {
    label: 'Products & Inventory',
    hasDateFilter: false,
    types: {
      stock: 'All products & stock',
      low: 'Low-stock & out-of-stock',
      batches: 'Expiring & expired batches',
    },
  },
  orders: {
    label: 'Orders & Delivery',
    hasDateFilter: true,
    types: {
      all: 'All orders',
      dispatch: 'Delivery & moto dispatch',
      issues: 'Pending & delivery issues',
    },
  },
  supply: {
    label: 'Suppliers & Supply',
    hasDateFilter: false,
    types: {
      directory: 'Supplier directory',
    },
  },
  customers: {
    label: 'Customers',
    hasDateFilter: true,
    types: {
      activity: 'Customer order summary',
    },
  },
}

export default function Reports() {
  const state = useShop()
  const products = useCatalog()
  const [report, setReport] = useState('sales')
  const [reportType, setReportType] = useState('category')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [exporting, setExporting] = useState('')

  const def = reportDefinitions[report]
  const typeOptions = Object.entries(def.types).map(([id, name]) => ({ id, name }))
  const activeType = def.types[reportType] ? reportType : typeOptions[0].id
  const inRange = (row) => (!from || row.date >= from) && (!to || row.date <= to)

  function handleReportChange(nextReport) {
    setReport(nextReport)
    setReportType(Object.keys(reportDefinitions[nextReport].types)[0])
  }

  let stats = []
  let note = ''
  let tableColumns = []
  let tableRows = []
  let exportColumns = []
  let exportRows = []

  if (report === 'sales') {
    const paid = transactionsFor(state).filter((t) => t.status === 'Successful' && inRange(t))
    const sum = (key) => paid.reduce((n, t) => n + (t[key] || 0), 0)
    stats = [
      ['Product sales', money(sum('subtotal'))],
      ['Discounts', money(sum('discount'))],
      ['Delivery fees', money(sum('fee'))],
      ['Revenue', money(sum('total'))],
    ]
    note = 'Successful payments only. Product sales are shown before discounts and delivery fees.'

    if (activeType === 'category') {
      tableRows = state.categories.map((c) => {
        const items = paid.flatMap((t) => t.items).filter((p) => p.category === c.id)
        return {
          ...c,
          qty: items.reduce((n, p) => n + p.qty, 0),
          amount: items.reduce((n, p) => n + p.qty * p.price, 0),
        }
      })
      tableColumns = [
        ['Category', 'name'],
        ['Units sold', 'qty'],
        ['Product sales', (r) => money(r.amount)],
      ]
      exportColumns = ['Category', 'Units sold', 'Product sales (RWF)']
      exportRows = tableRows.map((r) => [r.name, r.qty, r.amount])
    } else if (activeType === 'method') {
      tableRows = methods.map((m) => {
        const matching = paid.filter((t) => t.method === m)
        return {
          id: m,
          method: m,
          count: matching.length,
          amount: matching.reduce((n, t) => n + t.total, 0),
        }
      })
      tableColumns = [
        ['Payment method', 'method'],
        ['Transactions', 'count'],
        ['Total collected', (r) => money(r.amount)],
      ]
      exportColumns = ['Payment method', 'Transactions', 'Total collected (RWF)']
      exportRows = tableRows.map((r) => [r.method, r.count, r.amount])
    } else {
      tableRows = paid
      tableColumns = [
        ['Reference', 'id'],
        ['Order', 'order'],
        ['Customer', 'name'],
        ['Method', 'method'],
        ['Date', (t) => dateText(t.date)],
        ['Amount', (t) => money(t.total)],
      ]
      exportColumns = ['Reference', 'Order', 'Customer', 'Method', 'Date', 'Amount (RWF)']
      exportRows = tableRows.map((t) => [t.id, t.order, t.name, t.method, t.date, t.total])
    }
  } else if (report === 'inventory') {
    const catalogRows = products.map((p) => ({ ...p, status: stockStatus(p) }))
    const lotRows = state.batches
      .filter((b) => b.qty > 0)
      .map((b) => ({
        ...b,
        productName: products.find((p) => p.id === b.product)?.name || b.product,
        status: expiryStatus(b),
      }))
    stats = [
      ['Total products', catalogRows.length],
      ['In stock', catalogRows.filter((p) => p.stock > p.minimum).length],
      ['Low / Out of stock', catalogRows.filter((p) => p.stock <= p.minimum).length],
      ['Expiring / Expired lots', lotRows.filter((b) => b.status !== 'In stock').length],
    ]
    note = 'Available stock counts exclude expired batches.'

    if (activeType === 'stock' || activeType === 'low') {
      tableRows =
        activeType === 'low' ? catalogRows.filter((p) => p.stock <= p.minimum) : catalogRows
      tableColumns = [
        ['SKU', 'sku'],
        ['Product', 'name'],
        ['Category', (p) => p.categoryName || 'Uncategorized'],
        ['Price', (p) => money(p.price)],
        ['Cost', (p) => money(p.cost)],
        ['Stock', 'stock'],
        ['Minimum', 'minimum'],
        statusColumn,
      ]
      exportColumns = [
        'SKU',
        'Product',
        'Category',
        'Price (RWF)',
        'Cost (RWF)',
        'Stock',
        'Minimum',
        'Status',
      ]
      exportRows = tableRows.map((p) => [
        p.sku,
        p.name,
        p.categoryName || 'Uncategorized',
        p.price,
        p.cost,
        p.stock,
        p.minimum,
        p.status,
      ])
    } else {
      tableRows = lotRows.filter((b) => b.status !== 'In stock')
      tableColumns = [
        ['Batch', 'id'],
        ['Product', 'productName'],
        ['Units', 'qty'],
        ['Received', (b) => dateText(b.received)],
        ['Expires', (b) => dateText(b.expires)],
        statusColumn,
      ]
      exportColumns = ['Batch', 'Product', 'Units', 'Received', 'Expires', 'Status']
      exportRows = tableRows.map((b) => [b.id, b.productName, b.qty, b.received, b.expires, b.status])
    }
  } else if (report === 'orders') {
    const orders = state.orders
      .filter(inRange)
      .map((o) => ({
        ...o,
        payment: state.transactions.find((t) => t.order === o.id)?.status || 'Pending',
      }))
    stats = [
      ['Total orders', orders.length],
      ['Confirmed / Active', orders.filter((o) => !['Pending', 'Cancelled', 'Delivered'].includes(o.status)).length],
      ['Delivered', orders.filter((o) => o.status === 'Delivered').length],
      ['Issues / Cancelled', orders.filter((o) => ['Not delivered', 'Cancelled'].includes(o.status)).length],
    ]
    note = 'Shows order fulfillment, assigned moto numbers, and payment verification status.'

    if (activeType === 'dispatch') {
      tableRows = orders.filter((o) => o.delivery === 'Delivery')
      tableColumns = [
        ['Order', 'id'],
        ['Date', (o) => dateText(o.date)],
        ['Customer', 'name'],
        ['Address', (o) => formatAddress(o)],
        ['Moto #', (o) => o.motoNumber || 'Unassigned'],
        ['Rider phone', (o) => o.riderPhone || '—'],
        statusColumn,
      ]
      exportColumns = ['Order', 'Date', 'Customer', 'Address', 'Moto #', 'Rider phone', 'Status']
      exportRows = tableRows.map((o) => [
        o.id,
        o.date,
        o.name,
        formatAddress(o),
        o.motoNumber || 'Unassigned',
        o.riderPhone || '',
        o.status,
      ])
    } else {
      tableRows =
        activeType === 'issues'
          ? orders.filter((o) => ['Pending', 'Not delivered'].includes(o.status))
          : orders
      tableColumns = [
        ['Order', 'id'],
        ['Date', (o) => dateText(o.date)],
        ['Customer', 'name'],
        ['Delivery', 'delivery'],
        ['Moto #', (o) => o.motoNumber || '—'],
        ['Payment', 'payment'],
        statusColumn,
        ['Total', (o) => money(o.total)],
      ]
      exportColumns = ['Order', 'Date', 'Customer', 'Delivery', 'Moto #', 'Payment', 'Status', 'Total (RWF)']
      exportRows = tableRows.map((o) => [
        o.id,
        o.date,
        o.name,
        o.delivery,
        o.motoNumber || '',
        o.payment,
        o.status,
        o.total,
      ])
    }
  } else if (report === 'supply') {
    tableRows = state.suppliers.map((s) => ({
      ...s,
      place: formatAddress(s) || s.location || '—',
      productCount: products.filter((p) => p.supplier === s.id).length,
    }))
    stats = [
      ['Total suppliers', tableRows.length],
      ['Products supplied', products.filter((p) => p.supplier).length],
      ['Districts covered', new Set(tableRows.map((s) => s.district || s.location).filter(Boolean)).size],
      ['Active stock batches', state.batches.filter((b) => b.qty > 0).length],
    ]
    note = 'Registered farm & wholesale suppliers with Rwanda location details.'
    tableColumns = [
      ['Supplier', 'name'],
      ['Phone', 'phone'],
      ['Location (Rwanda)', 'place'],
      ['Products', 'productCount'],
    ]
    exportColumns = ['Supplier', 'Phone', 'Location', 'Products supplied']
    exportRows = tableRows.map((s) => [s.name, s.phone, s.place, s.productCount])
  } else if (report === 'customers') {
    const scopedOrders = state.orders.filter(inRange)
    const grouped = new Map()
    for (const c of state.customers) {
      grouped.set(c.id, { id: c.id, name: c.name, email: c.email || '—', phone: c.phone || '—', orders: 0, spent: 0 })
    }
    for (const o of scopedOrders) {
      const key = o.customer || o.email || o.phone || o.id
      const current = grouped.get(key) || {
        id: key,
        name: o.name,
        email: o.email || '—',
        phone: o.phone || '—',
        orders: 0,
        spent: 0,
      }
      current.orders += 1
      if (o.status === 'Delivered') current.spent += o.total
      grouped.set(key, current)
    }
    tableRows = [...grouped.values()].sort((a, b) => b.spent - a.spent || b.orders - a.orders)
    stats = [
      ['Customers', tableRows.length],
      ['Orders in range', scopedOrders.length],
      ['Delivered orders', scopedOrders.filter((o) => o.status === 'Delivered').length],
      ['Delivered value', money(tableRows.reduce((n, r) => n + r.spent, 0))],
    ]
    note = 'Customer order counts and delivered order spend within the selected date range.'
    tableColumns = [
      ['Customer', 'name'],
      ['Email', 'email'],
      ['Phone', 'phone'],
      ['Orders', 'orders'],
      ['Delivered spend', (r) => money(r.spent)],
    ]
    exportColumns = ['Customer', 'Email', 'Phone', 'Orders', 'Delivered spend (RWF)']
    exportRows = tableRows.map((r) => [r.name, r.email, r.phone, r.orders, r.spent])
  }

  const filename = `tumafresh-${report}-${activeType}`
  const subtitle =
    def.types[activeType] +
    (def.hasDateFilter && (from || to) ? ` · ${from || 'Start'} to ${to || 'Today'}` : '')

  async function runExport(format) {
    if (!exportRows.length) return toast.error('No records available to export.')
    setExporting(format)
    try {
      if (format === 'pdf') {
        exportReportPdf({
          filename,
          title: def.label,
          subtitle,
          stats,
          columns: exportColumns,
          rows: exportRows,
        })
        toast.success('PDF report downloaded')
      } else if (format === 'excel') {
        await exportReportExcel({
          filename,
          title: def.label,
          subtitle,
          columns: exportColumns,
          rows: exportRows,
        })
        toast.success('Excel report downloaded')
      } else {
        downloadCsv(filename, exportColumns, exportRows)
        toast.success('CSV report downloaded')
      }
    } catch {
      toast.error('Unable to export report.')
    } finally {
      setExporting('')
    }
  }

  return (
    <div className="stack">
      <div className="admin-filters">
        <Field label="Select report">
          <Select
            aria-label="Select report"
            value={report}
            options={Object.entries(reportDefinitions).map(([id, item]) => ({
              id,
              name: item.label,
            }))}
            onChange={(e) => handleReportChange(e.target.value)}
          />
        </Field>
        <Field label="Report type">
          <Select
            aria-label="Report type"
            value={activeType}
            options={typeOptions}
            onChange={(e) => setReportType(e.target.value)}
          />
        </Field>
        {def.hasDateFilter && <Dates {...{ from, to, setFrom, setTo }} />}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={!!exporting}
            onClick={() => runExport('pdf')}
          >
            <Icon icon={faFilePdf} /> {exporting === 'pdf' ? 'Exporting…' : 'Export PDF'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!!exporting}
            onClick={() => runExport('excel')}
          >
            <Icon icon={faFileExcel} /> {exporting === 'excel' ? 'Exporting…' : 'Export Excel'}
          </Button>
          <Button type="button" variant="outline" disabled={!!exporting} onClick={() => runExport('csv')}>
            Export CSV
          </Button>
        </div>
      </div>

      <div className="stats">
        {stats.map(([label, value]) => (
          <Stat key={label} title={label} value={value} />
        ))}
      </div>

      <p>{note}</p>

      <Table key={report + activeType + from + to} rows={tableRows} columns={tableColumns} />
    </div>
  )
}
