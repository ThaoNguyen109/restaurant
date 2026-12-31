import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import '../../styles/components/AdminLayout.css'
import '../../styles/pages/admin/AdminPages.css'
import '../../styles/pages/staff/StaffReservationsPage.css'
import StatCard, { StatGrid } from '../../components/admin/StatCard'
import NotificationBell from '../../components/common/NotificationBell'
import NotificationManagementPanel from '../../components/common/NotificationManagementPanel'
import {
  getAllReservations,
  createReservation,
  updateReservation,
  updateReservationStatus,
  deleteReservation,
  getTodayReservationCount,
} from '../../services/reservationService'
import { getActiveTables } from '../../services/tableService'
import { getRole, getFullName, getUsername, logout } from '../../utils/auth'
import { subscribeWebSocket, isWebSocketConnected } from '../../services/websocketService'
import { playReservationAlert } from '../../utils/soundNotification'
import { buildApiUrl } from '../../config/api'

// ────────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  PENDING:   { label: 'Chờ duyệt',    cls: 'st-pending'   },
  CONFIRMED: { label: 'Đã xác nhận',  cls: 'st-confirmed' },
  COMPLETED: { label: 'Đã đến',       cls: 'st-completed' },
  CANCELLED: { label: 'Đã hủy',       cls: 'st-cancelled' },
  NO_SHOW:   { label: 'Vắng mặt',     cls: 'st-noshow'    },
}

const NOTE_SUGGESTIONS = [
  'Gần cửa sổ', 'Ghế trẻ em', 'Tiệc sinh nhật',
  'Phòng riêng', 'Kỷ niệm ngày cưới', 'Khách quen',
]

function getTodayString() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
}

function getTomorrowString() {
  const d = new Date(); d.setDate(d.getDate()+1)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function formatDate(str) {
  if (!str) return ''
  const [y, m, d] = str.split('-')
  return `${d}/${m}/${y}`
}

const EMPTY_FORM = {
  customerName: '', customerPhone: '', customerEmail: '',
  tableId: '',
  reservationDate: getTodayString(),
  reservationTime: '18:30',
  numberOfGuests: 4,
  note: '', status: 'CONFIRMED',
}

export default function StaffReservationsPage() {
  const navigate = useNavigate()
  const role = getRole()?.toUpperCase()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('admin_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef(null)
  const displayName = getFullName() || getUsername() || 'Lễ tân'
  const avatarInitials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map(w => w[0]?.toUpperCase())
    .join('') || 'LT'
  const canAccessStaff   = ['ADMIN','MANAGER','WAITER','STAFF','RECEPTIONIST'].includes(role)
  const canAccessKitchen = ['ADMIN','MANAGER','KITCHEN','CHEF'].includes(role)
  const canAccessCashier = ['ADMIN','MANAGER','CASHIER'].includes(role)
  const canAccessAdmin   = ['ADMIN'].includes(role)

  // ── Sidebar Section & Table Map Filter ─────────────────────────
  const [activeSection, setActiveSection]       = useState('reservations') // 'reservations' | 'tables'
  const [tableStatusFilter, setTableStatusFilter] = useState('ALL')       // 'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'RESERVED'

  // ── Realtime ───────────────────────────────────────────────────
  const [soundEnabled, setSoundEnabled] = useState(() =>
    localStorage.getItem('reservation_sound_enabled') !== 'false'
  )
  const [newBookingAlert, setNewBookingAlert] = useState(null)
  const [wsConnected, setWsConnected]         = useState(false)
  const soundEnabledRef = useRef(soundEnabled)
  const loadDataRef     = useRef(null)

  // ── States ─────────────────────────────────────────────────────
  const [reservations, setReservations] = useState([])
  const [tables, setTables]             = useState([])
  const [loading, setLoading]           = useState(true)
  const [todayCount, setTodayCount]     = useState(0)
  const [currentTime, setCurrentTime]   = useState(new Date().toLocaleTimeString('vi-VN'))

  const [search, setSearch]           = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [dateMode, setDateMode]       = useState('ALL')
  const [customDate, setCustomDate]   = useState('')

  const [showFormModal, setShowFormModal] = useState(false)
  const [editItem, setEditItem]           = useState(null)
  const [formData, setFormData]           = useState(EMPTY_FORM)
  const [formErrors, setFormErrors]       = useState({})
  const [submitting, setSubmitting]       = useState(false)

  const [deleteItem, setDeleteItem] = useState(null)
  const [deleting, setDeleting]     = useState(false)
  const [toast, setToast]           = useState(null)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('admin_sidebar_collapsed', String(next))
      } catch {
        // Ignore storage error
      }
      return next
    })
  }

  const handleSidebarNavigate = (path) => {
    navigate(path)
    setMobileOpen(false)
    setAccountMenuOpen(false)
  }

  useEffect(() => {
    if (!accountMenuOpen) return
    const handleOutside = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [accountMenuOpen])

  const openNotifications = () => {
    setActiveSection('notifications')
    setAccountMenuOpen(false)
    setMobileOpen(false)
  }

  // ── Clock ──────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date().toLocaleTimeString('vi-VN')), 1000)
    return () => clearInterval(t)
  }, [])

  // ── Load Data ──────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const params = {}
      if (search.trim()) params.search = search.trim()
      if (filterStatus)  params.status = filterStatus
      if (dateMode === 'TODAY')    params.date = getTodayString()
      if (dateMode === 'TOMORROW') params.date = getTomorrowString()
      if (dateMode === 'CUSTOM' && customDate) params.date = customDate

      const [resList, countData, tableList] = await Promise.all([
        getAllReservations(params),
        getTodayReservationCount().catch(() => ({ count: 0 })),
        getActiveTables().catch(() => []),
      ])
      setReservations(Array.isArray(resList) ? resList : [])
      setTodayCount(countData?.count || 0)
      setTables(Array.isArray(tableList) ? tableList : [])
    } catch (err) {
      showToast(err.message || 'Không thể tải danh sách đặt bàn', 'error')
    } finally {
      setLoading(false)
    }
  }, [search, filterStatus, dateMode, customDate])

  useEffect(() => { loadData() }, [loadData])
  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])
  useEffect(() => { loadDataRef.current = loadData }, [loadData])

  // ── WebSocket status ───────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setWsConnected(isWebSocketConnected()), 1500)
    return () => clearInterval(t)
  }, [])

  // ── WebSocket listener ─────────────────────────────────────────
  useEffect(() => {
    const unsubRes = subscribeWebSocket('/topic/reservations', (event) => {
      if (event?.eventType === 'RESERVATION_CREATED') {
        const d = event.data
        if (soundEnabledRef.current) playReservationAlert()
        setNewBookingAlert({
          id: d?.id, customerName: d?.customerName || 'Khách hàng',
          customerPhone: d?.customerPhone || '', numberOfGuests: d?.numberOfGuests || 2,
          reservationTime: d?.reservationTime, reservationDate: d?.reservationDate,
          tableNumber: d?.tableNumber, note: d?.note,
        })
        setToast({ message: `Khách ${d?.customerName || ''} vừa đặt bàn (${d?.numberOfGuests || 2} khách)!`, type: 'success' })
        setTimeout(() => setToast(null), 5000)
        if (loadDataRef.current) loadDataRef.current()
      } else if (['RESERVATION_STATUS_CHANGED','RESERVATION_UPDATED','RESERVATION_DELETED'].includes(event?.eventType)) {
        if (loadDataRef.current) loadDataRef.current()
      }
    })
    const unsubTables = subscribeWebSocket('/topic/tables', () => {
      if (loadDataRef.current) loadDataRef.current()
    })
    return () => {
      if (typeof unsubRes === 'function') unsubRes()
      if (typeof unsubTables === 'function') unsubTables()
    }
  }, [])

  // ── Sound ──────────────────────────────────────────────────────
  const toggleSound = () => {
    setSoundEnabled(prev => {
      const next = !prev
      localStorage.setItem('reservation_sound_enabled', String(next))
      if (next) { playReservationAlert(); showToast('Đã bật chuông thông báo') }
      else showToast('Đã tắt chuông thông báo')
      return next
    })
  }

  const handleTestSound = async () => {
    playReservationAlert()
    showToast('Đang kiểm tra âm thanh thông báo...')
    try { await fetch(buildApiUrl('/api/reservations/test-notify'), { method: 'POST' }) } catch {}
  }

  // ── Stats ──────────────────────────────────────────────────────
  const stats = useMemo(() => ({
    all:       reservations.length,
    today:     todayCount,
    pending:   reservations.filter(r => r.status === 'PENDING').length,
    confirmed: reservations.filter(r => r.status === 'CONFIRMED').length,
    completed: reservations.filter(r => r.status === 'COMPLETED').length,
  }), [reservations, todayCount])

  const handleClearFilters = () => {
    setSearch('')
    setFilterStatus('')
    setDateMode('ALL')
    setCustomDate('')
  }

  const isActiveTodayReservation = useCallback((r) => {
    if (!r || (r.status !== 'CONFIRMED' && r.status !== 'PENDING')) return false
    const todayStr = getTodayString()
    if (r.reservationDate !== todayStr) return false
    if (!r.reservationTime) return true

    const [hh, mm] = String(r.reservationTime).split(':').map(Number)
    if (Number.isNaN(hh) || Number.isNaN(mm)) return true
    const resDt = new Date()
    resDt.setHours(hh, mm, 0, 0)
    // Giữ hiển thị đặt trước trong ngày nếu chưa quá giờ hẹn quá 60 phút
    return Date.now() <= resDt.getTime() + 60 * 60 * 1000
  }, [])

  const isFutureReservation = useCallback((r) => {
    if (!r || (r.status !== 'CONFIRMED' && r.status !== 'PENDING')) return false
    return r.reservationDate && r.reservationDate > getTodayString()
  }, [])

  const enrichedTables = useMemo(() => {
    return [...tables]
      .sort((a, b) => (a.tableNumber || 0) - (b.tableNumber || 0))
      .map((table) => {
        const activeTodayRes = reservations.find(
          (r) => r.tableId === table.id && isActiveTodayReservation(r)
        )
        const futureRes = reservations
          .filter((r) => r.tableId === table.id && isFutureReservation(r))
          .sort((a, b) =>
            `${a.reservationDate} ${a.reservationTime || ''}`.localeCompare(
              `${b.reservationDate} ${b.reservationTime || ''}`
            )
          )[0]

        let effectiveStatus = 'AVAILABLE'
        if (table.status === 'OCCUPIED') {
          effectiveStatus = 'OCCUPIED'
        } else if (activeTodayRes) {
          effectiveStatus = 'RESERVED'
        }

        return {
          ...table,
          effectiveStatus,
          activeTodayRes,
          futureRes,
        }
      })
  }, [tables, reservations, isActiveTodayReservation, isFutureReservation])

  const tableStats = useMemo(() => ({
    total:     enrichedTables.length,
    available: enrichedTables.filter(t => t.effectiveStatus === 'AVAILABLE').length,
    occupied:  enrichedTables.filter(t => t.effectiveStatus === 'OCCUPIED').length,
    reserved:  enrichedTables.filter(t => t.effectiveStatus === 'RESERVED').length,
  }), [enrichedTables])

  const filteredTables = useMemo(() => {
    if (tableStatusFilter === 'ALL') return enrichedTables
    return enrichedTables.filter(t => t.effectiveStatus === tableStatusFilter)
  }, [enrichedTables, tableStatusFilter])

  // ── Form helpers ───────────────────────────────────────────────
  const setField = (k, v) => setFormData(p => ({ ...p, [k]: v }))

  const handleOpenCreate = (preselectedTableId = '') => {
    setEditItem(null)
    setFormData({
      ...EMPTY_FORM,
      tableId: preselectedTableId ? String(preselectedTableId) : '',
      reservationDate: getTodayString(),
      status: 'CONFIRMED',
    })
    setFormErrors({})
    setShowFormModal(true)
  }

  const handleOpenEdit = (item) => {
    setEditItem(item)
    setFormData({
      customerName:    item.customerName || '',
      customerPhone:   item.customerPhone || '',
      customerEmail:   item.customerEmail || '',
      tableId:         item.tableId ? String(item.tableId) : '',
      reservationDate: item.reservationDate || getTodayString(),
      reservationTime: item.reservationTime ? item.reservationTime.substring(0,5) : '18:30',
      numberOfGuests:  item.numberOfGuests || 4,
      note:            item.note || '',
      status:          item.status || 'CONFIRMED',
    })
    setFormErrors({})
    setShowFormModal(true)
  }

  const handleCloseModal = () => { setShowFormModal(false); setEditItem(null); setFormErrors({}) }

  const validateForm = () => {
    const e = {}
    if (!formData.customerName.trim()) e.customerName = 'Vui lòng nhập tên khách hàng'
    if (!formData.customerPhone.trim()) e.customerPhone = 'Vui lòng nhập số điện thoại'
    else if (!/^(\+84|0)[0-9]{8,10}$/.test(formData.customerPhone.trim())) e.customerPhone = 'Số điện thoại không hợp lệ'
    if (formData.customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.customerEmail.trim())) e.customerEmail = 'Email không hợp lệ'
    if (!formData.reservationDate) e.reservationDate = 'Vui lòng chọn ngày'
    if (!formData.reservationTime) e.reservationTime = 'Vui lòng chọn giờ'
    if (!formData.numberOfGuests || Number(formData.numberOfGuests) < 1) e.numberOfGuests = 'Số khách tối thiểu là 1'
    setFormErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    if (!validateForm()) return
    const payload = {
      customerName:    formData.customerName.trim(),
      customerPhone:   formData.customerPhone.trim(),
      customerEmail:   formData.customerEmail.trim() || null,
      tableId:         formData.tableId ? Number(formData.tableId) : null,
      reservationDate: formData.reservationDate,
      reservationTime: formData.reservationTime,
      numberOfGuests:  Number(formData.numberOfGuests),
      note:            formData.note ? formData.note.trim() : null,
      status:          formData.status || 'CONFIRMED',
    }
    try {
      setSubmitting(true)
      if (editItem) {
        await updateReservation(editItem.id, payload)
        showToast(`Đã cập nhật đặt bàn của ${payload.customerName}`)
      } else {
        await createReservation(payload)
        showToast(`Đã tạo đặt bàn cho ${payload.customerName}`)
      }
      handleCloseModal()
      loadData()
    } catch (err) { showToast(err.message || 'Lỗi khi lưu', 'error') }
    finally { setSubmitting(false) }
  }

  const handleQuickStatus = async (id, newStatus, name) => {
    try {
      await updateReservationStatus(id, newStatus)
      showToast(`Đã cập nhật trạng thái: ${STATUS_CONFIG[newStatus]?.label}`)
      loadData()
    } catch (err) { showToast(err.message || 'Cập nhật thất bại', 'error') }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteItem) return
    try {
      setDeleting(true)
      await deleteReservation(deleteItem.id)
      showToast(`Đã xóa đặt bàn của ${deleteItem.customerName}`)
      setDeleteItem(null)
      loadData()
    } catch (err) { showToast(err.message || 'Xóa thất bại', 'error') }
    finally { setDeleting(false) }
  }

  // ─────────────────────────────────────────────────────────────
  return (
    <div className={`admin-layout sr-admin-shell${isSidebarCollapsed ? ' admin-layout--collapsed' : ''}${mobileOpen ? ' admin-layout--mobile-open' : ''}`}>

      {/* ── 1. SIDEBAR (Giống AdminLayout) ─────────────────────── */}
      {mobileOpen && (
        <div
          className="admin-layout__backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className="admin-layout__sidebar">
        <div className="admin-layout__brand">
          <div className="admin-layout__brand-left" onClick={() => { setActiveSection('reservations'); setMobileOpen(false) }}>
            <div className="admin-layout__brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 5C13.5 9.5 13 14 16 18.5C19 14 18.5 9.5 16 5Z" />
                <path d="M16 18.5C11.5 16.5 8 12.5 7.5 8C11.5 8.5 14.5 11.5 16 18.5Z" />
                <path d="M16 18.5C20.5 16.5 24 12.5 24.5 8C20.5 8.5 17.5 11.5 16 18.5Z" />
                <path d="M16 18.5C10.5 18.5 6 16.5 4 13.5C7 12.5 11 13.5 16 18.5Z" />
                <path d="M16 18.5C21.5 18.5 26 16.5 28 13.5C25 12.5 21 13.5 16 18.5Z" />
                <path d="M15 24C11.5 20.5 7 19.5 4 20.5C5.5 24 10 25.7 15 24Z" stroke="#285943" />
                <path d="M17 24C20.5 20.5 25 19.5 28 20.5C26.5 24 22 25.7 17 24Z" stroke="#285943" />
                <path d="M16 18.5V25" stroke="#285943" />
                <path d="M8 23.5C10.5 25.2 13.2 26 16 26C18.8 26 21.5 25.2 24 23.5" stroke="#285943" />
              </svg>
            </div>
            <div className="admin-layout__brand-text">
              <h2>Lotus Lễ Tân</h2>
              <p>Nhà Hàng Hoa Sen</p>
            </div>
          </div>

          <button
            type="button"
            className="admin-layout__collapse-btn"
            onClick={toggleSidebar}
            title={isSidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-label={isSidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>

        <nav className="admin-layout__nav" aria-label="Menu lễ tân">
          <div className="admin-layout__nav-section">
            <div className="admin-layout__nav-section-title">Tiếp đón</div>
            <button
              type="button"
              className={`admin-layout__nav-item ${activeSection === 'reservations' ? 'active' : ''}`}
              onClick={() => { setActiveSection('reservations'); setMobileOpen(false) }}
            >
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </span>
              <span className="nav-label">Đơn đặt bàn</span>
              {stats.pending > 0 && <span className="sr-side-badge">{stats.pending}</span>}
            </button>

            <button
              type="button"
              className={`admin-layout__nav-item ${activeSection === 'tables' ? 'active' : ''}`}
              onClick={() => { setActiveSection('tables'); setMobileOpen(false) }}
            >
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="4" width="16" height="12" rx="2" />
                  <line x1="6" y1="16" x2="6" y2="20" />
                  <line x1="18" y1="16" x2="18" y2="20" />
                  <line x1="4" y1="10" x2="20" y2="10" />
                </svg>
              </span>
              <span className="nav-label">Sơ đồ bàn trống</span>
              <span className="sr-side-badge green">{tableStats.available}</span>
            </button>
          </div>

          <div className="admin-layout__nav-section">
            <div className="admin-layout__nav-section-title">Vận hành nhà hàng</div>
            <button
              type="button"
              className={`admin-layout__nav-item ${activeSection === 'notifications' ? 'active' : ''}`}
              onClick={() => { setActiveSection('notifications'); setMobileOpen(false) }}
            >
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </span>
              <span className="nav-label">Quản lý thông báo</span>
            </button>

            {canAccessStaff && (
              <button type="button" className="admin-layout__nav-item" onClick={() => handleSidebarNavigate('/staff')}>
                <span className="nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                  </svg>
                </span>
                <span className="nav-label">Phục vụ &amp; Gọi món</span>
              </button>
            )}

            {canAccessKitchen && (
              <button type="button" className="admin-layout__nav-item" onClick={() => handleSidebarNavigate('/kitchen')}>
                <span className="nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
                    <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
                  </svg>
                </span>
                <span className="nav-label">Màn hình Bếp</span>
              </button>
            )}

            {canAccessCashier && (
              <button type="button" className="admin-layout__nav-item" onClick={() => handleSidebarNavigate('/cashier')}>
                <span className="nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <line x1="2" y1="10" x2="22" y2="10" />
                  </svg>
                </span>
                <span className="nav-label">Thu ngân</span>
              </button>
            )}

            {canAccessAdmin && (
              <button type="button" className="admin-layout__nav-item" onClick={() => handleSidebarNavigate('/admin')}>
                <span className="nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  </svg>
                </span>
                <span className="nav-label">Trang Quản trị</span>
              </button>
            )}
          </div>
        </nav>

      </aside>

      {/* ── 2. MAIN WRAPPER ─────────────────────────────────────── */}
      <div className="admin-layout__wrapper">
        <header className="admin-layout__topbar">
          <div className="admin-layout__topbar-left">
            <button
              type="button"
              className="admin-layout__mobile-toggle"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Mở menu điều hướng"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="admin-layout__status-bar">
              <div className="status-item">
                <span className={`status-dot ${wsConnected ? 'online' : ''}`} />
                <span className="status-label">Realtime:</span>
                <span className="status-value">{wsConnected ? 'Trực tuyến' : 'Đang kết nối'}</span>
              </div>
              <div className="status-divider" />
              <div className="status-item">
                <span className="status-label">Giờ:</span>
                <span className="status-value">{currentTime}</span>
              </div>
              <div className="status-divider" />
              <div className="status-item">
                <span className="status-label">Cơ sở:</span>
                <span className="status-value">Nhà Hàng Hoa Sen</span>
              </div>
            </div>
          </div>

          <div className="admin-layout__topbar-right">
            <button
              type="button"
              className={`sr-sound-btn${soundEnabled ? ' on' : ''}`}
              onClick={toggleSound}
              title={soundEnabled ? 'Tắt chuông' : 'Bật chuông'}
            >
              <span className={`sr-sound-dot${soundEnabled ? ' on' : ''}`} />
              {soundEnabled ? 'Chuông: Bật' : 'Chuông: Tắt'}
            </button>

            <button type="button" className="sr-nav-btn sr-nav-btn-muted" onClick={handleTestSound}>
              Thử chuông
            </button>

            <NotificationBell />

            <div className="admin-layout__account" ref={accountMenuRef}>
              <button
                type="button"
                className="user-profile"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
              >
                <div className="avatar">{avatarInitials}</div>
                <div className="user-info">
                  <span className="name">{displayName}</span>
                  <span className="role">{role}</span>
                </div>
                <svg className={`user-chevron ${accountMenuOpen ? 'open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {accountMenuOpen && (
                <div className="admin-layout__account-dropdown" role="menu">
                  <div className="account-dropdown-head">
                    <strong>{displayName}</strong>
                    <span>Vai trò: {role}</span>
                  </div>
                  <button
                    type="button"
                    className="account-dropdown-item"
                    onClick={openNotifications}
                  >
                    Trung tâm thông báo
                  </button>
                  {canAccessAdmin && (
                    <button
                      type="button"
                      className="account-dropdown-item"
                      onClick={() => handleSidebarNavigate('/admin/settings')}
                    >
                      Cài đặt hệ thống
                    </button>
                  )}
                  <div className="account-dropdown-divider" />
                  <button
                    type="button"
                    className="account-dropdown-item danger"
                    onClick={() => {
                      setAccountMenuOpen(false)
                      logout()
                    }}
                  >
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-layout__main">
          <div className="admin-layout__header">
            <div className="admin-layout__title">
              <p className="subtitle">
                {activeSection === 'notifications'
                  ? 'Gửi thông báo tới khách hàng qua Email hoặc In-App'
                  : 'Tiếp nhận & điều phối chỗ ngồi'}
              </p>
              <h1>
                {activeSection === 'reservations'
                  ? 'Quản lý đặt bàn'
                  : activeSection === 'tables'
                  ? 'Sơ đồ bàn trực quan'
                  : 'Quản lý thông báo'}
              </h1>
            </div>
            <div className="admin-layout__actions">
              {activeSection !== 'notifications' && (
                <>
                  <button type="button" className="sr-btn-primary" onClick={() => handleOpenCreate()}>
                    + Đặt bàn mới
                  </button>
                  <button type="button" className="sr-nav-btn sr-nav-icon-btn" onClick={loadData} title="Làm mới dữ liệu">
                    Làm mới
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="admin-layout__content">
            {activeSection === 'notifications' ? (
              <NotificationManagementPanel />
            ) : activeSection === 'tables' ? (
              <section className="sr-tables-section">
                <div className="nmp-metrics-grid">
                  <div
                    className={`nmp-metric-card${tableStatusFilter === 'ALL' ? ' active' : ''}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTableStatusFilter('ALL')}
                  >
                    <div className="nmp-metric-head">
                      <span className="nmp-metric-label">Tổng số bàn</span>
                      <span className="nmp-metric-pill neutral">Tất cả</span>
                    </div>
                    <div className="nmp-metric-val">{tableStats.total}</div>
                    <div className="nmp-metric-sub">Toàn bộ bàn trong hệ thống</div>
                  </div>

                  <div
                    className={`nmp-metric-card${tableStatusFilter === 'AVAILABLE' ? ' active' : ''}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTableStatusFilter('AVAILABLE')}
                  >
                    <div className="nmp-metric-head">
                      <span className="nmp-metric-label">Bàn đang trống</span>
                      <span className="nmp-metric-pill success">Sẵn sàng</span>
                    </div>
                    <div className="nmp-metric-val text-emerald">{tableStats.available}</div>
                    <div className="nmp-metric-sub">Sẵn sàng đón tiếp khách mới</div>
                  </div>

                  <div
                    className={`nmp-metric-card${tableStatusFilter === 'OCCUPIED' ? ' active' : ''}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTableStatusFilter('OCCUPIED')}
                  >
                    <div className="nmp-metric-head">
                      <span className="nmp-metric-label">Đang có khách</span>
                      <span className="nmp-metric-pill info">Đang dùng</span>
                    </div>
                    <div className="nmp-metric-val text-blue">{tableStats.occupied}</div>
                    <div className="nmp-metric-sub">Đang phục vụ ẩm thực tại bàn</div>
                  </div>

                  <div
                    className={`nmp-metric-card${tableStatusFilter === 'RESERVED' ? ' active' : ''}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTableStatusFilter('RESERVED')}
                  >
                    <div className="nmp-metric-head">
                      <span className="nmp-metric-label">Đã đặt trước</span>
                      <span className="nmp-metric-pill warning">Giữ chỗ</span>
                    </div>
                    <div className="nmp-metric-val text-amber">{tableStats.reserved}</div>
                    <div className="nmp-metric-sub">Đã xác nhận đặt chỗ hẹn giờ</div>
                  </div>
                </div>

                {filteredTables.length === 0 ? (
                  <div className="sr-empty">
                    <div className="sr-empty-title">Không có bàn phù hợp</div>
                    <div className="sr-empty-sub">Thử chọn trạng thái khác để xem sơ đồ bàn.</div>
                  </div>
                ) : (
                  <div className="sr-table-grid">
                    {filteredTables.map((table) => {
                      const isAvailable = table.effectiveStatus === 'AVAILABLE'
                      const isReserved = table.effectiveStatus === 'RESERVED'
                      const statusLabel = isAvailable
                        ? 'Bàn trống'
                        : isReserved
                        ? 'Đã đặt trước'
                        : 'Đang phục vụ'
                      const statusClass = isAvailable
                        ? 'available'
                        : isReserved
                        ? 'reserved'
                        : 'occupied'

                      const { activeTodayRes, futureRes } = table

                      return (
                        <div key={table.id} className={`sr-table-tile ${statusClass}`}>
                          <div className="sr-table-tile-top">
                            <span className="sr-table-num">Bàn {table.tableNumber}</span>
                            <span className={`sr-table-badge ${statusClass}`}>{statusLabel}</span>
                          </div>
                          <div className="sr-table-cap">Sức chứa: {table.capacity || 4} khách</div>
                          {activeTodayRes && (
                            <div className="sr-table-res-info">
                              Hôm nay: <strong>{activeTodayRes.customerName}</strong> ({activeTodayRes.reservationTime?.substring(0, 5)})
                            </div>
                          )}
                          {!activeTodayRes && futureRes && (
                            <div className="sr-table-res-info">
                              Lịch tới: <strong>{futureRes.customerName}</strong> ({formatDate(futureRes.reservationDate)} · {futureRes.reservationTime?.substring(0, 5)})
                            </div>
                          )}
                          {isAvailable && (
                            <button
                              type="button"
                              className="sr-table-book-btn"
                              onClick={() => handleOpenCreate(table.id)}
                            >
                              + Đặt bàn này
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            ) : (
              <>

        {/* New booking alert banner */}
        {newBookingAlert && (
          <div className="sr-alert">
            <div className="sr-alert-bar" />
            <div className="sr-alert-body">
              <div className="sr-alert-title">Có khách vừa đặt bàn!</div>
              <div className="sr-alert-desc">
                <strong>{newBookingAlert.customerName}</strong> ({newBookingAlert.customerPhone})
                {' · '}<strong>{newBookingAlert.numberOfGuests} khách</strong>
                {' lúc '}<strong>{newBookingAlert.reservationTime?.substring(0,5)}</strong>
                {' ngày '}<strong>{formatDate(newBookingAlert.reservationDate)}</strong>
                {newBookingAlert.tableNumber && ` · Bàn ${newBookingAlert.tableNumber}`}
                {newBookingAlert.note && ` — "${newBookingAlert.note}"`}
              </div>
            </div>
            <div className="sr-alert-actions">
              {newBookingAlert.id && (
                <button
                  className="sr-alert-btn-confirm"
                  onClick={() => { handleQuickStatus(newBookingAlert.id,'CONFIRMED',newBookingAlert.customerName); setNewBookingAlert(null) }}
                >
                  Xác nhận
                </button>
              )}
              <button className="sr-alert-btn-dismiss" onClick={() => setNewBookingAlert(null)}>Đóng</button>
            </div>
          </div>
        )}

        {/* ── STATS ─────────────────────────────────────────── */}
        <StatGrid columns={5}>
          <StatCard
            title="Tổng đặt bàn"
            value={stats.all}
            description="Toàn bộ lượt đặt trên hệ thống"
            variant="green"
            active={dateMode === 'ALL' && !filterStatus}
            onClick={handleClearFilters}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            }
          />
          <StatCard
            title="Đặt bàn hôm nay"
            value={stats.today}
            description="Lượt khách đến nhà hàng trong ngày"
            variant="blue"
            active={dateMode === 'TODAY'}
            onClick={() => { setDateMode('TODAY'); setFilterStatus(''); setCustomDate('') }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            }
          />
          <StatCard
            title="Chờ duyệt"
            value={stats.pending}
            description="Khách đặt qua Web cần gọi xác nhận"
            variant="warning"
            badge={stats.pending > 0 ? 'Cần duyệt' : undefined}
            active={filterStatus === 'PENDING'}
            onClick={() => setFilterStatus(filterStatus === 'PENDING' ? '' : 'PENDING')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                <path d="M12 6v6l4 2" />
              </svg>
            }
          />
          <StatCard
            title="Đã xác nhận"
            value={stats.confirmed}
            description="Đã giữ chỗ và chuẩn bị đón tiếp"
            variant="green"
            active={filterStatus === 'CONFIRMED'}
            onClick={() => setFilterStatus(filterStatus === 'CONFIRMED' ? '' : 'CONFIRMED')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            }
          />
          <StatCard
            title="Đã đến / Hoàn tất"
            value={stats.completed}
            description="Khách đã vào bàn thưởng thức món"
            variant="neutral"
            active={filterStatus === 'COMPLETED'}
            onClick={() => setFilterStatus(filterStatus === 'COMPLETED' ? '' : 'COMPLETED')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <polyline points="16 11 18 13 22 9" />
              </svg>
            }
          />
        </StatGrid>

        {/* ── TOOLBAR ─────────────────────────────────────────── */}
        <div className="sr-toolbar">
          <div className="sr-toolbar-row1">
            <input
              className="sr-search"
              type="text"
              placeholder="Tìm khách hàng theo tên, số điện thoại, ghi chú..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <div className="sr-date-chips">
              {[
                { key: 'ALL',      label: 'Mọi ngày' },
                { key: 'TODAY',    label: 'Hôm nay'  },
                { key: 'TOMORROW', label: 'Ngày mai' },
              ].map(d => (
                <button
                  key={d.key}
                  className={`sr-chip${dateMode===d.key ? ' active' : ''}`}
                  onClick={() => setDateMode(d.key)}
                >
                  {d.label}
                </button>
              ))}
              <input
                type="date"
                className="sr-date-input"
                value={dateMode==='CUSTOM' ? customDate : ''}
                onChange={e => { setDateMode('CUSTOM'); setCustomDate(e.target.value) }}
              />
            </div>

          </div>

          <div className="sr-toolbar-row2">
            <div className="sr-status-tabs">
              <button
                className={`sr-tab${!filterStatus ? ' active' : ''}`}
                onClick={() => setFilterStatus('')}
              >
                Tất cả <span className="sr-tab-count">{reservations.length}</span>
              </button>
              {Object.entries(STATUS_CONFIG).map(([k, v]) => {
                const cnt = reservations.filter(r => r.status === k).length
                return (
                  <button
                    key={k}
                    className={`sr-tab${filterStatus===k ? ' active' : ''}`}
                    onClick={() => setFilterStatus(filterStatus===k ? '' : k)}
                  >
                    {v.label}
                    {cnt > 0 && <span className="sr-tab-count">{cnt}</span>}
                  </button>
                )
              })}
            </div>

            {(search || filterStatus || dateMode !== 'ALL') && (
              <button className="sr-btn-clear" onClick={() => { setSearch(''); setFilterStatus(''); setDateMode('ALL'); setCustomDate('') }}>
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>

        {/* ── LIST ────────────────────────────────────────────── */}
        {loading ? (
          <div className="sr-empty">
            <div className="sr-spinner" />
            <p>Đang tải danh sách đặt bàn...</p>
          </div>
        ) : reservations.length === 0 ? (
          <div className="sr-empty">
            <div className="sr-empty-title">Không có đặt bàn nào</div>
            <div className="sr-empty-sub">
              {search || filterStatus || dateMode !== 'ALL'
                ? 'Thử điều chỉnh lại bộ lọc hoặc từ khóa tìm kiếm.'
                : 'Chưa có đơn đặt bàn nào trong hệ thống.'}
            </div>
            <button className="sr-btn-primary" onClick={handleOpenCreate}>Tiếp nhận đặt bàn mới</button>
          </div>
        ) : (
          <div className="sr-table-wrap">
            <table className="sr-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Khách hàng</th>
                  <th>Số điện thoại</th>
                  <th>Số khách</th>
                  <th>Bàn</th>
                  <th>Trạng thái</th>
                  <th>Ghi chú</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map(res => {
                  const cfg = STATUS_CONFIG[res.status] || STATUS_CONFIG.PENDING
                  return (
                    <tr key={res.id}>
                      <td>
                        <div className="sr-tbl-time">{res.reservationTime ? res.reservationTime.substring(0,5) : '--:--'}</div>
                        <div className="sr-tbl-date">{formatDate(res.reservationDate)}</div>
                      </td>
                      <td>
                        <div className="sr-tbl-name">{res.customerName}</div>
                        {res.customerEmail && <div className="sr-tbl-email">{res.customerEmail}</div>}
                      </td>
                      <td><a href={`tel:${res.customerPhone}`} className="sr-card-phone">{res.customerPhone}</a></td>
                      <td><span className="sr-card-pill sr-pill-guests">{res.numberOfGuests} khách</span></td>
                      <td>
                        {res.tableNumber
                          ? <span className="sr-card-pill sr-pill-table">Bàn {res.tableNumber}</span>
                          : <span className="sr-card-pill sr-pill-unassigned">Chưa gán</span>}
                      </td>
                      <td><span className={`sr-badge ${cfg.cls}`}>{cfg.label}</span></td>
                      <td><span className="sr-tbl-note">{res.note || '—'}</span></td>
                      <td>
                        <div className="sr-tbl-actions">
                          {res.status === 'PENDING'    && <button className="sr-act-btn sr-act-confirm" onClick={() => handleQuickStatus(res.id,'CONFIRMED',res.customerName)}>Xác nhận</button>}
                          {res.status === 'CONFIRMED'  && <button className="sr-act-btn sr-act-arrive"  onClick={() => handleQuickStatus(res.id,'COMPLETED',res.customerName)}>Đến</button>}
                          <button className="sr-act-btn sr-act-edit"   onClick={() => handleOpenEdit(res)}>Sửa</button>
                          <button className="sr-act-btn sr-act-cancel" onClick={() => setDeleteItem(res)}>Xóa</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* ── MODAL: TẠO / SỬA ────────────────────────────────────── */}
      {showFormModal && (
        <div className="sr-overlay" onClick={handleCloseModal}>
          <div className="sr-modal" onClick={e => e.stopPropagation()}>
            <div className="sr-modal-head">
              <h2>{editItem ? `Chỉnh sửa đặt bàn #${editItem.id}` : 'Tiếp nhận đặt bàn mới'}</h2>
              <button className="sr-modal-close" onClick={handleCloseModal}>✕</button>
            </div>

            <form onSubmit={handleSubmit} className="sr-form-scroll">
              <div className="sr-form-grid">

                {/* Tên */}
                <div className="sr-field full">
                  <label>Tên khách hàng <span className="req">*</span></label>
                  <input
                    type="text"
                    className={formErrors.customerName ? 'err' : ''}
                    placeholder="VD: Anh Nam, Chị Linh..."
                    value={formData.customerName}
                    onChange={e => setField('customerName', e.target.value)}
                    autoFocus
                  />
                  {formErrors.customerName && <span className="field-err">{formErrors.customerName}</span>}
                </div>

                {/* Phone + Email */}
                <div className="sr-field">
                  <label>Số điện thoại <span className="req">*</span></label>
                  <input
                    type="tel"
                    className={formErrors.customerPhone ? 'err' : ''}
                    placeholder="0912345678"
                    value={formData.customerPhone}
                    onChange={e => setField('customerPhone', e.target.value)}
                  />
                  {formErrors.customerPhone && <span className="field-err">{formErrors.customerPhone}</span>}
                </div>

                <div className="sr-field">
                  <label>Email <span className="sr-opt">(không bắt buộc)</span></label>
                  <input
                    type="email"
                    className={formErrors.customerEmail ? 'err' : ''}
                    placeholder="khach@gmail.com"
                    value={formData.customerEmail}
                    onChange={e => setField('customerEmail', e.target.value)}
                  />
                  {formErrors.customerEmail && <span className="field-err">{formErrors.customerEmail}</span>}
                </div>

                {/* Ngày + Giờ */}
                <div className="sr-field">
                  <label>Ngày đặt <span className="req">*</span></label>
                  <input
                    type="date"
                    value={formData.reservationDate}
                    onChange={e => setField('reservationDate', e.target.value)}
                  />
                  <div className="sr-quick-row">
                    <button type="button" className={`sr-mini${formData.reservationDate===getTodayString()?' active':''}`}
                      onClick={() => setField('reservationDate', getTodayString())}>Hôm nay</button>
                    <button type="button" className={`sr-mini${formData.reservationDate===getTomorrowString()?' active':''}`}
                      onClick={() => setField('reservationDate', getTomorrowString())}>Ngày mai</button>
                  </div>
                </div>

                <div className="sr-field">
                  <label>Giờ hẹn <span className="req">*</span></label>
                  <input
                    type="time"
                    value={formData.reservationTime}
                    onChange={e => setField('reservationTime', e.target.value)}
                  />
                  <div className="sr-quick-row">
                    {['11:30','12:00','18:00','18:30','19:00','19:30'].map(t => (
                      <button key={t} type="button" className={`sr-mini${formData.reservationTime===t?' active':''}`}
                        onClick={() => setField('reservationTime', t)}>{t}</button>
                    ))}
                  </div>
                </div>

                {/* Số khách */}
                <div className="sr-field">
                  <label>Số khách <span className="req">*</span></label>
                  <div className="sr-counter">
                    <button type="button" className="sr-counter-btn"
                      onClick={() => setField('numberOfGuests', Math.max(1, Number(formData.numberOfGuests)-1))}>−</button>
                    <input
                      type="number" min="1" max="100"
                      className="sr-counter-input"
                      value={formData.numberOfGuests}
                      onChange={e => setField('numberOfGuests', Number(e.target.value))}
                    />
                    <button type="button" className="sr-counter-btn"
                      onClick={() => setField('numberOfGuests', Number(formData.numberOfGuests)+1)}>+</button>
                  </div>
                  <div className="sr-quick-row">
                    {[2,4,6,8,10,12].map(n => (
                      <button key={n} type="button" className={`sr-mini${Number(formData.numberOfGuests)===n?' active':''}`}
                        onClick={() => setField('numberOfGuests', n)}>{n}</button>
                    ))}
                  </div>
                </div>

                {/* Bàn */}
                <div className="sr-field">
                  <label>Gán bàn <span className="sr-opt">(có thể gán sau)</span></label>
                  <select value={formData.tableId} onChange={e => setField('tableId', e.target.value)}>
                    <option value="">-- Chưa xếp bàn --</option>
                    {tables.map(t => (
                      <option key={t.id} value={t.id}>
                        Bàn {t.tableNumber} ({t.capacity} chỗ){t.status === 'AVAILABLE' ? ' · Trống' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Trạng thái */}
                <div className="sr-field full">
                  <label>Trạng thái</label>
                  <div className="sr-quick-row">
                    {[
                      { k:'CONFIRMED', l:'Đã xác nhận (khuyên dùng)' },
                      { k:'PENDING',   l:'Chờ duyệt' },
                      ...(editItem ? [
                        { k:'COMPLETED', l:'Khách đã đến' },
                        { k:'CANCELLED', l:'Đã hủy'      },
                        { k:'NO_SHOW',   l:'Vắng mặt'   },
                      ] : [])
                    ].map(s => (
                      <button key={s.k} type="button"
                        className={`sr-mini${formData.status===s.k?' active':''}`}
                        onClick={() => setField('status', s.k)}
                      >{s.l}</button>
                    ))}
                  </div>
                </div>

                {/* Ghi chú */}
                <div className="sr-field full">
                  <label>Ghi chú khách / Yêu cầu đặc biệt</label>
                  <textarea
                    rows="2"
                    placeholder="VD: Ghế trẻ em, ngồi gần cửa sổ, dịp sinh nhật..."
                    value={formData.note}
                    onChange={e => setField('note', e.target.value)}
                  />
                  <div className="sr-tags">
                    {NOTE_SUGGESTIONS.map(tag => (
                      <span key={tag} className="sr-tag"
                        onClick={() => setField('note', formData.note ? `${formData.note}, ${tag}` : tag)}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

              </div>

              <div className="sr-modal-foot">
                <button type="button" className="sr-btn-secondary" onClick={handleCloseModal} disabled={submitting}>Đóng</button>
                <button type="submit" className="sr-btn-primary" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : editItem ? 'Cập nhật đặt bàn' : 'Lưu đặt bàn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: XÁC NHẬN XÓA ─────────────────────────────────── */}
      {deleteItem && (
        <div className="sr-overlay" onClick={() => setDeleteItem(null)}>
          <div className="sr-confirm" onClick={e => e.stopPropagation()}>
            <div className="sr-confirm-icon">!</div>
            <h3>Xác nhận xóa?</h3>
            <p>
              Đơn đặt bàn của <strong>{deleteItem.customerName}</strong> lúc{' '}
              <strong>{deleteItem.reservationTime?.substring(0,5)}</strong> ngày{' '}
              <strong>{formatDate(deleteItem.reservationDate)}</strong> sẽ bị xóa vĩnh viễn.
            </p>
            <div className="sr-confirm-btns">
              <button className="sr-btn-secondary" onClick={() => setDeleteItem(null)} disabled={deleting}>Hủy</button>
              <button className="sr-btn-danger" onClick={handleDeleteConfirm} disabled={deleting}>
                {deleting ? 'Đang xóa...' : 'Xóa đặt bàn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TOAST ───────────────────────────────────────────────── */}
      {toast && (
        <div className={`sr-toast ${toast.type}`}>{toast.message}</div>
      )}
    </div>
  )
}
