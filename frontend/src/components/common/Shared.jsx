import { Link } from 'react-router-dom'
import { FontAwesomeIcon as Icon } from '@fortawesome/react-fontawesome'
import {
  faArrowRight,
  faChevronRight,
  faChevronLeft,
  faMagnifyingGlass,
  faBasketShopping,
} from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/button'
import { lazy, Suspense } from 'react'
import { Input } from '@/components/ui/input'
export { Icon, Button, Input, Modal }
const Dialog = lazy(() => import('@/components/ui/dialog').then((m) => ({ default: m.Modal })))
function Modal(props) {
  if (!props.open) return null
  return (
    <Suspense fallback={null}>
      <Dialog {...props} />
    </Suspense>
  )
}
export function Logo() {
  return (
    <Link to="/" className="logo">
      <img src="/mark.svg" alt="" />
      <span>
        Tuma<span className="text-primary">Fresh</span>
      </span>
    </Link>
  )
}
export function Field({ label, error, children, className = '', ...props }) {
  return (
    <label className={'grid gap-1.5 text-sm font-medium min-w-0 ' + className}>
      {label}
      {children ?? <Input {...props} />}
      {error && (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      )}
    </label>
  )
}
export function Select({ options, placeholder, ...props }) {
  return (
    <select className="field" {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.id ?? o} value={o.id ?? o}>
          {o.name ?? o}
        </option>
      ))}
    </select>
  )
}
export function Search({ placeholder = 'Search', ...props }) {
  return (
    <div className="search">
      <Icon icon={faMagnifyingGlass} />
      <Input type="search" aria-label={placeholder} placeholder={placeholder} {...props} />
    </div>
  )
}
export function More({ to, children = 'View all' }) {
  return (
    <Link className="more" to={to}>
      {children} <Icon icon={faArrowRight} />
    </Link>
  )
}
export function Status({ children }) {
  let color = ['Cancelled', 'Failed', 'Expired', 'Out of stock', 'Archived', 'Not delivered'].includes(children)
    ? 'bg-red-50 text-red-800 border border-red-200'
    : ['Low stock', 'Pending', 'Order placed', 'Expiring soon'].includes(children)
      ? 'bg-amber-50 text-amber-900 border border-amber-200'
      : children === 'Order confirmed'
        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-semibold'
        : 'bg-accent text-primary'
  return (
    <span className={'rounded px-2 py-1 text-xs font-medium whitespace-nowrap ' + color}>
      {children}
    </span>
  )
}
export function Pager({ count, page, onChange }) {
  if (count < 2) return null
  return (
    <nav aria-label="Pagination" className="flex gap-2 justify-center mt-6 items-center">
      <Button
        variant="outline"
        size="icon"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <Icon icon={faChevronLeft} />
      </Button>
      <span className="text-sm mx-2">
        Page {page} of {count}
      </span>
      <Button
        variant="outline"
        size="icon"
        aria-label="Next page"
        disabled={page >= count}
        onClick={() => onChange(page + 1)}
      >
        <Icon icon={faChevronRight} />
      </Button>
    </nav>
  )
}
export function Empty({ title = 'No results found', children }) {
  return (
    <div className="panel text-center py-12 col-span-full">
      <Icon icon={faBasketShopping} className="text-primary text-3xl mb-4" />
      <h3 className="mb-3">{title}</h3>
      {children}
    </div>
  )
}
export function Failure({ title = 'Page unavailable' }) {
  return (
    <main className="wrap py-16">
      <Empty title={title}>
        <a href="/" className="more">
          Return home
        </a>
      </Empty>
    </main>
  )
}
export function Skeleton() {
  return (
    <div role="status" aria-label="Loading" className="wrap py-10 grid gap-4">
      <div className="w-1/2 h-10 bg-muted rounded" />
      <div className="h-72 bg-muted rounded" />
    </div>
  )
}
export function Crumbs({ items }) {
  return (
    <nav aria-label="Breadcrumbs" className="crumbs">
      {items.map(([label, url]) =>
        url ? (
          <Link key={label} to={url}>
            {label}
          </Link>
        ) : (
          <span key={label}>{label}</span>
        ),
      )}
    </nav>
  )
}
export function Confirm({ title, onConfirm, onClose, children }) {
  return (
    <Modal title={title} open={title} onClose={onClose}>
      {children}
      <div className="flex justify-end gap-3 mt-6">
        <Button variant="outline" onClick={onClose}>
          Go back
        </Button>
        <Button variant="destructive" onClick={onConfirm}>
          Confirm
        </Button>
      </div>
    </Modal>
  )
}
