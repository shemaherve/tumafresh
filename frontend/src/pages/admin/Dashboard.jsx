import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { Link } from 'react-router-dom'
import { useShop, useCatalog } from '@/stores/shop'
import { transactionsFor, stages } from '@/services/orderService'
import { expiryStatus } from '@/services/productService'
import { day, money } from '@/utils/format'
import { Table, Stat, ProductName, statusColumn } from '@/components/admin/Shared'
import { More } from '@/components/common/Shared'
const sum = (rows) => rows.reduce((a, t) => a + t.total, 0)
function Chart({ data, orders = false }) {
  const ChartType = orders ? BarChart : AreaChart
  return (
    <section className="panel">
      <h3>{orders ? 'Order trend' : 'Revenue (RWF)'}</h3>
      <p className="text-sm mb-5">Last 7 days</p>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <ChartType data={data} margin={{ top: 6, right: 14, left: 0 }}>
            <CartesianGrid strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} fontSize={11} />
            <YAxis
              fontSize={11}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={48}
              tickFormatter={(n) => (n >= 1000 ? n / 1000 + 'k' : n)}
            />
            <Tooltip formatter={(n) => (orders ? n : money(n))} />
            {orders ? (
              <Bar
                isAnimationActive={false}
                dataKey="Orders"
                fill="var(--color-secondary)"
                barSize={24}
                radius={[4, 4, 0, 0]}
              />
            ) : (
              <Area
                dataKey="Revenue"
                isAnimationActive={false}
                type="monotone"
                strokeWidth={3}
                stroke="var(--color-primary)"
                fill="var(--color-accent)"
              />
            )}
          </ChartType>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
export default function Dashboard() {
  const state = useShop(),
    products = useCatalog()
  const { orders, batches, customers, categories } = state
  const clerk = state.authUser.role === 'CLERK'
  const tx = transactionsFor(state),
    paid = tx.filter((t) => t.status === 'Successful')
  const low = products.filter((p) => p.stock <= p.minimum),
    due = batches.filter((b) => b.qty && expiryStatus(b) === 'Expiring soon')
  const stats = [
    ['Total revenue', money(sum(paid)), 'transactions'],
    ['Total orders', orders.length, 'orders'],
    ['Total customers', customers.length, 'customers'],
    ['Total products', products.length, 'products'],
    ['Pending orders', orders.filter((o) => o.status === stages[0]).length, 'orders'],
    ['Low-stock products', low.length, 'low-stock'],
    ['Expiring products', new Set(due.map((b) => b.product)).size, 'expiring'],
    [
      'Completed deliveries',
      orders.filter((o) => o.status === 'Delivered' && o.delivery === 'Delivery').length,
      'delivery',
    ],
  ]
  const data = Array.from({ length: 7 }, (_, i) => {
    const date = day(i - 6)
    return {
      label: date.slice(5),
      Revenue: sum(paid.filter((t) => t.date === date)),
      Orders: orders.filter((o) => o.date === date).length,
    }
  })
  const paidItems = paid.flatMap((t) => t.items)
  const sales = categories
    .map((c) => ({
      ...c,
      amount: paidItems.filter((p) => p.category === c.id).reduce((n, p) => n + p.price * p.qty, 0),
    }))
    .sort((a, b) => b.amount - a.amount)
  const best = products
    .map((p) => ({ ...p, qty: paidItems.filter((i) => i.id === p.id).reduce((n, i) => n + i.qty, 0) }))
    .filter((p) => p.qty > 0)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5)
  return (
    <div className="stack">
      <div className="stats">
        {stats.map(([title, value, url]) => {
          const restricted = clerk && ['customers', 'transactions'].includes(url)
          return restricted ? (
            <Stat key={title} title={title} value={value} />
          ) : (
            <Link key={title} to={'/admin/' + url}>
              <Stat title={title} value={value} />
            </Link>
          )
        })}
      </div>
      <div className="dashboard-grid">
        <Chart data={data} />
        <Chart data={data} orders />
        {[
          [orders, 'orders'],
          ...(clerk ? [] : [[tx, 'transactions']]),
        ].map(([rows, type]) => (
          <section key={type} className="panel stack">
            <div className="between">
              <h3>Recent {type}</h3>
              <More to={'/admin/' + type} />
            </div>
            <Table
              rows={rows.slice(0, 5)}
              columns={[
                [
                  'Reference',
                  (o) => (
                    <Link className="more" to={'/admin/' + type + '?view=' + o.id}>
                      {o.id}
                    </Link>
                  ),
                ],
                ['Amount', (o) => money(o.total)],
                statusColumn,
              ]}
            />
          </section>
        ))}
        <section className="panel stack">
          <h3>Sales by category</h3>
          {sales.map((c) => (
            <div key={c.id}>
              <div className="between text-sm">
                <span>{c.name}</span>
                <b>{money(c.amount)}</b>
              </div>
              <div className="h-1.5 mt-1.5 rounded bg-muted">
                <div
                  className="bg-primary rounded h-full"
                  style={{ width: (100 * c.amount) / (sales[0].amount || 1) + '%' }}
                />
              </div>
            </div>
          ))}
        </section>
        <section className="panel stack">
          <h3>Best-selling products</h3>
          <Table
            rows={best}
            columns={[
              ['Product', (p) => <ProductName product={p} />],
              ['Units sold', 'qty'],
            ]}
          />
        </section>
      </div>
      <section className="panel stack">
        <div className="between">
          <h3>Inventory alerts</h3>
          <More to="/admin/inventory">Manage stock</More>
        </div>
        <Table
          rows={[
            ...low.map((p) => ({
              id: p.id,
              name: p.name,
              qty: p.stock,
              status: p.stock ? 'Low stock' : 'Out of stock',
            })),
            ...batches
              .filter((b) => b.qty && expiryStatus(b) !== 'In stock')
              .map((b) => ({
                ...b,
                name: products.find((p) => p.id === b.product)?.name,
                status: expiryStatus(b),
              })),
          ]}
          columns={[['Product', 'name'], ['Units', 'qty'], statusColumn]}
        />
      </section>
    </div>
  )
}
