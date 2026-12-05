import React, { useState, useEffect, useMemo } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import AdminFilterCard from '../../components/admin/AdminFilterCard'
import '../../styles/pages/admin/AdminPages.css'
import '../../styles/pages/admin/CustomersPage.css'
import {
  getCustomers,
  getCustomerStats,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  addCustomerPoints,
  createCustomerAccount,
  updateCustomerAccountStatus,
  resetCustomerAccountPassword,
} from '../../services/customerService'

const TierIcon = ({ tier, size = 14 }) => {
  if (tier === 'VIP') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
      </svg>
    )
  }
  if (tier === 'GOLD') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none" style={{ flexShrink: 0 }}>
        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
      </svg>
    )
  }
  if (tier === 'SILVER') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    )
  }
  // BRONZE
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </svg>
  )
}

const TIER_CONFIG = {
  BRONZE: { label: 'Đồng', color: '#b45309', bg: '#fef3c7', border: '#fde68a' },
  SILVER: { label: 'Bạc', color: '#475569', bg: '#f1f5f9', border: '#e2e8f0' },
  GOLD:   { label: 'Vàng', color: '#d97706', bg: '#fffbeb', border: '#fef08a' },
  VIP:    { label: 'VIP Kim Cương', color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
}

const formatBirthDate = (str) => {
  if (!str) return ''
  const parts = str.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return str
}

const GENDER_LABEL = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
}

const INITIAL_FORM = {
  name: '',
  phone: '',
  email: '',
  birthday: '',
  gender: 'MALE',
  address: '',
  tier: 'BRONZE',
  loyaltyPoints: 0,
  note: '',
  status: 'ACTIVE',
  createAccount: false,
  username: '',
  password: '',
  accountStatus: 'ACTIVE',
}

const formatDateTime = (dtStr) => {
  if (!dtStr) return 'Chưa có'
  try {
    return new Date(dtStr).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dtStr
  }
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTier, setSelectedTier] = useState('ALL') // 'ALL' | 'BRONZE' | 'SILVER' | 'GOLD' | 'VIP'
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)

  // Modal create/edit
  const [showModal, setShowModal] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Detail modal
  const [detailCustomer, setDetailCustomer] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Delete modal
  const [customerToDelete, setCustomerToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Quick points modal
  const [pointsModalCustomer, setPointsModalCustomer] = useState(null)
  const [pointsOrderAmount, setPointsOrderAmount] = useState('')
  const [addingPoints, setAddingPoints] = useState(false)

  // Account management modals
  const [accountModalCustomer, setAccountModalCustomer] = useState(null)
  const [accForm, setAccForm] = useState({ username: '', password: '', status: 'ACTIVE' })
  const [accError, setAccError] = useState('')
  const [savingAcc, setSavingAcc] = useState(false)

  const [resetPwdCustomer, setResetPwdCustomer] = useState(null)
  const [newAccPwd, setNewAccPwd] = useState('')
  const [confirmAccPwd, setConfirmAccPwd] = useState('')
  const [resetPwdErr, setResetPwdErr] = useState('')
  const [resettingPwd, setResettingPwd] = useState(false)

  // Toast
  const [toast, setToast] = useState(null)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  // Load stats
  const fetchStats = async () => {
    try {
      const data = await getCustomerStats()
      setStats(data)
    } catch (err) {
      console.error('Lỗi khi tải thống kê:', err)
    }
  }

  // Load customer list
  const fetchCustomers = async (targetPage = page) => {
    setLoading(true)
    try {
      const res = await getCustomers({
        keyword: searchTerm,
        tier: selectedTier === 'ALL' ? '' : selectedTier,
        page: targetPage,
        size: 10,
      })
      setCustomers(res.content || [])
      setTotalPages(res.totalPages || 0)
      setTotalElements(res.totalElements || 0)
      setPage(targetPage)
    } catch (err) {
      console.error('Lỗi khi tải khách hàng:', err)
      showToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()
  }, [])

  useEffect(() => {
    fetchCustomers(0)
  }, [searchTerm, selectedTier])

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingCustomer(null)
    setFormData(INITIAL_FORM)
    setFormError('')
    setShowModal(true)
  }

  // Open Edit Modal
  const handleOpenEdit = (customer) => {
    setEditingCustomer(customer)
    setFormData({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      birthday: customer.birthday || '',
      gender: customer.gender || 'MALE',
      address: customer.address || '',
      tier: customer.tier || 'BRONZE',
      loyaltyPoints: customer.loyaltyPoints || 0,
      note: customer.note || '',
      status: customer.status || 'ACTIVE',
      createAccount: false,
      username: customer.username || '',
      password: '',
      accountStatus: customer.accountStatus || 'ACTIVE',
    })
    setFormError('')
    setShowModal(true)
  }

  // Submit Create / Edit
  const handleSubmitForm = async (e) => {
    e.preventDefault()
    if (!formData.name.trim()) {
      setFormError('Vui lòng nhập họ và tên khách hàng')
      return
    }

    const wantCreateAccount = (!editingCustomer || !editingCustomer.hasAccount) && formData.createAccount
    if (wantCreateAccount) {
      if (!formData.username.trim() || formData.username.trim().length < 3) {
        setFormError('Tên đăng nhập tài khoản phải có ít nhất 3 ký tự')
        return
      }
      if (!formData.password || formData.password.length < 6) {
        setFormError('Mật khẩu tài khoản phải có ít nhất 6 ký tự')
        return
      }
    }
    if (editingCustomer?.hasAccount && formData.password && formData.password.length < 6) {
      setFormError('Mật khẩu mới phải có ít nhất 6 ký tự')
      return
    }

    const payload = {
      name: formData.name,
      phone: formData.phone,
      email: formData.email,
      birthday: formData.birthday || null,
      gender: formData.gender,
      address: formData.address,
      tier: formData.tier,
      loyaltyPoints: formData.loyaltyPoints,
      note: formData.note,
      status: formData.status,
    }

    if (wantCreateAccount) {
      payload.username = formData.username.trim()
      payload.password = formData.password
      payload.accountStatus = formData.accountStatus
    } else if (editingCustomer?.hasAccount) {
      payload.accountStatus = formData.accountStatus
      if (formData.password) {
        payload.password = formData.password
      }
    }

    setSaving(true)
    setFormError('')
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, payload)
        showToast('Cập nhật khách hàng thành công!')
      } else {
        await createCustomer(payload)
        showToast('Tạo mới khách hàng thành công!')
      }
      setShowModal(false)
      fetchCustomers(page)
      fetchStats()
    } catch (err) {
      setFormError(err.message || 'Có lỗi xảy ra, vui lòng thử lại!')
    } finally {
      setSaving(false)
    }
  }

  // View Customer Detail
  const handleViewDetail = async (id) => {
    setLoadingDetail(true)
    try {
      const data = await getCustomerById(id)
      setDetailCustomer(data)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setLoadingDetail(false)
    }
  }

  // Delete Customer
  const handleDeleteCustomer = async () => {
    if (!customerToDelete) return
    setDeleting(true)
    try {
      await deleteCustomer(customerToDelete.id)
      showToast(`Đã xóa khách hàng: ${customerToDelete.name}`)
      setCustomerToDelete(null)
      fetchCustomers(0)
      fetchStats()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  // Add Points
  const handleAddPoints = async (e) => {
    e.preventDefault()
    if (!pointsModalCustomer || !pointsOrderAmount) return
    setAddingPoints(true)
    try {
      await addCustomerPoints(pointsModalCustomer.id, Number(pointsOrderAmount))
      showToast(`Đã tích điểm cho ${pointsModalCustomer.name}!`)
      setPointsModalCustomer(null)
      setPointsOrderAmount('')
      fetchCustomers(page)
      fetchStats()
      if (detailCustomer && detailCustomer.id === pointsModalCustomer.id) {
        handleViewDetail(detailCustomer.id)
      }
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setAddingPoints(false)
    }
  }

  // Open Create Account Modal
  const handleOpenCreateAccount = (customer) => {
    setAccountModalCustomer(customer)
    setAccForm({
      username: customer.phone || (customer.email ? customer.email.split('@')[0] : ''),
      password: '',
      status: 'ACTIVE',
    })
    setAccError('')
  }

  const handleSubmitCreateAccount = async (e) => {
    e.preventDefault()
    setAccError('')
    if (!accForm.username.trim() || accForm.username.trim().length < 3) {
      setAccError('Tên đăng nhập phải có ít nhất 3 ký tự')
      return
    }
    if (!accForm.password || accForm.password.length < 6) {
      setAccError('Mật khẩu phải có ít nhất 6 ký tự')
      return
    }
    setSavingAcc(true)
    try {
      const updated = await createCustomerAccount(accountModalCustomer.id, {
        username: accForm.username.trim(),
        password: accForm.password,
        status: accForm.status,
      })
      showToast(`Đã tạo tài khoản @${updated.username} cho ${accountModalCustomer.name}!`)
      setAccountModalCustomer(null)
      fetchCustomers(page)
      if (detailCustomer && detailCustomer.id === updated.id) {
        setDetailCustomer(updated)
      }
    } catch (err) {
      setAccError(err.message || 'Không thể tạo tài khoản')
    } finally {
      setSavingAcc(false)
    }
  }

  const handleToggleAccountStatus = async (customer) => {
    const nextStatus = customer.accountStatus === 'ACTIVE' ? 'LOCKED' : 'ACTIVE'
    try {
      const updated = await updateCustomerAccountStatus(customer.id, nextStatus)
      showToast(
        nextStatus === 'ACTIVE'
          ? `Đã mở khóa tài khoản @${customer.username}`
          : `Đã khóa tài khoản @${customer.username}`
      )
      fetchCustomers(page)
      if (detailCustomer && detailCustomer.id === customer.id) {
        setDetailCustomer(updated)
      }
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật trạng thái tài khoản', 'error')
    }
  }

  const handleSubmitResetPassword = async (e) => {
    e.preventDefault()
    setResetPwdErr('')
    if (!newAccPwd || newAccPwd.length < 6) {
      setResetPwdErr('Mật khẩu mới phải có ít nhất 6 ký tự')
      return
    }
    if (newAccPwd !== confirmAccPwd) {
      setResetPwdErr('Xác nhận mật khẩu không khớp')
      return
    }
    setResettingPwd(true)
    try {
      await resetCustomerAccountPassword(resetPwdCustomer.id, newAccPwd)
      showToast(`Đã đặt lại mật khẩu cho @${resetPwdCustomer.username}!`)
      setResetPwdCustomer(null)
      setNewAccPwd('')
      setConfirmAccPwd('')
    } catch (err) {
      setResetPwdErr(err.message || 'Không thể đặt lại mật khẩu')
    } finally {
      setResettingPwd(false)
    }
  }

  const formatVND = (num) => {
    return Number(num || 0).toLocaleString('vi-VN') + ' đ'
  }

  return (
    <AdminLayout
      title="Quản lý khách hàng"
      subtitle="Khách hàng"
      actions={
        <button className="primary-btn" onClick={handleOpenCreate}>
          + Thêm khách hàng
        </button>
      }
    >
      <div className="cust-page-container">
        {/* ── UNIFIED FILTER CARD ── */}
        <AdminFilterCard
          searchPlaceholder="Tìm theo tên khách hàng, số điện thoại, email..."
          searchValue={searchTerm}
          onSearchChange={(val) => {
            setSearchTerm(val)
            setPage(0)
          }}
          onReset={() => {
            setSelectedTier('ALL')
            setSearchTerm('')
            setPage(0)
          }}
          hasActiveFilters={Boolean(searchTerm || selectedTier !== 'ALL')}
          totalResults={totalElements}
          filters={[
            {
              id: 'tier',
              label: 'Hạng thành viên',
              value: selectedTier,
              onChange: (val) => {
                setSelectedTier(val)
                setPage(0)
              },
              defaultValue: 'ALL',
              options: [
                { value: 'ALL', label: 'Tất cả hạng', count: stats?.totalCustomers },
                { value: 'BRONZE', label: 'Đồng', count: stats?.bronzeCount || 0 },
                { value: 'SILVER', label: 'Bạc', count: stats?.silverCount || 0 },
                { value: 'GOLD', label: 'Vàng', count: stats?.goldCount || 0 },
                { value: 'VIP', label: 'VIP Kim Cương', count: stats?.vipCount || 0 },
              ],
            },
          ]}
        />

        {/* ── BẢNG DỮ LIỆU ĐỒNG BỘ ── */}
        <div className="table-card cust-table-card">
          <div className="cust-table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '50px' }}>Mã KH</th>
                  <th style={{ minWidth: '150px' }}>Khách hàng</th>
                  <th style={{ minWidth: '130px' }}>Liên hệ</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Tài khoản</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Hạng thẻ</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Điểm tích lũy</th>
                  <th style={{ whiteSpace: 'nowrap' }}>Tổng chi tiêu</th>
                  <th style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>Số lần đến</th>
                  <th style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>Trạng thái</th>
                  <th style={{ textAlign: 'right', width: '210px', whiteSpace: 'nowrap' }}>Hành động</th>
                </tr>
              </thead>
              <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="cust-empty-cell">
                    <div className="cust-inline-spinner" /> Đang tải danh sách khách hàng...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="10" className="cust-empty-cell">
                    Không tìm thấy khách hàng nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const tierInfo = TIER_CONFIG[c.tier] || TIER_CONFIG.BRONZE
                  const isActive = c.status === 'ACTIVE'

                  return (
                    <tr
                      key={c.id}
                      className="clickable-row"
                      onClick={() => handleViewDetail(c.id)}
                      title="Bấm vào hàng để xem chi tiết và chỉnh sửa"
                    >
                      {/* ID */}
                      <td className="cust-col-code">#{c.id}</td>

                      {/* Khách hàng */}
                      <td>
                        <div className="cust-name-cell">
                          <strong className="cust-full-name">
                            {c.name}
                          </strong>
                          <div className="cust-sub-details">
                            {c.gender && (
                              <span className="cust-tag-gender">{GENDER_LABEL[c.gender] || c.gender}</span>
                            )}
                            {c.birthday && (
                              <span className="cust-birth-meta">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                  <line x1="16" y1="2" x2="16" y2="6" />
                                  <line x1="8" y1="2" x2="8" y2="6" />
                                  <line x1="3" y1="10" x2="21" y2="10" />
                                </svg>
                                {formatBirthDate(c.birthday)}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Liên hệ */}
                      <td>
                        <div className="cust-contact-block">
                          <span className="cust-phone-num">{c.phone || '—'}</span>
                          {c.email && <span className="cust-email-str">{c.email}</span>}
                        </div>
                      </td>

                      {/* Tài khoản đăng nhập */}
                      <td>
                        {c.hasAccount ? (
                          <div className="cust-acc-cell">
                            <span className="cust-acc-username">@{c.username}</span>
                            <span
                              className={`cust-acc-badge ${
                                c.accountStatus === 'ACTIVE'
                                  ? 'active'
                                  : c.accountStatus === 'LOCKED'
                                    ? 'locked'
                                    : 'inactive'
                              }`}
                            >
                              {c.accountStatus === 'ACTIVE'
                                ? 'Đang mở'
                                : c.accountStatus === 'LOCKED'
                                  ? 'Đã khóa'
                                  : 'Ngừng'}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="cust-create-acc-chip"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleOpenCreateAccount(c)
                            }}
                            title="Cấp tài khoản đăng nhập cho khách hàng"
                          >
                            + Tạo TK
                          </button>
                        )}
                      </td>

                      {/* Hạng thẻ */}
                      <td>
                        <span
                          className="cust-tier-pill"
                          style={{
                            color: tierInfo.color,
                            background: tierInfo.bg,
                            borderColor: tierInfo.border,
                          }}
                        >
                          <TierIcon tier={c.tier} size={13} /> {tierInfo.label}
                        </span>
                      </td>

                      {/* Điểm tích lũy */}
                      <td>
                        <div className="cust-points-row">
                          <strong className="cust-points-num">
                            {(c.loyaltyPoints || 0).toLocaleString('vi-VN')}
                          </strong>
                          <button
                            type="button"
                            className="cust-add-pts-btn"
                            title="Tích thêm điểm thưởng"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPointsModalCustomer(c)
                              setPointsOrderAmount('')
                            }}
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Tổng chi tiêu */}
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong className="price" style={{ whiteSpace: 'nowrap' }}>
                          {formatVND(c.totalSpent)}
                        </strong>
                      </td>

                      {/* Số lần đến */}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span className="cust-visits-badge">{c.visitCount || 0} lần</span>
                      </td>

                      {/* Trạng thái */}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span
                          className={`status-badge ${
                            isActive ? 'status-active' : c.status === 'BLOCKED' ? 'status-low' : 'status-inactive'
                          }`}
                        >
                          {isActive ? 'Hoạt động' : c.status === 'BLOCKED' ? 'Tạm khóa' : 'Ngừng'}
                        </span>
                      </td>

                      {/* Hành động */}
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div className="cust-tbl-actions">
                          {c.hasAccount && (
                            <>
                              <button
                                type="button"
                                className="cust-action-btn pwd"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setResetPwdCustomer(c)
                                  setNewAccPwd('')
                                  setConfirmAccPwd('')
                                  setResetPwdErr('')
                                }}
                                title="Đổi mật khẩu tài khoản khách hàng"
                              >
                                Đổi MK
                              </button>
                              <button
                                type="button"
                                className={`cust-action-btn ${c.accountStatus === 'ACTIVE' ? 'lock' : 'unlock'}`}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleToggleAccountStatus(c)
                                }}
                                title={c.accountStatus === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                              >
                                {c.accountStatus === 'ACTIVE' ? 'Khóa' : 'Mở'}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="cust-action-btn edit"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleOpenEdit(c)
                            }}
                            title="Chỉnh sửa thông tin"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="cust-action-btn danger"
                            onClick={(e) => {
                              e.stopPropagation()
                              setCustomerToDelete(c)
                            }}
                            title="Xóa khách hàng"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
          </div>

          {/* Phân trang */}
          {totalPages > 1 && (
            <div className="cust-pagination-bar">
              <span className="cust-pagination-info">
                Hiển thị {customers.length} / {totalElements} khách hàng
              </span>
              <div className="cust-pagination-ctrls">
                <button
                  type="button"
                  className="cust-page-nav-btn"
                  disabled={page === 0}
                  onClick={() => fetchCustomers(page - 1)}
                >
                  ← Trước
                </button>
                <span className="cust-page-current">
                  Trang {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  className="cust-page-nav-btn"
                  disabled={page >= totalPages - 1}
                  onClick={() => fetchCustomers(page + 1)}
                >
                  Sau →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── MODAL THÊM / CHỈNH SỬA KHÁCH HÀNG ── */}
        {showModal && (
          <div className="cust-modal-backdrop" onClick={() => !saving && setShowModal(false)}>
            <div className="cust-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="cust-modal-header">
                <h3>{editingCustomer ? 'Chỉnh sửa thông tin khách hàng' : 'Thêm mới khách hàng'}</h3>
                <button
                  type="button"
                  className="cust-modal-close"
                  onClick={() => setShowModal(false)}
                  aria-label="Đóng"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {formError && <div className="cust-form-alert">{formError}</div>}

              <form onSubmit={handleSubmitForm} className="cust-modal-form-wrap">
                <div className="cust-modal-form-fields">
                  <div className="cust-form-grid two-col">
                    <div className="cust-form-item">
                      <label>Họ và tên <span className="req">*</span></label>
                      <input
                        type="text"
                        required
                        placeholder="Nguyễn Văn An"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      />
                    </div>

                    <div className="cust-form-item">
                      <label>Số điện thoại</label>
                      <input
                        type="tel"
                        placeholder="0901234567"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="cust-form-grid two-col">
                    <div className="cust-form-item">
                      <label>Email</label>
                      <input
                        type="email"
                        placeholder="example@gmail.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>

                    <div className="cust-form-item">
                      <label>Ngày sinh</label>
                      <input
                        type="date"
                        value={formData.birthday}
                        onChange={(e) => setFormData({ ...formData, birthday: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="cust-form-grid two-col">
                    <div className="cust-form-item">
                      <label>Giới tính</label>
                      <select
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      >
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                      </select>
                    </div>

                    <div className="cust-form-item">
                      <label>Hạng thẻ thành viên</label>
                      <select
                        value={formData.tier}
                        onChange={(e) => setFormData({ ...formData, tier: e.target.value })}
                      >
                        <option value="BRONZE">Hạng Đồng (Mặc định)</option>
                        <option value="SILVER">Hạng Bạc (≥2M hoặc ≥10 lần)</option>
                        <option value="GOLD">Hạng Vàng (≥10M hoặc ≥30 lần)</option>
                        <option value="VIP">VIP Kim Cương (≥50M / Chỉ định)</option>
                      </select>
                    </div>
                  </div>

                  <div className="cust-form-grid two-col">
                    <div className="cust-form-item">
                      <label>Điểm tích lũy (Lotus Points)</label>
                      <input
                        type="number"
                        min="0"
                        value={formData.loyaltyPoints}
                        onChange={(e) =>
                          setFormData({ ...formData, loyaltyPoints: parseInt(e.target.value) || 0 })
                        }
                      />
                    </div>

                    <div className="cust-form-item">
                      <label>Trạng thái tài khoản</label>
                      <select
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      >
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="INACTIVE">Ngừng hoạt động</option>
                        <option value="BLOCKED">Tạm khóa</option>
                      </select>
                    </div>
                  </div>

                  <div className="cust-form-item">
                    <label>Địa chỉ</label>
                    <input
                      type="text"
                      placeholder="Số nhà, đường, quận/huyện..."
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>

                  <div className="cust-form-item">
                    <label>Ghi chú (Sở thích, món ưa chuộng, dị ứng...)</label>
                    <textarea
                      rows="2"
                      placeholder="VD: Thích ngồi bàn gần cửa sổ, hay đi cùng gia đình..."
                      value={formData.note}
                      onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                    />
                  </div>

                  {/* Tài khoản đăng nhập khách hàng */}
                  <div className="cust-form-account-box">
                    {editingCustomer?.hasAccount ? (
                      <>
                        <div className="cust-form-account-toggle">
                          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e3527' }}>
                            Tài khoản đăng nhập: <span style={{ color: '#059669' }}>@{editingCustomer.username}</span>
                          </span>
                        </div>
                        <div className="cust-form-grid two-col">
                          <div className="cust-form-item">
                            <label>Trạng thái đăng nhập</label>
                            <select
                              value={formData.accountStatus}
                              onChange={(e) => setFormData({ ...formData, accountStatus: e.target.value })}
                            >
                              <option value="ACTIVE">Đang hoạt động</option>
                              <option value="LOCKED">Tạm khóa</option>
                              <option value="INACTIVE">Ngừng</option>
                            </select>
                          </div>
                          <div className="cust-form-item">
                            <label>Đổi mật khẩu mới (nếu cần)</label>
                            <input
                              type="password"
                              placeholder="Để trống nếu giữ nguyên"
                              value={formData.password}
                              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="cust-form-account-toggle">
                          <label>
                            <input
                              type="checkbox"
                              checked={formData.createAccount}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  createAccount: e.target.checked,
                                  username:
                                    e.target.checked && !prev.username
                                      ? prev.phone || (prev.email ? prev.email.split('@')[0] : '')
                                      : prev.username,
                                }))
                              }
                            />
                            <span>Tạo tài khoản đăng nhập cho khách hàng</span>
                          </label>
                        </div>
                        {formData.createAccount && (
                          <div className="cust-form-grid two-col">
                            <div className="cust-form-item">
                              <label>Tên đăng nhập <span className="req">*</span></label>
                              <input
                                type="text"
                                placeholder="vd: 0901234561"
                                value={formData.username}
                                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                              />
                            </div>
                            <div className="cust-form-item">
                              <label>Mật khẩu khởi tạo <span className="req">*</span></label>
                              <input
                                type="password"
                                placeholder="Ít nhất 6 ký tự"
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="cust-modal-footer">
                  <button
                    type="button"
                    className="cust-btn-secondary"
                    onClick={() => setShowModal(false)}
                    disabled={saving}
                  >
                    Hủy bỏ
                  </button>
                  <button type="submit" className="cust-btn-primary" disabled={saving}>
                    {saving ? 'Đang lưu...' : editingCustomer ? 'Lưu thay đổi' : 'Tạo khách hàng'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL CHI TIẾT KHÁCH HÀNG & LỊCH SỬ ĐƠN ── */}
        {detailCustomer && (
          <div className="cust-modal-backdrop" onClick={() => setDetailCustomer(null)}>
            <div className="cust-modal-card detail" onClick={(e) => e.stopPropagation()}>
              <div className="cust-modal-header">
                <div className="cust-detail-head-info">
                  <div className="cust-detail-avatar">
                    {detailCustomer.name ? detailCustomer.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <h3>{detailCustomer.name}</h3>
                    <div className="cust-detail-tags">
                      <span
                        className="cust-tier-pill"
                        style={{
                          color: (TIER_CONFIG[detailCustomer.tier] || TIER_CONFIG.BRONZE).color,
                          background: (TIER_CONFIG[detailCustomer.tier] || TIER_CONFIG.BRONZE).bg,
                          borderColor: (TIER_CONFIG[detailCustomer.tier] || TIER_CONFIG.BRONZE).border,
                        }}
                      >
                        <TierIcon tier={detailCustomer.tier} size={13} />{' '}
                        {(TIER_CONFIG[detailCustomer.tier] || TIER_CONFIG.BRONZE).label}
                      </span>
                      <span className="cust-detail-id-chip">#{detailCustomer.id}</span>
                      <span
                        className={`status-badge ${
                          detailCustomer.status === 'ACTIVE'
                            ? 'status-active'
                            : detailCustomer.status === 'BLOCKED'
                              ? 'status-low'
                              : 'status-inactive'
                        }`}
                      >
                        {detailCustomer.status === 'ACTIVE'
                          ? 'Hoạt động'
                          : detailCustomer.status === 'BLOCKED'
                            ? 'Tạm khóa'
                            : 'Ngừng'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="cust-modal-close"
                  onClick={() => setDetailCustomer(null)}
                  aria-label="Đóng"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <div className="cust-modal-body">
                {/* 3 Metric Summary */}
                <div className="cust-metric-summary">
                  <div className="cust-metric-box spent">
                    <span>Tổng chi tiêu</span>
                    <strong>{formatVND(detailCustomer.totalSpent)}</strong>
                  </div>
                  <div className="cust-metric-box points">
                    <span>Điểm tích lũy</span>
                    <strong>
                      {(detailCustomer.loyaltyPoints || 0).toLocaleString('vi-VN')} pts
                    </strong>
                  </div>
                  <div className="cust-metric-box visits">
                    <span>Lượt ghé thăm</span>
                    <strong>{detailCustomer.visitCount || 0} lần</strong>
                  </div>
                </div>

                {/* Thông tin cá nhân */}
                <div className="cust-detail-section">
                  <h4>Thông tin cá nhân</h4>
                  <div className="cust-info-grid">
                    <div className="cust-info-item">
                      <span className="cust-info-label">Số điện thoại</span>
                      <span className="cust-info-value">{detailCustomer.phone || 'Chưa cập nhật'}</span>
                    </div>
                    <div className="cust-info-item">
                      <span className="cust-info-label">Email</span>
                      <span className="cust-info-value">{detailCustomer.email || 'Chưa cập nhật'}</span>
                    </div>
                    <div className="cust-info-item">
                      <span className="cust-info-label">Giới tính</span>
                      <span className="cust-info-value">
                        {GENDER_LABEL[detailCustomer.gender] || detailCustomer.gender || '—'}
                      </span>
                    </div>
                    <div className="cust-info-item">
                      <span className="cust-info-label">Ngày sinh</span>
                      <span className="cust-info-value">
                        {detailCustomer.birthday ? formatBirthDate(detailCustomer.birthday) : '—'}
                      </span>
                    </div>
                    <div className="cust-info-item full">
                      <span className="cust-info-label">Địa chỉ</span>
                      <span className="cust-info-value">{detailCustomer.address || 'Chưa cập nhật'}</span>
                    </div>
                    {detailCustomer.note && (
                      <div className="cust-info-item full">
                        <span className="cust-info-label">Ghi chú phục vụ</span>
                        <p className="cust-note-box">{detailCustomer.note}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tài khoản đăng nhập khách hàng */}
                <div className="cust-detail-section">
                  <h4>Tài khoản đăng nhập</h4>
                  <div className="cust-detail-account-card">
                    {detailCustomer.hasAccount ? (
                      <>
                        <div className="cust-detail-account-info">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong style={{ color: '#1e3527', fontSize: '0.92rem' }}>
                              @{detailCustomer.username}
                            </strong>
                            <span
                              className={`cust-acc-badge ${
                                detailCustomer.accountStatus === 'ACTIVE'
                                  ? 'active'
                                  : detailCustomer.accountStatus === 'LOCKED'
                                    ? 'locked'
                                    : 'inactive'
                              }`}
                            >
                              {detailCustomer.accountStatus === 'ACTIVE'
                                ? 'Đang mở'
                                : detailCustomer.accountStatus === 'LOCKED'
                                  ? 'Đã khóa'
                                  : 'Ngừng'}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                            Đăng nhập gần nhất: {formatDateTime(detailCustomer.lastLogin)}
                          </span>
                        </div>
                        <div className="cust-detail-account-actions">
                          <button
                            type="button"
                            className="cust-action-btn pwd"
                            onClick={() => {
                              setResetPwdCustomer(detailCustomer)
                              setNewAccPwd('')
                              setConfirmAccPwd('')
                              setResetPwdErr('')
                            }}
                          >
                            Đổi mật khẩu
                          </button>
                          <button
                            type="button"
                            className={`cust-action-btn ${detailCustomer.accountStatus === 'ACTIVE' ? 'lock' : 'unlock'}`}
                            onClick={() => handleToggleAccountStatus(detailCustomer)}
                          >
                            {detailCustomer.accountStatus === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: '0.83rem', color: '#64748b' }}>
                          Khách hàng này chưa có tài khoản đăng nhập cổng thành viên.
                        </span>
                        <button
                          type="button"
                          className="cust-btn-primary"
                          style={{ height: 32, padding: '0 14px', fontSize: '0.78rem' }}
                          onClick={() => handleOpenCreateAccount(detailCustomer)}
                        >
                          + Tạo tài khoản ngay
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Lịch sử đơn hàng gần đây */}
                <div className="cust-detail-section">
                  <div className="cust-section-title-bar">
                    <h4>Lịch sử đơn hàng gần đây</h4>
                    <span className="cust-orders-count-pill">Tổng {detailCustomer.totalOrders || 0} đơn</span>
                  </div>

                  {!detailCustomer.recentOrders || detailCustomer.recentOrders.length === 0 ? (
                    <div className="cust-empty-sub">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                      </svg>
                      <span>Chưa có lịch sử đơn hàng nào</span>
                    </div>
                  ) : (
                    <div className="cust-orders-list">
                      {detailCustomer.recentOrders.map((ord) => (
                        <div key={ord.orderId} className="cust-ord-item">
                          <div>
                            <strong className="order-id">Đơn #{ord.orderId}</strong>
                            <span className="cust-ord-table"> • Bàn {ord.tableNumber}</span>
                          </div>
                          <div className="cust-ord-time">
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleString('vi-VN') : '—'}
                          </div>
                          <div className="cust-ord-amount">
                            {formatVND(ord.finalAmount)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="cust-modal-footer">
                <button
                  type="button"
                  className="cust-btn-secondary"
                  onClick={() => {
                    const c = detailCustomer
                    setDetailCustomer(null)
                    handleOpenEdit(c)
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                  <span>Sửa thông tin</span>
                </button>
                <button
                  type="button"
                  className="cust-btn-primary"
                  onClick={() => {
                    const c = detailCustomer
                    setDetailCustomer(null)
                    setPointsModalCustomer(c)
                    setPointsOrderAmount('')
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                  </svg>
                  <span>Tích điểm</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL XÁC NHẬN XÓA ── */}
        {customerToDelete && (
          <div className="cust-modal-backdrop" onClick={() => !deleting && setCustomerToDelete(null)}>
            <div className="cust-confirm-card" onClick={(e) => e.stopPropagation()}>
              <div className="cust-confirm-icon-wrap">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <h3>Xác nhận xóa khách hàng?</h3>
              <p>
                Bạn có chắc chắn muốn xóa khách hàng <strong>{customerToDelete.name}</strong> (#{customerToDelete.id})?
                Các đơn hàng trước đây sẽ được giữ nguyên nhưng không còn liên kết.
              </p>
              <div className="cust-confirm-actions">
                <button
                  type="button"
                  className="cust-btn-secondary"
                  onClick={() => setCustomerToDelete(null)}
                  disabled={deleting}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="cust-action-btn danger-solid"
                  onClick={handleDeleteCustomer}
                  disabled={deleting}
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL TÍCH ĐIỂM THƯỞNG ── */}
        {pointsModalCustomer && (
          <div className="cust-modal-backdrop" onClick={() => !addingPoints && setPointsModalCustomer(null)}>
            <div className="cust-modal-card points" onClick={(e) => e.stopPropagation()}>
              <div className="cust-modal-header">
                <h3>Tích điểm thưởng Lotus</h3>
                <button
                  type="button"
                  className="cust-modal-close"
                  onClick={() => setPointsModalCustomer(null)}
                  aria-label="Đóng"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleAddPoints} className="cust-modal-form-wrap">
                <div className="cust-modal-form-fields">
                  <div className="cust-pts-customer-box">
                    <span>Khách hàng:</span>
                    <strong>{pointsModalCustomer.name}</strong>
                    <span className="cust-text-muted">({pointsModalCustomer.phone || `#${pointsModalCustomer.id}`})</span>
                  </div>

                  <div className="cust-form-item">
                    <label>Số tiền hóa đơn (VNĐ)</label>
                    <input
                      type="number"
                      min="1000"
                      step="1000"
                      placeholder="VD: 350000"
                      value={pointsOrderAmount}
                      onChange={(e) => setPointsOrderAmount(e.target.value)}
                      required
                    />
                    <small className="cust-field-hint">Tỷ lệ: Mỗi 10.000 đ = 1 điểm. Hệ thống tự động nâng hạng thẻ.</small>
                  </div>

                  {pointsOrderAmount > 0 && (
                    <div className="cust-pts-preview">
                      <span>Điểm cộng dự kiến:</span>
                      <strong>+{Math.floor(Number(pointsOrderAmount) / 10000)} pts</strong>
                    </div>
                  )}
                </div>

                <div className="cust-modal-footer">
                  <button
                    type="button"
                    className="cust-btn-secondary"
                    onClick={() => setPointsModalCustomer(null)}
                    disabled={addingPoints}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="cust-btn-primary" disabled={addingPoints}>
                    {addingPoints ? 'Đang lưu...' : 'Xác nhận tích điểm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL TẠO TÀI KHOẢN CHO KHÁCH HÀNG ── */}
        {accountModalCustomer && (
          <div className="cust-modal-backdrop" onClick={() => !savingAcc && setAccountModalCustomer(null)}>
            <div className="cust-modal-card points" onClick={(e) => e.stopPropagation()}>
              <div className="cust-modal-header">
                <h3>Tạo tài khoản khách hàng</h3>
                <button
                  type="button"
                  className="cust-modal-close"
                  onClick={() => setAccountModalCustomer(null)}
                  aria-label="Đóng"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {accError && <div className="cust-form-alert">{accError}</div>}

              <form onSubmit={handleSubmitCreateAccount} className="cust-modal-form-wrap">
                <div className="cust-modal-form-fields">
                  <div className="cust-pts-customer-box">
                    <span>Khách hàng:</span>
                    <strong>{accountModalCustomer.name}</strong>
                    <span className="cust-text-muted">({accountModalCustomer.phone || `#${accountModalCustomer.id}`})</span>
                  </div>

                  <div className="cust-form-item">
                    <label>Tên đăng nhập <span className="req">*</span></label>
                    <input
                      type="text"
                      placeholder="vd: 0901234561 hoặc nguyenvanan"
                      value={accForm.username}
                      onChange={(e) => setAccForm({ ...accForm, username: e.target.value })}
                      required
                    />
                    <small className="cust-field-hint">Khách có thể đăng nhập bằng tên này hoặc SĐT.</small>
                  </div>

                  <div className="cust-form-item">
                    <label>Mật khẩu khởi tạo <span className="req">*</span></label>
                    <input
                      type="password"
                      placeholder="Ít nhất 6 ký tự"
                      value={accForm.password}
                      onChange={(e) => setAccForm({ ...accForm, password: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cust-form-item">
                    <label>Trạng thái tài khoản</label>
                    <select
                      value={accForm.status}
                      onChange={(e) => setAccForm({ ...accForm, status: e.target.value })}
                    >
                      <option value="ACTIVE">Hoạt động</option>
                      <option value="LOCKED">Tạm khóa</option>
                    </select>
                  </div>
                </div>

                <div className="cust-modal-footer">
                  <button
                    type="button"
                    className="cust-btn-secondary"
                    onClick={() => setAccountModalCustomer(null)}
                    disabled={savingAcc}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="cust-btn-primary" disabled={savingAcc}>
                    {savingAcc ? 'Đang tạo...' : 'Tạo tài khoản'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL ĐẶT LẠI MẬT KHẨU KHÁCH HÀNG ── */}
        {resetPwdCustomer && (
          <div className="cust-modal-backdrop" onClick={() => !resettingPwd && setResetPwdCustomer(null)}>
            <div className="cust-modal-card points" onClick={(e) => e.stopPropagation()}>
              <div className="cust-modal-header">
                <h3>Đổi mật khẩu khách hàng</h3>
                <button
                  type="button"
                  className="cust-modal-close"
                  onClick={() => setResetPwdCustomer(null)}
                  aria-label="Đóng"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              {resetPwdErr && <div className="cust-form-alert">{resetPwdErr}</div>}

              <form onSubmit={handleSubmitResetPassword} className="cust-modal-form-wrap">
                <div className="cust-modal-form-fields">
                  <div className="cust-pts-customer-box">
                    <span>Tài khoản:</span>
                    <strong>@{resetPwdCustomer.username}</strong>
                    <span className="cust-text-muted">({resetPwdCustomer.name})</span>
                  </div>

                  <div className="cust-form-item">
                    <label>Mật khẩu mới <span className="req">*</span></label>
                    <input
                      type="password"
                      placeholder="Ít nhất 6 ký tự"
                      value={newAccPwd}
                      onChange={(e) => setNewAccPwd(e.target.value)}
                      required
                    />
                  </div>

                  <div className="cust-form-item">
                    <label>Xác nhận mật khẩu <span className="req">*</span></label>
                    <input
                      type="password"
                      placeholder="Nhập lại mật khẩu mới"
                      value={confirmAccPwd}
                      onChange={(e) => setConfirmAccPwd(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="cust-modal-footer">
                  <button
                    type="button"
                    className="cust-btn-secondary"
                    onClick={() => setResetPwdCustomer(null)}
                    disabled={resettingPwd}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="cust-btn-primary" disabled={resettingPwd}>
                    {resettingPwd ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Toast thông báo */}
        {toast && (
          <div className={`cust-toast-msg ${toast.type}`}>
            <span>{toast.type === 'error' ? '!' : '✓'}</span>
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
