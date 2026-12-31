import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import CustomerAccountNav from './CustomerAccountNav'
import NotificationBell from '../common/NotificationBell'
import { isCustomerLoggedIn } from '../../utils/auth'
import './CustomerNavbar.css'

/* ── Lotus Logo Image (Hoa Sen Fine Dining Emblem) ── */
export function LotusLogo({ size = 36, className = '' }) {
  return (
    <img
      src="/lotus-logo.png"
      alt="Logo Nhà Hàng Hoa Sen"
      width={size}
      height={size}
      className={`cp-lotus-img ${className}`.trim()}
    />
  )
}

export default function CustomerNavbar() {
  const [scrolled, setScrolled] = useState(false)
  const [scrollPct, setScrollPct] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18)
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      setScrollPct(maxScroll > 0 ? (window.scrollY / maxScroll) * 100 : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <div className="sv-scroll-progress" style={{ width: `${scrollPct}%` }} />
      <nav className={`cp-navbar${scrolled ? ' scrolled' : ''}`} id="cp-navbar">
        <Link to="/customer" className="cp-nav-logo">
          <div className="cp-nav-logo-icon">
            <LotusLogo size={34} />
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
    </>
  )
}
