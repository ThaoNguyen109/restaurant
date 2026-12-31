import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LotusLogo } from './CustomerPage'
import {
  getMyCustomerProfile,
  updateMyCustomerProfile,
  changeMyCustomerPassword,
} from '../../services/customerService'
import { isAuthenticated, getRole, logout } from '../../utils/auth'
import '../../styles/pages/customer/customer-theme.css'
import '../../styles/pages/customer/CustomerPortal.css'

const TIER_INFO = {
  BRONZE: { label: 'Hạng Đồng', nextTarget: 2000000 },
  SILVER: { label: 'Hạng Bạc', nextTarget: 10000000 },
  GOLD:   { label: 'Hạng Vàng', nextTarget: 50000000 },
  VIP:    { label: 'VIP Kim Cương', nextTarget: 50000000 },
}

const ORDER_STATUS_MAP = {
  PENDING:   { label: 'Chờ xác nhận', cls: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'info' },
  PREPARING: { label: 'Đang chế biến', cls: 'warning' },
  SERVING:   { label: 'Đang phục vụ', cls: 'info' },
  COMPLETED: { label: 'Đã thanh toán', cls: 'success' },
  CANCELLED: { label: 'Đã hủy', cls: 'danger' },
}

const RES_STATUS_MAP = {
  PENDING:   { label: 'Chờ xác nhận', cls: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'info' },
  COMPLETED: { label: 'Đã hoàn thành', cls: 'success' },
  CANCELLED: { label: 'Đã hủy', cls: 'danger' },
  NO_SHOW:   { label: 'Không đến', cls: 'danger' },
}

const fmtVND = (n) => `${Number(n || 0).toLocaleString('vi-VN')} đ`

const fmtDate = (str) => {
  if (!str) return '—'
  const parts = String(str).split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return str
}

const fmtDateTime = (dt) => {
  if (!dt) return '—'
  try {
    return new Date(dt).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dt
  }
}

export default function CustomerProfilePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const validTabs = ['orders', 'reservations', 'profile', 'security']
  const tabParam = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState(validTabs.includes(tabParam) ? tabParam : 'orders') // 'orders' | 'reservations' | 'profile' | 'security'
  const [toast, setToast] = useState(null)

  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    birthday: '',
    gender: 'MALE',
    address: '',
  })
  const [savingProfile, setSavingProfile] = useState(false)

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [savingPwd, setSavingPwd] = useState(false)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  const loadProfile = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getMyCustomerProfile()
      setProfile(data)
      setEditForm({
        name: data.name || '',
        phone: data.phone || '',
        email: data.email || '',
        birthday: data.birthday || '',
        gender: data.gender || 'MALE',
        address: data.address || '',
      })
      if (data.name) {
        localStorage.setItem('userFullName', data.name)
      }
    } catch (err) {
      showToast(err.message || 'Không thể tải thông tin hội viên', 'error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const role = getRole()?.toUpperCase()
    if (!isAuthenticated() || (role !== 'CUSTOMER' && role !== 'ADMIN')) {
      sessionStorage.setItem('authMessage', 'Vui lòng đăng nhập tài khoản khách hàng để xem thông tin.')
      navigate('/customer/login', { replace: true })
      return
    }
    loadProfile()
  }, [navigate, loadProfile])

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!editForm.name.trim() || !editForm.phone.trim()) {
      showToast('Họ tên và số điện thoại không được để trống', 'error')
      return
    }
    setSavingProfile(true)
    try {
      const updated = await updateMyCustomerProfile({
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
        email: editForm.email.trim(),
        birthday: editForm.birthday || null,
        gender: editForm.gender,
        address: editForm.address.trim(),
      })
      setProfile(updated)
      localStorage.setItem('userFullName', updated.name)
      showToast('Đã cập nhật thông tin cá nhân thành công!')
    } catch (err) {
      showToast(err.message || 'Cập nhật thất bại', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (!pwdForm.currentPassword || !pwdForm.newPassword) {
      showToast('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới', 'error')
      return
    }
    if (pwdForm.newPassword.length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự', 'error')
      return
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      showToast('Xác nhận mật khẩu mới không khớp', 'error')
      return
    }
    setSavingPwd(true)
    try {
      await changeMyCustomerPassword(pwdForm.currentPassword, pwdForm.newPassword)
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      showToast('Đổi mật khẩu thành công!')
    } catch (err) {
      showToast(err.message || 'Đổi mật khẩu thất bại', 'error')
    } finally {
      setSavingPwd(false)
    }
  }

  const tierMeta = TIER_INFO[profile?.tier] || TIER_INFO.BRONZE
  const nextTierMeta = profile?.nextTier ? TIER_INFO[profile.nextTier] : null
  const progressPercent = profile
    ? profile.tier === 'VIP'
      ? 100
      : Math.min(100, Math.round((Number(profile.totalSpent || 0) / tierMeta.nextTarget) * 100))
    : 0

  return (
    <div className="cp-portal-page sv-theme">
      <div className="sv-ambient-bg" />
      <div className="sv-gold-pattern" />
      <nav className="cp-portal-nav">
        <Link to="/customer" className="cp-portal-brand">
          <LotusLogo size={34} />
          <div className="cp-portal-brand-text">
            <strong>Hoa Sen</strong>
            <small>Ẩm Thực Hà Thành · Tây Hồ</small>
          </div>
        </Link>

        <div className="cp-portal-nav-links">
          <Link to="/customer" className="cp-portal-nav-link">Trang chủ</Link>
          <Link to="/customer/menu" className="cp-portal-nav-link">Thực đơn</Link>
          <Link to="/customer/reservation" className="cp-portal-nav-link">Đặt bàn</Link>
          <Link to="/customer/profile" className="cp-portal-nav-link active">Tài khoản của tôi</Link>
          <button
            type="button"
            className="cp-portal-logout-btn"
            onClick={() => logout(null, '/customer')}
          >
            Đăng xuất
          </button>
        </div>
      </nav>

      <main className="cp-profile-container">
        {loading ? (
          <div className="cp-portal-card" style={{ textAlign: 'center', padding: '60px 20px', color: '#4b5563' }}>
            Đang tải hồ sơ hội viên...
          </div>
        ) : !profile ? (
          <div className="cp-portal-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
            <p>Không tìm thấy thông tin hội viên.</p>
            <Link to="/customer" className="cp-portal-nav-link active">Về trang chủ</Link>
          </div>
        ) : (
          <>
            {/* ── THẺ HỘI VIÊN LOTUS ── */}
            <section className="cp-member-hero-card">
              <div className="cp-member-top">
                <div className="cp-member-identity">
                  <div className="cp-member-avatar">
                    {profile.name ? profile.name.charAt(0).toUpperCase() : 'K'}
                  </div>
                  <div>
                    <div className="cp-member-eyebrow">Thẻ Hội Viên Nhà Hàng Hoa Sen</div>
                    <div className="cp-member-name-row">
                      <h1>{profile.name}</h1>
                      <span className="cp-member-code">#{profile.id}</span>
                      <span className="cp-member-code">@{profile.username}</span>
                    </div>
                  </div>
                </div>

                <div className="cp-member-tier-pill">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="#d97706" stroke="none">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                  </svg>
                  <span>{tierMeta.label}</span>
                </div>
              </div>

              <div className="cp-member-stats-grid">
                <div className="cp-member-stat-box">
                  <span>Điểm tích lũy hiện có</span>
                  <strong style={{ color: '#fde68a' }}>
                    {(profile.loyaltyPoints || 0).toLocaleString('vi-VN')} pts
                  </strong>
                </div>
                <div className="cp-member-stat-box">
                  <span>Tổng chi tiêu tích lũy</span>
                  <strong>{fmtVND(profile.totalSpent)}</strong>
                </div>
                <div className="cp-member-stat-box">
                  <span>Số lượt ghé thăm</span>
                  <strong>{profile.visitCount || 0} lần</strong>
                </div>
              </div>

              <div className="cp-tier-progress-box">
                <div className="cp-tier-progress-text">
                  {nextTierMeta ? (
                    <>
                      <span>
                        Tiến độ lên <strong>{nextTierMeta.label}</strong>
                      </span>
                      <span>
                        Còn <strong>{fmtVND(profile.amountToNextTier)}</strong>
                        {profile.visitsToNextTier != null && profile.visitsToNextTier > 0
                          ? ` (hoặc ${profile.visitsToNextTier} lượt ghé thăm)`
                          : ''}
                      </span>
                    </>
                  ) : (
                    <span>Quý khách đang ở hạng thành viên cao nhất tại Nhà Hàng Hoa Sen.</span>
                  )}
                </div>
                <div className="cp-tier-progress-track">
                  <div className="cp-tier-progress-fill" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>
            </section>

            {/* ── TABS ĐIỀU HƯỚNG ── */}
            <div className="cp-portal-tabs">
              <button
                type="button"
                className={`cp-portal-tab ${activeTab === 'orders' ? 'active' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                <span>Lịch sử hóa đơn</span>
                <span className="cp-portal-tab-count">{profile.orders?.length || 0}</span>
              </button>
              <button
                type="button"
                className={`cp-portal-tab ${activeTab === 'reservations' ? 'active' : ''}`}
                onClick={() => setActiveTab('reservations')}
              >
                <span>Lịch sử đặt bàn</span>
                <span className="cp-portal-tab-count">{profile.reservations?.length || 0}</span>
              </button>
              <button
                type="button"
                className={`cp-portal-tab ${activeTab === 'profile' ? 'active' : ''}`}
                onClick={() => setActiveTab('profile')}
              >
                <span>Thông tin cá nhân</span>
              </button>
              <button
                type="button"
                className={`cp-portal-tab ${activeTab === 'security' ? 'active' : ''}`}
                onClick={() => setActiveTab('security')}
              >
                <span>Tài khoản &amp; Mật khẩu</span>
              </button>
            </div>

            {/* ── TAB 1: LỊCH SỬ ĐƠN HÀNG ── */}
            {activeTab === 'orders' && (
              <section className="cp-portal-card">
                <div className="cp-portal-card-head">
                  <h2>Lịch sử dùng bữa &amp; tích điểm</h2>
                  <span style={{ fontSize: '13px', color: '#6b7280' }}>
                    Quy đổi: 10.000 đ = 1 điểm thưởng
                  </span>
                </div>

                {!profile.orders || profile.orders.length === 0 ? (
                  <div className="cp-portal-empty">
                    <p>Quý khách chưa có hóa đơn dùng bữa nào được ghi nhận trên tài khoản.</p>
                    <Link to="/customer/menu" className="cp-portal-nav-link active">
                      Khám phá thực đơn ngay
                    </Link>
                  </div>
                ) : (
                  <div className="cp-order-history-list">
                    {profile.orders.map((ord) => {
                      const st = ORDER_STATUS_MAP[ord.status] || { label: ord.status, cls: 'info' }
                      return (
                        <div key={ord.id} className="cp-order-history-item">
                          <div className="cp-order-history-top">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <strong style={{ color: '#1b4332', fontSize: '15px' }}>Đơn #{ord.id}</strong>
                              <span style={{ color: '#6b7280', fontSize: '13px' }}>
                                Bàn {ord.tableNumber || '?'} • {fmtDateTime(ord.createdAt)}
                              </span>
                            </div>
                            <span className={`cp-status-chip ${st.cls}`}>{st.label}</span>
                          </div>

                          {ord.items && ord.items.length > 0 && (
                            <div className="cp-order-items-mini">
                              {ord.items.map((item) => (
                                <span key={item.id} className="cp-order-item-chip">
                                  {item.quantity}× {item.itemName} ({fmtVND(item.subtotal)})
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="cp-order-history-bottom">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              {ord.pointsEarned > 0 && (
                                <span className="cp-points-earned-pill">
                                  +{ord.pointsEarned} điểm thưởng
                                </span>
                              )}
                              {ord.promotionCode && (
                                <span style={{ fontSize: '12.5px', color: '#059669', fontWeight: 600 }}>
                                  Voucher {ord.promotionCode} (-{fmtVND(ord.discountAmount)})
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#1b4332' }}>
                              Tổng thanh toán: {fmtVND(ord.finalAmount ?? ord.totalAmount)}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ── TAB 2: LỊCH SỬ ĐẶT BÀN ── */}
            {activeTab === 'reservations' && (
              <section className="cp-portal-card">
                <div className="cp-portal-card-head">
                  <h2>Lịch sử đặt bàn của quý khách</h2>
                  <Link to="/customer/reservation" className="cp-portal-nav-link active">
                    + Đặt bàn mới
                  </Link>
                </div>

                {!profile.reservations || profile.reservations.length === 0 ? (
                  <div className="cp-portal-empty">
                    <p>Quý khách chưa có lịch sử đặt bàn nào gắn với số điện thoại này.</p>
                    <Link to="/customer/reservation" className="cp-portal-nav-link active">
                      Đặt bàn trực tuyến ngay
                    </Link>
                  </div>
                ) : (
                  <div className="cp-order-history-list">
                    {profile.reservations.map((r) => {
                      const st = RES_STATUS_MAP[r.status] || { label: r.status, cls: 'info' }
                      return (
                        <div key={r.id} className="cp-order-history-item">
                          <div className="cp-order-history-top">
                            <div>
                              <strong style={{ color: '#1b4332' }}>
                                Ngày {fmtDate(r.reservationDate)} lúc {String(r.reservationTime || '').slice(0, 5)}
                              </strong>
                              <div style={{ fontSize: '13px', color: '#4b5563', marginTop: 3 }}>
                                {r.numberOfGuests} khách
                                {r.tableNumber ? ` • Bàn ${r.tableNumber}` : ' • Chờ sắp xếp bàn'}
                              </div>
                            </div>
                            <span className={`cp-status-chip ${st.cls}`}>{st.label}</span>
                          </div>
                          {r.note && (
                            <div style={{ fontSize: '13px', color: '#6b7280' }}>
                              Ghi chú: {r.note}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ── TAB 3: THÔNG TIN CÁ NHÂN ── */}
            {activeTab === 'profile' && (
              <section className="cp-portal-card">
                <div className="cp-portal-card-head">
                  <h2>Cập nhật thông tin cá nhân</h2>
                </div>

                <form className="cp-auth-form" onSubmit={handleSaveProfile} style={{ maxWidth: 680 }}>
                  <div className="cp-auth-grid-2">
                    <div className="cp-auth-field">
                      <label>Họ và tên <span>*</span></label>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="cp-auth-field">
                      <label>Số điện thoại <span>*</span></label>
                      <input
                        type="tel"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="cp-auth-grid-2">
                    <div className="cp-auth-field">
                      <label>Email</label>
                      <input
                        type="email"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      />
                    </div>
                    <div className="cp-auth-field">
                      <label>Ngày sinh</label>
                      <input
                        type="date"
                        value={editForm.birthday}
                        onChange={(e) => setEditForm({ ...editForm, birthday: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="cp-auth-grid-2">
                    <div className="cp-auth-field">
                      <label>Giới tính</label>
                      <select
                        value={editForm.gender}
                        onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                      >
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>
                    <div className="cp-auth-field">
                      <label>Địa chỉ</label>
                      <input
                        type="text"
                        placeholder="Số nhà, đường, quận/huyện..."
                        value={editForm.address}
                        onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <button type="submit" className="cp-auth-submit" style={{ padding: '0 24px' }} disabled={savingProfile}>
                      {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* ── TAB 4: TÀI KHOẢN & ĐỔI MẬT KHẨU ── */}
            {activeTab === 'security' && (
              <section className="cp-portal-card">
                <div className="cp-portal-card-head">
                  <h2>Thông tin tài khoản &amp; Bảo mật</h2>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 12,
                    marginBottom: 24,
                  }}
                >
                  <div style={{ padding: '12px 16px', background: '#f8faf9', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Tên đăng nhập</div>
                    <strong style={{ color: '#1b4332' }}>@{profile.username}</strong>
                  </div>
                  <div style={{ padding: '12px 16px', background: '#f8faf9', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Trạng thái tài khoản</div>
                    <strong style={{ color: '#059669' }}>
                      {profile.accountStatus === 'ACTIVE' ? 'Đang hoạt động' : profile.accountStatus}
                    </strong>
                  </div>
                  <div style={{ padding: '12px 16px', background: '#f8faf9', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Đăng nhập gần nhất</div>
                    <strong style={{ color: '#1f2937' }}>{fmtDateTime(profile.lastLogin)}</strong>
                  </div>
                </div>

                <form className="cp-auth-form" onSubmit={handleChangePassword} style={{ maxWidth: 460 }}>
                  <h3 style={{ margin: '0 0 4px', fontSize: 16, color: '#1b4332' }}>Đổi mật khẩu</h3>
                  <div className="cp-auth-field">
                    <label>Mật khẩu hiện tại <span>*</span></label>
                    <input
                      type="password"
                      value={pwdForm.currentPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                      required
                    />
                  </div>
                  <div className="cp-auth-field">
                    <label>Mật khẩu mới <span>*</span></label>
                    <input
                      type="password"
                      placeholder="Ít nhất 6 ký tự"
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                      required
                    />
                  </div>
                  <div className="cp-auth-field">
                    <label>Xác nhận mật khẩu mới <span>*</span></label>
                    <input
                      type="password"
                      value={pwdForm.confirmPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <button type="submit" className="cp-auth-submit" style={{ padding: '0 24px' }} disabled={savingPwd}>
                      {savingPwd ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </>
        )}
      </main>

      {toast && (
        <div className={`cp-portal-toast ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  )
}
