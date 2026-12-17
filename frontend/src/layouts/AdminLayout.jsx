import { Link, NavLink, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect, useState } from 'react'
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
  faMotorcycle,
  faCreditCard,
  faWallet,
  faChartColumn,
  faUsers,
  faUserShield,
  faUserGear,
  faGear,
  faChevronDown,
  faChevronRight,
  faXmark,
} from '@fortawesome/free-solid-svg-icons'
import {
  Logo,
  Icon,
  Crumbs,
  Search,
  Modal,
  Empty,
  Button,
  Failure,
  Skeleton,
} from '@/components/common/Shared'
import { matches } from '@/utils/format'
import { useShop, useAdminUser } from '@/stores/shop'
const Products = lazy(() => import('@/pages/admin/Products'))
const Inventory = lazy(() => import('@/pages/admin/Inventory'))
const commerce = (name) =>
  lazy(() => import('@/pages/admin/Commerce').then((m) => ({ default: m[name] })))
const Orders = commerce('Orders')
const Transactions = commerce('Transactions')
const Reports = lazy(() => import('@/pages/admin/Reports'))
const Delivery = lazy(() => import('@/pages/admin/Delivery'))
const Supply = lazy(() => import('@/pages/admin/Supply'))
const Users = lazy(() => import('@/pages/admin/Users'))
const AdminProfile = lazy(() => import('@/pages/admin/Profile'))
import { Directory, Settings } from '@/pages/admin/Directory'
import '@/styles/admin.css'
const Dashboard = lazy(() => import('@/pages/admin/Dashboard'))
const mobileScreen = window.matchMedia('(max-width: 900px)')
const sections = [
  [
    'Overview',
    faChartLine,
    [
      ['', 'Dashboard', faChartLine, Dashboard, 'Overview'],
      ['reports', 'Sales reports', faChartColumn, Reports, 'Finance'],
    ],
  ],
  [
    'Catalog',
    faAppleWhole,
    [
      ['products', 'Products', faAppleWhole, Products, 'Commerce'],
      ['categories', 'Categories', faList, Directory, 'Commerce'],
    ],
  ],
  [
    'Orders & Delivery',
    faReceipt,
    [
      ['orders', 'Orders', faReceipt, Orders, 'Commerce'],
      ['delivery', 'Delivery & Moto', faMotorcycle, Delivery, 'Commerce'],
    ],
  ],
  [
    'Inventory',
    faBoxesStacked,
    [
      ['inventory', 'Stock overview', faBoxesStacked, Inventory, 'Inventory'],
      ['stock-in', 'Stock in', faArrowDown, Inventory, 'Inventory'],
      ['stock-out', 'Stock out', faArrowUp, Inventory, 'Inventory'],
    ],
  ],
  [
    'Supply & Alerts',
    faTruck,
    [
      ['supply', 'Supply & Suppliers', faTruck, Supply, 'Inventory'],
      ['low-stock', 'Low-stock alerts', faTriangleExclamation, Inventory, 'Inventory'],
      ['expiring', 'Expiring products', faCalendarDays, Inventory, 'Inventory'],
    ],
  ],
  [
    'Finance',
    faWallet,
    [
      ['transactions', 'Transactions', faCreditCard, Transactions, 'Finance'],
      ['payments', 'Payments', faWallet, Transactions, 'Finance'],
    ],
  ],
  [
    'Users & Access',
    faUsers,
    [
      ['customers', 'Customers', faPeopleGroup, Users, 'Administration'],
      ['users', 'Registered users', faUsers, Users, 'Administration'],
      ['roles', 'Roles & permissions', faUserShield, Users, 'Administration'],
    ],
  ],
  [
    'Profile',
    faUserGear,
    [
      ['profile', 'My profile', faUserGear, AdminProfile, 'Profile'],
      ['settings', 'Store settings', faGear, Settings, 'Administration'],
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
    navigate = useNavigate(),
    location = useLocation()
  const state = useShop(),
    { notifications, patch, authReady, clearAuth } = state
  const user = useAdminUser()
  const [collapsed, collapse] = useState(false),
    [mobile, setMobile] = useState(mobileScreen.matches),
    [sidebarOpen, setSidebarOpen] = useState(false),
    [dialog, open] = useState(''),
    [query, setQuery] = useState(''),
    [openGroups, setOpenGroups] = useState({})
  useEffect(() => {
    function changeLayout(event) {
      setMobile(event.matches)
      setSidebarOpen(false)
    }
    mobileScreen.addEventListener('change', changeLayout)
    return () => mobileScreen.removeEventListener('change', changeLayout)
  }, [])
  useEffect(() => {
    if (dialog !== 'Search') return
    patch({ adminSearch: true })
    return () => patch({ adminSearch: false })
  }, [dialog, patch])
  if (!authReady) return <Skeleton />
  if (!user)
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  const userPermissions =
    user.role === 'manager'
      ? ['Commerce', 'Inventory', 'Finance', 'Administration']
      : ['Commerce', 'Inventory']
  const allowed = sections
    .map(([title, icon, links]) => [
      title,
      icon,
      links.filter(
        ([, , , , perm]) => perm === 'Overview' || perm === 'Profile' || userPermissions.includes(perm),
      ),
    ])
    .filter(([, , links]) => links.length > 0)
  const pages = allowed.flatMap(([, , links]) => links),
    route =
      pages.find(([path]) => path === module) ||
      (module === 'suppliers' ? pages.find(([path]) => path === 'supply') : undefined)
  const close = () => {
    open('')
    setQuery('')
  }
  const toggleGroup = (title, expanded) => {
    if (collapsed && !mobile) {
      collapse(false)
      setOpenGroups((prev) => ({ ...prev, [title]: true }))
      return
    }
    setOpenGroups((prev) => ({ ...prev, [title]: !expanded }))
  }
  const sidebar = (
    <nav className="side-nav" aria-label="Administration">
      {allowed.map(([title, groupIcon, links]) => {
        const hasActive = links.some(([path]) => path === module)
        const expanded = openGroups[title] ?? (hasActive || !mobile)
        return (
          <div key={title} className="side-nav-group">
            <button
              type="button"
              className={'side-nav-trigger ' + (hasActive ? 'has-active' : '')}
              aria-expanded={expanded}
              title={title}
              onClick={() => toggleGroup(title, expanded)}
            >
              <Icon icon={groupIcon} />
              <span>{title}</span>
              <Icon icon={expanded ? faChevronDown : faChevronRight} className="side-nav-chevron" />
            </button>
            {expanded && (
              <div className="side-subnav">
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
            )}
          </div>
        )
      })}
    </nav>
  )
  const searchReady =
    state.catalogScope === 'admin' &&
    state.catalogReady &&
    state.orderScope === 'admin' &&
    state.ordersReady
  const searchError =
    (state.catalogScope === 'admin' && state.catalogError) ||
    (state.orderScope === 'admin' && state.orderError)
  const results =
    dialog === 'Search' && searchReady
      ? pages
          .flatMap(([key, name]) => {
            const entries = [{ url: '/admin/' + key, text: name }]
            const dataKey = key === 'supply' ? 'suppliers' : key
            if (['products', 'orders', 'customers', 'suppliers', 'transactions'].includes(dataKey)) {
              for (const row of state[dataKey])
                entries.push({
                  url: '/admin/' + key + '?view=' + row.id,
                  text: name + ' · ' + (row.name || row.order) + ' · ' + (row.sku || row.id),
                })
            }
            return entries
          })
          .filter((r) => matches(query, r.text))
          .slice(0, 10)
      : []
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
              {user.photo ? (
                <img src={user.photo} alt={user.name} className="avatar object-cover" />
              ) : (
                <b className="avatar">
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </b>
              )}
              <span className="hidden sm:block">{user.name}</span>
              <Icon icon={faChevronDown} />
            </button>
            {dialog === 'profile' && (
              <div className="dropdown right-0 left-auto!">
                <small className="block p-2">{user.email}</small>
                <Link to="/admin/profile" onClick={close}>
                  My profile
                </Link>
                <Link to="/" onClick={close}>
                  Storefront
                </Link>
                <Link to="/login" onClick={close}>
                  Switch account
                </Link>
                <button
                  className="p-2"
                  onClick={async () => {
                    await clearAuth()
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
          <Crumbs items={[['Administration', '/admin'], [route?.[1] || 'Unavailable']]} />
          <h1>{route?.[1]}</h1>
          {Screen ? (
            <Suspense fallback={<Skeleton />}>
              <Screen key={module} module={module} />
            </Suspense>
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
            {searchError ? (
              <p role="alert">{searchError}</p>
            ) : !searchReady ? (
              <p role="status">Loading search results…</p>
            ) : results.length ? (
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
            {state.orderError ? (
              <p role="alert">{state.orderError}</p>
            ) : !state.ordersReady ? (
              <p role="status">Loading notifications…</p>
            ) : notifications.length ? (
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
