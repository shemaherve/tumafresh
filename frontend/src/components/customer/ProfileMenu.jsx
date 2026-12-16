import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { faClipboard, faUser } from '@fortawesome/free-regular-svg-icons'
import { faGear, faTicket, faArrowRightFromBracket } from '@fortawesome/free-solid-svg-icons'
import { Icon } from '@/components/common/Shared'
import { useCustomer, useShop } from '@/stores/shop'

const shortcuts = [
  ['My Orders', '/account/orders', faClipboard],
  ['Profile', '/account/profile', faUser],
  ['Settings', '/account/settings', faGear],
  ['Coupons', '/account/coupons', faTicket],
]

export default function ProfileMenu({ onOpen }) {
  const customer = useCustomer()
  const { session, users, patch } = useShop()
  const admin = users.find((user) => user.id === session)
  const member = customer || admin
  const navigate = useNavigate()
  const background = useLocation()
  const container = useRef(null)
  const trigger = useRef(null)
  const [mode, setMode] = useState('closed')
  const open = mode !== 'closed'

  function show(source) {
    onOpen()
    setMode(source)
  }

  function close() {
    setMode('closed')
  }
  useEffect(() => {
    if (!open) return
    function dismiss(event) {
      if (!container.current.contains(event.target)) close()
    }
    function escape(event) {
      if (event.key !== 'Escape') return
      if (container.current.contains(document.activeElement)) trigger.current.focus()
      close()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div
      className="profile-menu"
      ref={container}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !open) show('hover')
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !event.currentTarget.querySelector('nav:focus-within')) {
          close()
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close()
      }}
    >
      <button
        className="profile-trigger"
        ref={trigger}
        aria-label="Account"
        aria-expanded={open}
        aria-controls={open ? 'account-shortcuts' : undefined}
        onClick={() => (mode === 'activated' ? close() : show('activated'))}
      >
        <Icon icon={faUser} />
      </button>
      {open && (
        <div className="profile-popover">
          <nav id="account-shortcuts" aria-label="Account shortcuts" onClick={close}>
            <div className="profile-intro">
              {member ? (
                <Link to={admin ? '/admin' : '/account'} className="grid gap-1">
                  <strong>{member.name}</strong>
                  <span className="text-sm text-primary">
                    {admin ? 'Admin dashboard' : 'Account overview'}
                  </span>
                </Link>
              ) : (
                <>
                  <Link className="profile-signin" to="/login" state={{ background }}>
                    Sign in
                  </Link>
                  <Link className="profile-register" to="/register" state={{ background }}>
                    Sign up
                  </Link>
                </>
              )}
            </div>
            {shortcuts.map(([label, to, icon]) => (
              <NavLink
                key={to}
                to={member ? to : '/login'}
                state={member ? undefined : { background, from: to }}
                className="profile-item"
              >
                <Icon icon={icon} /> {label}
              </NavLink>
            ))}
            {member && (
              <button
                className="profile-item"
                onClick={() => {
                  patch({ session: null })
                  navigate('/')
                }}
              >
                <Icon icon={faArrowRightFromBracket} /> Sign out
              </button>
            )}
          </nav>
        </div>
      )}
    </div>
  )
}
