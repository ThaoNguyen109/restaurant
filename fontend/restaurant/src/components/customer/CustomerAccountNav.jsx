import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  isCustomerLoggedIn,
  getFullName,
  getUsername,
  logout,
} from '../../utils/auth'
import './CustomerAccountNav.css'

function CustomerAvatarSvg() {
  return (
    <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="canAvatarBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill="url(#canAvatarBg)" />
      {/* Áo */}
      <path
        d="M9.5 36.5C11.2 30.8 15.1 28 20 28C24.9 28 28.8 30.8 30.5 36.5"
        fill="#F97316"
      />
      {/* Cổ */}
      <rect x="17.2" y="23.5" width="5.6" height="5.5" rx="2.8" fill="#FCD5CE" />
      {/* Tóc sau */}
      <path
        d="M12.5 18.5C12.5 13 15.8 9.5 20 9.5C24.2 9.5 27.5 13 27.5 18.5V23.5C27.5 24.5 26.7 25.2 25.8 25.2H14.2C13.3 25.2 12.5 24.5 12.5 23.5V18.5Z"
        fill="#4A2C2A"
      />
      {/* Khuôn mặt */}
      <circle cx="20" cy="18.2" r="5.6" fill="#FDE2E4" />
      {/* Tóc mái */}
      <path
        d="M14.4 17.5C14.8 13.8 17.2 11.8 20.4 11.8C23.5 11.8 25.5 13.8 25.6 16.8C23.7 16.4 22.1 15.4 20.9 14.1C19.3 15.8 17 16.9 14.4 17.5Z"
        fill="#4A2C2A"
      />
    </svg>
  )
}

export default function CustomerAccountNav({ onAction }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  const loggedIn = isCustomerLoggedIn()
  const displayName = getFullName() || getUsername() || 'Khách hàng'
  const username = getUsername()

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  const handleLinkClick = () => {
    setOpen(false)
    if (onAction) onAction()
  }

  const handleLogout = () => {
    setOpen(false)
    if (onAction) onAction()
    logout(undefined, '/customer')
  }

  if (!loggedIn) {
    return (
      <div className="can-root">
        <div className="can-guest-actions">
          <Link
            to="/customer/login"
            className="can-btn-login"
            onClick={handleLinkClick}
          >
            Đăng nhập
          </Link>
          <Link
            to="/customer/login?mode=register"
            className="can-btn-register"
            onClick={handleLinkClick}
          >
            Đăng ký thành viên
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="can-root" ref={rootRef}>
      <button
        type="button"
        className={`can-profile-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="can-avatar">
          <CustomerAvatarSvg />
        </span>
        <span className="can-user-info">
          <span className="can-user-name">{displayName}</span>
          <span className="can-user-role">Thành viên Hoa Sen</span>
        </span>
        <svg
          className="can-chevron"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="can-dropdown" role="menu">
          <div className="can-dropdown-header">
            <span className="can-avatar">
              <CustomerAvatarSvg />
            </span>
            <div className="can-dropdown-header-text">
              <strong>{displayName}</strong>
              <span>{username ? `@${username}` : 'Hội viên Hoa Sen'}</span>
            </div>
          </div>

          <Link
            to="/customer/profile?tab=profile"
            className="can-dropdown-item"
            role="menuitem"
            onClick={handleLinkClick}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Thông tin tài khoản
          </Link>

          <Link
            to="/customer/profile?tab=orders"
            className="can-dropdown-item"
            role="menuitem"
            onClick={handleLinkClick}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            Đơn hàng &amp; Tích điểm
          </Link>

          <Link
            to="/customer/profile?tab=reservations"
            className="can-dropdown-item"
            role="menuitem"
            onClick={handleLinkClick}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            Lịch sử đặt bàn
          </Link>

          <div className="can-dropdown-divider" />

          <button
            type="button"
            className="can-dropdown-item can-dropdown-logout"
            role="menuitem"
            onClick={handleLogout}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  )
}
