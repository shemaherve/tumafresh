import { Link, NavLink, useParams, useNavigate } from 'react-router-dom'
import { lazy, useEffect, useState } from 'react'
import { Dialog } from 'radix-ui'
import {
  faBars,
  faMagnifyingGlass,
  faBell,
  faChartLine,
  faBoxesStacked,
  faAppleWhole,
  faList,
  faReceipt,
  faPeopleGroup,
  faArrowDown,
  faArrowUp,
  faTriangleExclamation,
  faCalendarDays,
  faTruck,
  faCreditCard,
  faWallet,
  faChartColumn,
  faUsers,
  faUserShield,
  faGear,
  faChevronDown,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import { Logo, Icon, Crumbs, Search, Modal, Empty, Button, Failure } from '@/components/common/Shared'
import { matches } from '@/utils/format'
import { useShop } from '@/stores/shop'
import Products from '@/pages/admin/Products'
import Inventory from '@/pages/admin/Inventory'
import { Orders, Transactions, Reports } from '@/pages/admin/Commerce'
import { Directory, Settings } from '@/pages/admin/Directory'
import '@/styles/admin.css'
const Dashboard = lazy(() => import('@/pages/admin/Dashboard'))
const mobileScreen = window.matchMedia('(max-width: 900px)')
const sections = [
  ['Overview', [['', 'Dashboard', faChartLine, Dashboard]]],
  [
    'Commerce',
    [
      ['products', 'Products', faAppleWhole, Products],
      ['categories', 'Categories', faList, Directory],
      ['orders', 'Orders', faReceipt, Orders],
      ['customers', 'Customers', faPeopleGroup, Directory],
    ],
  ],
  [
    'Inventory',
    [
      ['inventory', 'Stock overview', faBoxesStacked, Inventory],
      ['stock-in', 'Stock in', faArrowDown, Inventory],
      ['stock-out', 'Stock out', faArrowUp, Inventory],
      ['low-stock', 'Low-stock alerts', faTriangleExclamation, Inventory],
      ['expiring', 'Expiring products', faCalendarDays, Inventory],
      ['suppliers', 'Suppliers', faTruck, Directory],
    ],
  ],
  [
    'Finance',
    [
      ['transactions', 'Transactions', faCreditCard, Transactions],
      ['payments', 'Payments', faWallet, Transactions],
      ['reports', 'Sales reports', faChartColumn, Reports],
    ],
  ],
  [
    'Administration',
    [
      ['users', 'Users', faUsers, Directory],
      ['roles', 'Roles and permissions', faUserShield, Directory],
      ['settings', 'Settings', faGear, Settings],
    ],
  ],
]
function MobileSidebar({ open, onOpenChange, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger className="admin-toggle" aria-label="Toggle sidebar">
        <Icon icon={faBars} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="admin-drawer-overlay fixed inset-0 z-40 bg-foreground/35" />
        <Dialog.Content className="sidebar admin-drawer" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Administration menu</Dialog.Title>
          <div className="between">
            <Logo />
            <Dialog.Close
              className="size-10 rounded-md text-lg hover:bg-muted"
              aria-label="Close sidebar"
            >
              <Icon icon={faXmark} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default function AdminLayout() {
  const { module = '' } = useParams(),
    navigate = useNavigate()
  const state = useShop(),
    { session, users, roles, notifications, patch } = state
  const user = users.find((u) => u.id === session) || users.find((u) => u.id === 'AD-1')
  const [collapsed, collapse] = useState(false),
    [mobile, setMobile] = useState(mobileScreen.matches),
    [sidebarOpen, setSidebarOpen] = useState(false),
    [dialog, open] = useState(''),
    [query, setQuery] = useState('')
  useEffect(() => {
    function changeLayout(event) {
      setMobile(event.matches)
      setSidebarOpen(false)
    }
    mobileScreen.addEventListener('change', changeLayout)
    return () => mobileScreen.removeEventListener('change', changeLayout)
  }, [])
  const allowed = sections.filter(
    ([group]) =>
      group === 'Overview' || roles.find((r) => r.id === user.role)?.permissions.includes(group),
  )
  const pages = allowed.flatMap(([, links]) => links),
    route = pages.find(([path]) => path === module)
  const close = () => {
    open('')
    setQuery('')
  }
  const sidebar = (
    <nav className="side-nav" aria-label="Administration">
      {allowed.map(([title, links]) => (
        <div key={title}>
          <h3>{title}</h3>
          {links.map(([path, name, icon]) => (
            <NavLink
              key={path}
              title={name}
              aria-label={name}
              end
              to={'/admin' + (path ? '/' + path : '')}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon icon={icon} />
              <span>{name}</span>
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  )
  const results = pages
    .flatMap(([key, name]) => {
      const entries = [{ url: '/admin/' + key, text: name }]
      if (['products', 'orders', 'customers', 'suppliers', 'transactions'].includes(key)) {
        for (const row of state[key])
          entries.push({
            url: '/admin/' + key + '?view=' + row.id,
            text: name + ' · ' + (row.name || row.order) + ' · ' + (row.sku || row.id),
          })
      }
      return entries
    })
    .filter((r) => matches(query, r.text))
    .slice(0, 10)
  const Screen = route?.[3]
  return (
    <div className={'admin ' + (collapsed ? 'collapsed' : '')}>
      {!mobile && (
        <aside className="sidebar" id="admin-sidebar">
          <Logo />
          {sidebar}
        </aside>
      )}
      <div className="admin-main">
        <div className="admin-header">
          {mobile ? (
            <MobileSidebar
              open={sidebarOpen}
              onOpenChange={(next) => {
                if (next) close()
                setSidebarOpen(next)
              }}
            >
              {sidebar}
            </MobileSidebar>
          ) : (
            <button
              className="admin-toggle"
              aria-label="Toggle sidebar"
              aria-controls="admin-sidebar"
              aria-expanded={!collapsed}
              onClick={() => collapse(!collapsed)}
            >
              <Icon icon={faBars} />
            </button>
          )}
          <button
            className="search text-left field text-dim pl-10!"
            onClick={() => open('Search')}
            aria-label="Search dashboard"
          >
            <Icon icon={faMagnifyingGlass} />
            Search<span className="hidden sm:inline"> dashboard</span>
          </button>
          <button
            aria-label="Notifications"
            className="relative ml-auto text-xl"
            onClick={() => open('Notifications')}
          >
            <Icon icon={faBell} />
            {notifications.length > 0 && (
              <span className="absolute top-0 right-0 size-2 bg-secondary rounded-full" />
            )}
          </button>
          <div className="relative">
            <button
              className="flex gap-2 items-center"
              onClick={() => open(dialog === 'profile' ? '' : 'profile')}
              aria-expanded={dialog === 'profile'}
              aria-label="Administrator profile"
            >
              <b className="avatar">
                {user.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)}
              </b>
              <span className="hidden sm:block">{user.name}</span>
              <Icon icon={faChevronDown} />
            </button>
            {dialog === 'profile' && (
              <div className="dropdown right-0 left-auto!">
                <small className="block p-2">{user.email}</small>
                <Link to="/">Storefront</Link>
                <Link to="/login">Switch demo account</Link>
                <button
                  className="p-2"
                  onClick={() => {
                    patch({ session: null })
                    navigate('/login')
                  }}
                >
                  Sign out
                </button>
                <button aria-label="Close profile" onClick={close}>
                  <Icon icon={faXmark} />
                </button>
              </div>
            )}
          </div>
        </div>
        <main className="admin-content">
          <Crumbs
            items={[
              [session === user.id ? 'Administration' : 'Demo administration', '/admin'],
              [route?.[1] || 'Unavailable'],
            ]}
          />
          <h1>{route?.[1]}</h1>
          {Screen ? (
            <Screen key={module} module={module} />
          ) : (
            <Failure title="Module unavailable for this role" />
          )}
        </main>
      </div>
      <Modal title={dialog} open={dialog === 'Notifications' || dialog === 'Search'} onClose={close}>
        {dialog === 'Search' ? (
          <div className="stack">
            <Search
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, customers, orders…"
            />
            {results.length ? (
              results.map((r) => (
                <Link key={r.url} onClick={close} className="hover:text-primary" to={r.url}>
                  {r.text}
                </Link>
              ))
            ) : (
              <Empty />
            )}
          </div>
        ) : (
          <div className="stack">
            {notifications.length ? (
              <>
                {notifications.map((n) => (
                  <Link key={n.id} onClick={close} to={'/admin/orders?view=' + n.id}>
                    {n.message} · {n.id}
                  </Link>
                ))}
                <Button
                  onClick={() => {
                    patch({ notifications: [] })
                    close()
                  }}
                >
                  Mark all read
                </Button>
              </>
            ) : (
              <Empty title="No new notifications" />
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
