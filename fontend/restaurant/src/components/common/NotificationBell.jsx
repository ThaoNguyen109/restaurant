import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getMyNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  broadcastNotification,
} from '../../services/notificationService'
import { subscribeWebSocket } from '../../services/websocketService'
import { getRole, getUsername, isAuthenticated } from '../../utils/auth'
import './NotificationBell.css'

function formatRelativeTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diffSec < 60) return 'Vừa xong'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} phút trước`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} giờ trước`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay} ngày trước`
  return date.toLocaleDateString('vi-VN')
}

function getTypeIcon(type) {
  if (!type) return '🔔'
  if (type.startsWith('ORDER') || type.startsWith('ITEM')) return '🍽️'
  if (type.startsWith('RESERVATION')) return '📅'
  if (type.startsWith('PAYMENT')) return '💳'
  if (type === 'SYSTEM_ALERT') return '📢'
  return '🔔'
}

export default function NotificationBell({ variant = 'default' }) {
  const navigate = useNavigate()
  const rootRef = useRef(null)

  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [loading, setLoading] = useState(false)

  // Broadcast modal state (ADMIN / MANAGER)
  const [showBroadcast, setShowBroadcast] = useState(false)
  const [bcTitle, setBcTitle] = useState('')
  const [bcMessage, setBcMessage] = useState('')
  const [bcRole, setBcRole] = useState('ALL')
  const [bcPriority, setBcPriority] = useState('NORMAL')
  const [bcSending, setBcSending] = useState(false)
  const [bcFeedback, setBcFeedback] = useState('')

  const currentUsername = getUsername()
  const currentRole = getRole()?.toUpperCase()
  const canBroadcast = currentRole === 'ADMIN' || currentRole === 'MANAGER'
  const authed = isAuthenticated()

  const fetchCount = useCallback(async () => {
    if (!authed) return
    try {
      const data = await getUnreadNotificationCount()
      setUnreadCount(data?.unreadCount ?? 0)
    } catch {
      // ignore silent polling errors
    }
  }, [authed])

  const fetchList = useCallback(async (onlyUnread = unreadOnly) => {
    if (!authed) return
    setLoading(true)
    try {
      const data = await getMyNotifications({ unreadOnly: onlyUnread, page: 0, size: 20 })
      setNotifications(data?.content || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [authed, unreadOnly])

  useEffect(() => {
    if (!authed) return
    fetchCount()
    fetchList(false)
  }, [authed, fetchCount, fetchList])

  // Realtime WebSocket listener
  useEffect(() => {
    if (!authed) return
    const unsubscribe = subscribeWebSocket('/topic/notifications', (event) => {
      const notif = event?.data
      if (!notif) return
      // Chỉ nhận thông báo của chính user hiện tại (hoặc broadcast không gắn username)
      if (notif.recipientUsername && currentUsername && notif.recipientUsername !== currentUsername) {
        return
      }
      setNotifications((prev) => {
        if (notif.id && prev.some((item) => item.id === notif.id)) return prev
        return [notif, ...prev].slice(0, 30)
      })
      setUnreadCount((prev) => prev + 1)
    })
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [authed, currentUsername])

  // Close dropdown on click outside / Escape
  useEffect(() => {
    if (!open) return
    const onClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const onEscape = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onEscape)
    }
  }, [open])

  if (!authed) return null

  const handleToggle = () => {
    const nextOpen = !open
    setOpen(nextOpen)
    if (nextOpen) {
      fetchList(unreadOnly)
      fetchCount()
    }
  }

  const handleFilterChange = (onlyUnread) => {
    setUnreadOnly(onlyUnread)
    fetchList(onlyUnread)
  }

  const handleItemClick = async (item) => {
    if (!item.isRead && item.id) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
      markNotificationAsRead(item.id).catch(() => {})
    }

    if (item.actionUrl) {
      setOpen(false)
      if (currentRole === 'CUSTOMER') {
        navigate('/customer/profile')
      } else {
        navigate(item.actionUrl)
      }
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
    } catch {
      // ignore
    }
  }

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    const target = notifications.find((n) => n.id === id)
    setNotifications((prev) => prev.filter((n) => n.id !== id))
    if (target && !target.isRead) {
      setUnreadCount((prev) => Math.max(0, prev - 1))
    }
    try {
      await deleteNotification(id)
    } catch {
      fetchList(unreadOnly)
      fetchCount()
    }
  }

  const handleSendBroadcast = async (e) => {
    e.preventDefault()
    if (!bcTitle.trim() || !bcMessage.trim()) return
    setBcSending(true)
    setBcFeedback('')
    try {
      await broadcastNotification({
        title: bcTitle.trim(),
        message: bcMessage.trim(),
        targetRoles: [bcRole],
        priority: bcPriority,
      })
      setBcTitle('')
      setBcMessage('')
      setBcFeedback('Đã gửi thông báo thành công!')
      setTimeout(() => {
        setShowBroadcast(false)
        setBcFeedback('')
      }, 1000)
    } catch (err) {
      setBcFeedback(err.message || 'Gửi thông báo thất bại')
    } finally {
      setBcSending(false)
    }
  }

  return (
    <div className={`nb-root nb-variant-${variant}`} ref={rootRef}>
      <button
        type="button"
        className="notification-btn nb-trigger"
        aria-label="Thông báo"
        onClick={handleToggle}
      >
        <svg
          className="bell-icon"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="badge nb-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
      </button>

      {open && (
        <div className="nb-dropdown" role="dialog" aria-label="Trung tâm thông báo">
          <div className="nb-header">
            <div className="nb-header-title">
              <strong>Thông báo</strong>
              {unreadCount > 0 && <span className="nb-unread-pill">{unreadCount} mới</span>}
            </div>
            <div className="nb-header-actions">
              {canBroadcast && (
                <button
                  type="button"
                  className="nb-action-link"
                  onClick={() => setShowBroadcast((v) => !v)}
                >
                  {showBroadcast ? 'Đóng' : '+ Gửi TB'}
                </button>
              )}
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="nb-action-link"
                  onClick={handleMarkAllRead}
                >
                  Đọc tất cả
                </button>
              )}
            </div>
          </div>

          {showBroadcast && canBroadcast && (
            <form className="nb-broadcast-form" onSubmit={handleSendBroadcast}>
              <input
                type="text"
                placeholder="Tiêu đề thông báo..."
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                required
              />
              <textarea
                rows="2"
                placeholder="Nội dung thông báo hệ thống..."
                value={bcMessage}
                onChange={(e) => setBcMessage(e.target.value)}
                required
              />
              <div className="nb-broadcast-row">
                <select value={bcRole} onChange={(e) => setBcRole(e.target.value)}>
                  <option value="ALL">Tất cả người dùng</option>
                  <option value="WAITER">Phục vụ (WAITER)</option>
                  <option value="KITCHEN">Bếp (KITCHEN)</option>
                  <option value="CASHIER">Thu ngân (CASHIER)</option>
                  <option value="MANAGER">Quản lý (MANAGER)</option>
                  <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
                </select>
                <select value={bcPriority} onChange={(e) => setBcPriority(e.target.value)}>
                  <option value="NORMAL">Bình thường</option>
                  <option value="HIGH">Quan trọng</option>
                  <option value="URGENT">Khẩn cấp</option>
                </select>
              </div>
              {bcFeedback && <div className="nb-broadcast-feedback">{bcFeedback}</div>}
              <button type="submit" className="nb-broadcast-submit" disabled={bcSending}>
                {bcSending ? 'Đang gửi...' : 'Phát thông báo'}
              </button>
            </form>
          )}

          <div className="nb-tabs">
            <button
              type="button"
              className={!unreadOnly ? 'active' : ''}
              onClick={() => handleFilterChange(false)}
            >
              Tất cả
            </button>
            <button
              type="button"
              className={unreadOnly ? 'active' : ''}
              onClick={() => handleFilterChange(true)}
            >
              Chưa đọc
            </button>
          </div>

          <div className="nb-list">
            {loading && notifications.length === 0 ? (
              <div className="nb-empty">Đang tải thông báo...</div>
            ) : notifications.length === 0 ? (
              <div className="nb-empty">
                {unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`nb-item ${!item.isRead ? 'unread' : ''} priority-${(item.priority || 'NORMAL').toLowerCase()}`}
                  onClick={() => handleItemClick(item)}
                >
                  <div className="nb-item-icon">{getTypeIcon(item.type)}</div>
                  <div className="nb-item-body">
                    <div className="nb-item-top">
                      <span className="nb-item-title">{item.title}</span>
                      {!item.isRead && <span className="nb-dot" />}
                    </div>
                    <p className="nb-item-msg">{item.message}</p>
                    <span className="nb-item-time">{formatRelativeTime(item.createdAt)}</span>
                  </div>
                  <button
                    type="button"
                    className="nb-item-delete"
                    title="Xóa thông báo"
                    onClick={(e) => handleDelete(e, item.id)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
