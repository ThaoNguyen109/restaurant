import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import CustomerAccountNav from './CustomerAccountNav'
import NotificationBell from '../common/NotificationBell'
import { isCustomerLoggedIn } from '../../utils/auth'
import './CustomerNavbar.css'

/* ── Lotus Logo SVG (Hồng Sen #d86888 & Lá Sen Ngọc #2d6a4f) ── */
export function LotusLogo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className="cp-lotus-svg">
      <defs>
        <linearGradient id="lotusPinkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f4a7bc" />
          <stop offset="60%" stopColor="#d86888" />
          <stop offset="100%" stopColor="#b84d6e" />
        </linearGradient>
        <linearGradient id="lotusOuterPink" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbe0e8" />
          <stop offset="100%" stopColor="#d86888" />
        </linearGradient>
        <linearGradient id="lotusLeafCore" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#529471" />
          <stop offset="100%" stopColor="#2d6a4f" />
        </linearGradient>
      </defs>
      {/* Đài / Lá sen xanh ngọc bích nâng đỡ hoa */}
      <path d="M5 32C10 36.5 15.5 38.5 22 38.5C28.5 38.5 34 36.5 39 32C34.5 34.5 28.5 35.5 22 35.5C15.5 35.5 9.5 34.5 5 32Z" fill="url(#lotusLeafCore)" />
      {/* Cánh sen nở hai bên */}
      <path d="M22 13C16 17 8 22 8 28C8 32 11.5 35.5 15.5 35.5C18.5 35.5 20.8 33.5 22 30.5C23.2 33.5 25.5 35.5 28.5 35.5C32.5 35.5 36 32 36 28C36 22 28 17 22 13Z" fill="url(#lotusOuterPink)" opacity="0.8" />
      {/* Cánh sen chính */}
      <path d="M22 6C19.5 13 13 18 13 25C13 30 17 34 22 34C27 34 31 30 31 25C31 18 24.5 13 22 6Z" fill="url(#lotusPinkGrad)" opacity="0.95" />
      {/* Cánh sen lớp trong */}
      <path d="M22 20C17.5 23.5 12 27 12 30.5C12 33.5 14.8 35.5 18 35C19.5 32 20.5 28.5 22 25C23.5 28.5 24.5 32 26 35C29.2 35.5 32 33.5 32 30.5C32 27 26.5 23.5 22 20Z" fill="url(#lotusPinkGrad)" opacity="0.9" />
      {/* Tâm sen ngọc thanh tao */}
      <circle cx="22" cy="25" r="3.2" fill="url(#lotusLeafCore)" />
    </svg>
  )
}

export default function CustomerNavbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav className={`cp-navbar${scrolled ? ' scrolled' : ''}`} id="cp-navbar">
      <Link to="/customer" className="cp-nav-logo">
        <div className="cp-nav-logo-icon">
          <LotusLogo size={36} />
        </div>
        <div className="cp-nav-logo-text">
          <strong>Hoa Sen</strong>
          <small>Ẩm Thực Hà Thành · Tây Hồ</small>
        </div>
      </Link>

      <ul className={`cp-nav-links ${menuOpen ? 'open' : ''}`}>
        <li>
          <Link
            to="/customer"
            className={pathname === '/customer' ? 'active' : ''}
            onClick={() => setMenuOpen(false)}
          >
            Trang chủ
          </Link>
        </li>
        <li>
          <Link
            to="/customer/menu"
            className={pathname === '/customer/menu' || pathname === '/menu' ? 'active' : ''}
            onClick={() => setMenuOpen(false)}
          >
            Thực đơn
          </Link>
        </li>
        <li>
          <Link
            to="/customer/reservation"
            className={pathname === '/customer/reservation' || pathname === '/reservation' ? 'active' : ''}
            onClick={() => setMenuOpen(false)}
          >
            Đặt bàn trực tuyến
          </Link>
        </li>
        <li className="cp-nav-account-item" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isCustomerLoggedIn() && <NotificationBell variant="compact" />}
          <CustomerAccountNav onAction={() => setMenuOpen(false)} />
        </li>
      </ul>

      <button
        className={`cp-nav-hamburger ${menuOpen ? 'active' : ''}`}
        id="cp-hamburger-btn"
        aria-label="Mở menu"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <span></span><span></span><span></span>
      </button>
    </nav>
  )
}
