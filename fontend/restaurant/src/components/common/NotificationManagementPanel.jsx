import { useState, useEffect, useMemo } from 'react'
import { sendCustomNotification } from '../../services/notificationService'
import { getAllCustomers } from '../../services/customerService'
import StatCard, { StatGrid } from '../admin/StatCard'
import './NotificationManagementPanel.css'

const QUICK_TEMPLATES = [
  {
    label: 'Ưu đãi thành viên',
    title: 'Ưu đãi đặc biệt từ Nhà Hàng Hoa Sen',
    message: 'Kính gửi Quý khách, Nhà Hàng Hoa Sen xin gửi tặng ưu đãi giảm giá đặc biệt dành riêng cho thành viên trong tuần này. Hân hạnh được đón tiếp Quý khách!',
  },
  {
    label: 'Chúc mừng sinh nhật',
    title: 'Chúc mừng sinh nhật Quý khách!',
    message: 'Nhà Hàng Hoa Sen kính chúc Quý khách một ngày sinh nhật thật nhiều niềm vui. Đặt bàn trong tháng sinh nhật để nhận quà tặng đặc biệt từ nhà hàng!',
  },
  {
    label: 'Nhắc lịch đặt bàn',
    title: 'Nhắc lịch hẹn dùng bữa tại Hoa Sen',
    message: 'Nhà Hàng Hoa Sen xin nhắc lịch đặt bàn sắp tới của Quý khách. Rất hân hạnh được phục vụ Quý khách chu đáo nhất!',
  },
  {
    label: 'Thông báo lịch hoạt động',
    title: 'Thông báo thời gian phục vụ',
    message: 'Nhà Hàng Hoa Sen trân trọng thông báo lịch hoạt động trong dịp lễ sắp tới. Quý khách vui lòng đặt bàn trước để được phục vụ tốt nhất.',
  },
]

export default function NotificationManagementPanel() {
  // ── Customers ──────────────────────────────────────────────────
  const [customers, setCustomers] = useState([])
  const [custSearch, setCustSearch] = useState('')
  const [selectedCustomerIds, setSelectedCustomerIds] = useState([])

  // ── Composer State ─────────────────────────────────────────────
  const [sendInApp, setSendInApp] = useState(true)
  const [sendEmail, setSendEmail] = useState(true)
  const [recipientScope, setRecipientScope] = useState('ALL_CUSTOMERS')
  const [customerTier, setCustomerTier] = useState('VIP')
  const [targetRole, setTargetRole] = useState('CUSTOMER')
  const [customEmail, setCustomEmail] = useState('')
  const [priority, setPriority] = useState('NORMAL')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    getAllCustomers({ status: 'ACTIVE' })
      .then((list) => setCustomers(Array.isArray(list) ? list : []))
      .catch(() => {})
  }, [])

  const customerStats = useMemo(() => {
    const total = customers.length
    const withEmail = customers.filter((c) => c.email && c.email.trim()).length
    const vipCount = customers.filter((c) => c.tier === 'VIP' || c.tier === 'GOLD').length
    return { total, withEmail, vipCount }
  }, [customers])

  const filteredCustomers = customers.filter((c) => {
    const q = custSearch.trim().toLowerCase()
    if (!q) return true
    return (
      c.name?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q)
    )
  })

  const toggleCustomer = (id) => {
    setSelectedCustomerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const applyTemplate = (tpl) => {
    setTitle(tpl.title)
    setMessage(tpl.message)
  }

  const handleSend = async (e) => {
    e.preventDefault()
    setFeedback(null)

    const channels = []
    if (sendInApp) channels.push('IN_APP')
    if (sendEmail) channels.push('EMAIL')

    if (channels.length === 0) {
      setFeedback({ type: 'error', text: 'Vui lòng chọn ít nhất 1 kênh gửi (In-App hoặc Email).' })
      return
    }
    if (recipientScope === 'SPECIFIC_CUSTOMERS' && selectedCustomerIds.length === 0 && !customEmail.trim()) {
      setFeedback({ type: 'error', text: 'Vui lòng chọn ít nhất 1 khách hàng hoặc nhập Email nhận.' })
      return
    }

    setSending(true)
    try {
      const res = await sendCustomNotification({
        title: title.trim(),
        message: message.trim(),
        channels,
        priority,
        recipientScope,
        customerIds: recipientScope === 'SPECIFIC_CUSTOMERS' ? selectedCustomerIds : [],
        customerTier: recipientScope === 'CUSTOMER_TIER' ? customerTier : null,
        targetRoles: recipientScope === 'ROLE' ? [targetRole] : [],
        customEmail: customEmail.trim() || null,
      })

      const parts = []
      if (sendInApp) {
        parts.push(
          res.inAppTargetCount === -1
            ? 'In-App (theo vai trò)'
            : `In-App (${res.inAppTargetCount ?? 0} tài khoản)`
        )
      }
      if (sendEmail) {
        parts.push(`Email (${res.emailTargetCount ?? 0} địa chỉ)`)
      }

      setFeedback({
        type: 'success',
        text: `Đã gửi thông báo thành công qua: ${parts.join(' & ')}.`,
      })
      setTitle('')
      setMessage('')
      setCustomEmail('')
      setSelectedCustomerIds([])
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Gửi thông báo thất bại' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="nmp-page">
      {/* ── 1. METRIC CARDS (4 Independent Lotus Cards) ─────────── */}
      <StatGrid columns={4}>
        <StatCard
          title="Khách hàng hoạt động"
          value={customerStats.total}
          description="Toàn bộ khách thành viên trong hệ thống"
          variant="green"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          }
        />

        <StatCard
          title="Có địa chỉ Email"
          value={customerStats.withEmail}
          description="Sẵn sàng nhận thông báo qua Email"
          variant="blue"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          }
        />

        <StatCard
          title="Khách VIP & Vàng"
          value={customerStats.vipCount}
          description="Nhóm khách hàng ưu tiên"
          variant="gold"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          }
        />

        <StatCard
          title="Kênh đang chọn"
          value={[sendInApp && 'In-App', sendEmail && 'Email'].filter(Boolean).join(' + ') || 'Chưa chọn'}
          description="Phát thông báo tới khách hàng"
          variant="neutral"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          }
        />
      </StatGrid>

      {/* ── 2. COMPOSER CARD (Style .table-card đồng bộ) ───────── */}
      <section className="table-card nmp-composer-card">
        <div className="nmp-card-head">
          <div>
            <h2>Soạn &amp; Gửi thông báo</h2>
            <p>Gửi trực tiếp tới khách hàng qua Email hoặc In-App</p>
          </div>
        </div>

        <form onSubmit={handleSend} className="nmp-form">
          <div className="nmp-row-3">
            <div className="nmp-field">
              <label>Kênh gửi thông báo</label>
              <div className="nmp-channel-row">
                <label className={`nmp-channel-pill ${sendInApp ? 'active' : ''}`}>
                  <input
                    type="checkbox"
                    checked={sendInApp}
                    onChange={(e) => setSendInApp(e.target.checked)}
                  />
                  <span>In-App (Realtime)</span>
                </label>
                <label className={`nmp-channel-pill ${sendEmail ? 'active' : ''}`}>
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                  />
                  <span>Email (Hòm thư)</span>
                </label>
              </div>
            </div>

            <div className="nmp-field">
              <label>Đối tượng nhận</label>
              <select
                value={recipientScope}
                onChange={(e) => setRecipientScope(e.target.value)}
              >
                <option value="ALL_CUSTOMERS">Tất cả khách hàng thành viên</option>
                <option value="CUSTOMER_TIER">Theo hạng thành viên</option>
                <option value="SPECIFIC_CUSTOMERS">Chọn khách hàng cụ thể</option>
                <option value="ROLE">Theo vai trò hệ thống</option>
              </select>
            </div>

            <div className="nmp-field">
              <label>Mức độ ưu tiên</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="NORMAL">Bình thường</option>
                <option value="HIGH">Quan trọng</option>
                <option value="URGENT">Khẩn cấp</option>
              </select>
            </div>
          </div>

          {recipientScope === 'CUSTOMER_TIER' && (
            <div className="nmp-field">
              <label>Chọn hạng thành viên</label>
              <select value={customerTier} onChange={(e) => setCustomerTier(e.target.value)}>
                <option value="VIP">VIP Kim Cương</option>
                <option value="GOLD">Vàng (GOLD)</option>
                <option value="SILVER">Bạc (SILVER)</option>
                <option value="BRONZE">Đồng (BRONZE)</option>
              </select>
            </div>
          )}

          {recipientScope === 'ROLE' && (
            <div className="nmp-field">
              <label>Chọn vai trò nhận</label>
              <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
                <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
                <option value="RECEPTIONIST">Lễ tân (RECEPTIONIST)</option>
                <option value="WAITER">Phục vụ (WAITER)</option>
                <option value="KITCHEN">Bếp (KITCHEN)</option>
                <option value="CASHIER">Thu ngân (CASHIER)</option>
                <option value="ALL">Toàn bộ hệ thống (ALL)</option>
              </select>
            </div>
          )}

          {recipientScope === 'SPECIFIC_CUSTOMERS' && (
            <div className="nmp-field">
              <label>
                Chọn khách hàng ({selectedCustomerIds.length} đã chọn)
              </label>
              <input
                type="text"
                placeholder="Tìm theo tên, SĐT hoặc email..."
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
              />
              <div className="nmp-cust-picker">
                {filteredCustomers.length === 0 ? (
                  <div className="nmp-cust-empty">Không tìm thấy khách hàng</div>
                ) : (
                  filteredCustomers.slice(0, 50).map((c) => (
                    <label key={c.id} className="nmp-cust-item">
                      <input
                        type="checkbox"
                        checked={selectedCustomerIds.includes(c.id)}
                        onChange={() => toggleCustomer(c.id)}
                      />
                      <div className="nmp-cust-info">
                        <strong>{c.name}</strong>
                        <span>
                          {c.phone || 'Chưa có SĐT'}
                          {c.email ? ` · ${c.email}` : ' · Chưa có Email'}
                        </span>
                      </div>
                      <span className={`nmp-tier-tag tier-${(c.tier || 'BRONZE').toLowerCase()}`}>
                        {c.tier || 'BRONZE'}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="nmp-row-2">
            <div className="nmp-field">
              <label>Tiêu đề thông báo <span className="req">*</span></label>
              <input
                type="text"
                placeholder="Nhập tiêu đề thông báo..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            {sendEmail && (
              <div className="nmp-field">
                <label>Email bổ sung (tùy chọn)</label>
                <input
                  type="email"
                  placeholder="VD: khachvanglai@gmail.com"
                  value={customEmail}
                  onChange={(e) => setCustomEmail(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="nmp-field">
            <label>Mẫu nội dung nhanh</label>
            <div className="nmp-templates">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  className="nmp-tpl-btn"
                  onClick={() => applyTemplate(tpl)}
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="nmp-field">
            <label>Nội dung thông báo <span className="req">*</span></label>
            <textarea
              rows="5"
              placeholder="Nhập nội dung gửi tới khách hàng..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>

          {feedback && (
            <div className={`nmp-feedback ${feedback.type}`}>{feedback.text}</div>
          )}

          <div className="nmp-actions-row">
            <button type="submit" className="nmp-submit-btn" disabled={sending}>
              {sending ? 'Đang gửi thông báo...' : 'Gửi thông báo ngay'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
