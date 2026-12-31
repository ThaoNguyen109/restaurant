import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminLayout from '../../components/admin/AdminLayout'
import AdminFilterCard from '../../components/admin/AdminFilterCard'
import StatCard, { StatGrid } from '../../components/admin/StatCard'
import '../../styles/pages/admin/AdminPages.css'
import '../../styles/pages/admin/UsersPage.css'
import {
  getUsers,
  getUserStats,
  getUserById,
  createUser,
  updateUser,
  updateUserStatus,
  resetUserPassword,
  deleteUser,
} from '../../services/userService'

const ROLES = [
  { value: 'ALL', label: 'Tất cả vai trò' },
  { value: 'ADMIN', label: 'Quản trị viên (Admin)' },
  { value: 'MANAGER', label: 'Quản lý (Manager)' },
  { value: 'CHEF', label: 'Đầu bếp (Chef)' },
  { value: 'WAITER', label: 'Phục vụ (Waiter)' },
  { value: 'CASHIER', label: 'Thu ngân (Cashier)' },
  { value: 'RECEPTIONIST', label: 'Lễ tân (Receptionist)' },
  { value: 'STAFF', label: 'Nhân viên (Staff)' },
]

const ROLE_CONFIG = {
  ADMIN: { label: 'Quản trị viên', className: 'role-admin', bg: '#fef2f2', color: '#dc2626' },
  MANAGER: { label: 'Quản lý', className: 'role-manager', bg: '#fffbeb', color: '#d97706' },
  CHEF: { label: 'Đầu bếp', className: 'role-chef', bg: '#eff6ff', color: '#2563eb' },
  WAITER: { label: 'Phục vụ', className: 'role-waiter', bg: '#f0fdfa', color: '#0d9488' },
  CASHIER: { label: 'Thu ngân', className: 'role-cashier', bg: '#ecfdf5', color: '#059669' },
  RECEPTIONIST: { label: 'Lễ tân', className: 'role-receptionist', bg: '#faf5ff', color: '#9333ea' },
  STAFF: { label: 'Nhân viên', className: 'role-staff', bg: '#f8fafc', color: '#475569' },
  CUSTOMER: { label: 'Khách hàng', className: 'role-customer', bg: '#fdf2f8', color: '#db2777' },
}

const STATUS_CONFIG = {
  ACTIVE: { label: 'Hoạt động', className: 'active' },
  INACTIVE: { label: 'Tạm ngưng', className: 'inactive' },
  LOCKED: { label: 'Bị khóa', className: 'locked' },
}

const INITIAL_FORM = {
  username: '',
  password: '',
  fullName: '',
  email: '',
  phone: '',
  role: 'STAFF',
  status: 'ACTIVE',
}

export default function UsersPage() {
  const currentUsername = (localStorage.getItem('username') || '').toLowerCase()
  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')?.toUpperCase()
  const initialTab = tabParam === 'CUSTOMER' ? 'CUSTOMER' : 'STAFF'

  const [activeTab, setActiveTab] = useState(initialTab) // 'STAFF' | 'CUSTOMER'
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState('ALL')
  const [selectedStatus, setSelectedStatus] = useState('ALL')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const nextTab = searchParams.get('tab')?.toUpperCase()
    if (nextTab === 'STAFF' || nextTab === 'CUSTOMER') {
      setActiveTab(nextTab)
      setSelectedRole('ALL')
      setSelectedStatus('ALL')
      setPage(0)
    }
  }, [searchParams])
  const [totalPages, setTotalPages] = useState(0)
  const [totalElements, setTotalElements] = useState(0)

  // Modals
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Detail Modal
  const [detailUser, setDetailUser] = useState(null)

  // Reset Password Modal
  const [resetModalUser, setResetModalUser] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetting, setResetting] = useState(false)

  // Delete Modal
  const [userToDelete, setUserToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Toast
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => {
      setToast(null)
    }, 3500)
  }, [])

  // Load stats
  const fetchStats = useCallback(async () => {
    try {
      const data = await getUserStats(activeTab)
      setStats(data)
    } catch (err) {
      console.error('Lỗi tải thống kê user:', err)
    }
  }, [activeTab])

  // Load user list
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getUsers({
        keyword: searchTerm,
        role: activeTab === 'CUSTOMER' ? '' : selectedRole === 'ALL' ? '' : selectedRole,
        status: selectedStatus === 'ALL' ? '' : selectedStatus,
        group: activeTab,
        page,
        size: 10,
      })
      setUsers(data.content || [])
      setTotalPages(data.totalPages || 0)
      setTotalElements(data.totalElements || 0)
    } catch (err) {
      showToast(err.message || 'Không thể tải danh sách tài khoản', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeTab, searchTerm, selectedRole, selectedStatus, page, showToast])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  // Reset filter
  const handleResetFilters = () => {
    setSearchTerm('')
    setSelectedRole('ALL')
    setSelectedStatus('ALL')
    setPage(0)
  }

  // Open Add modal
  const handleOpenAdd = () => {
    setFormData({
      ...INITIAL_FORM,
      role: activeTab === 'CUSTOMER' ? 'CUSTOMER' : 'STAFF',
    })
    setFormError('')
    setShowAddModal(true)
  }

  // Open Edit modal
  const handleOpenEdit = (user) => {
    setEditingUser(user)
    setFormData({
      username: user.username,
      password: '',
      fullName: user.fullName || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || 'STAFF',
      status: user.status || 'ACTIVE',
    })
    setFormError('')
  }

  // Submit Add
  const handleCreateUser = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!formData.username.trim() || formData.username.trim().length < 3) {
      setFormError('Tên đăng nhập phải có ít nhất 3 ký tự')
      return
    }
    if (!formData.password || formData.password.length < 6) {
      setFormError('Mật khẩu khởi tạo phải từ 6 ký tự trở lên')
      return
    }
    if (!formData.fullName.trim()) {
      setFormError('Vui lòng nhập họ và tên')
      return
    }

    try {
      setSaving(true)
      await createUser(formData)
      showToast(`Đã tạo tài khoản "${formData.username}" thành công!`)
      setShowAddModal(false)
      fetchUsers()
      fetchStats()
    } catch (err) {
      setFormError(err.message || 'Lỗi khi tạo tài khoản')
    } finally {
      setSaving(false)
    }
  }

  // Submit Edit
  const handleUpdateUser = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!formData.fullName.trim()) {
      setFormError('Vui lòng nhập họ và tên')
      return
    }
    if (formData.password && formData.password.length < 6) {
      setFormError('Mật khẩu mới phải từ 6 ký tự trở lên')
      return
    }

    try {
      setSaving(true)
      await updateUser(editingUser.id, formData)
      showToast(`Cập nhật tài khoản "${editingUser.username}" thành công!`)
      setEditingUser(null)
      fetchUsers()
      fetchStats()
    } catch (err) {
      setFormError(err.message || 'Lỗi khi cập nhật tài khoản')
    } finally {
      setSaving(false)
    }
  }

  // Toggle Status (Quick lock / unlock)
  const handleToggleStatus = async (user) => {
    const isSelf = user.username.toLowerCase() === currentUsername
    if (isSelf) {
      showToast('Bạn không thể khóa tài khoản của chính mình!', 'error')
      return
    }

    const nextStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE'
    const actionText = nextStatus === 'ACTIVE' ? 'mở khóa' : 'khóa'

    try {
      await updateUserStatus(user.id, nextStatus)
      showToast(`Đã ${actionText} tài khoản "${user.username}" thành công!`)
      fetchUsers()
      fetchStats()
    } catch (err) {
      showToast(err.message || 'Lỗi khi đổi trạng thái tài khoản', 'error')
    }
  }

  // Submit Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault()
    setResetError('')

    if (!newPassword || newPassword.length < 6) {
      setResetError('Mật khẩu mới phải có ít nhất 6 ký tự')
      return
    }
    if (newPassword !== confirmPassword) {
      setResetError('Xác nhận mật khẩu không trùng khớp')
      return
    }

    try {
      setResetting(true)
      await resetUserPassword(resetModalUser.id, newPassword)
      showToast(`Đã đổi mật khẩu cho tài khoản "${resetModalUser.username}" thành công!`)
      setResetModalUser(null)
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setResetError(err.message || 'Lỗi khi đổi mật khẩu')
    } finally {
      setResetting(false)
    }
  }

  // Submit Delete
  const handleDeleteUser = async () => {
    if (!userToDelete) return
    try {
      setDeleting(true)
      await deleteUser(userToDelete.id)
      showToast(`Đã xóa tài khoản "${userToDelete.username}" thành công!`)
      setUserToDelete(null)
      fetchUsers()
      fetchStats()
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa tài khoản', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const formatDateTime = (dtStr) => {
    if (!dtStr) return 'Chưa có'
    try {
      const d = new Date(dtStr)
      return d.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dtStr
    }
  }

  const getInitials = (name, username) => {
    if (name && name.trim()) {
      const parts = name.trim().split(' ')
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      }
      return name.substring(0, 2).toUpperCase()
    }
    return (username || 'US').substring(0, 2).toUpperCase()
  }

  return (
    <AdminLayout
      title={activeTab === 'STAFF' ? 'Tài khoản nhân sự' : 'Tài khoản khách hàng'}
      subtitle="Quản trị tài khoản nhân sự & phân quyền cửa hàng"
      actions={
        <button type="button" className="primary-btn" onClick={handleOpenAdd}>
          + Thêm tài khoản mới
        </button>
      }
    >
      <div className="users-page-container">
        {/* ── TOAST ALERT ── */}
        {toast && (
          <div className={`users-toast ${toast.type}`}>
            <span>{toast.type === 'success' ? '✓' : '!'}</span>
            <span>{toast.message}</span>
          </div>
        )}

        {/* ── STATS OVERVIEW (4 Independent Lotus Cards) ─────────── */}
        <StatGrid columns={4}>
          <StatCard
            title="Tổng tài khoản"
            value={stats?.totalUsers || 0}
            description={activeTab === 'STAFF' ? 'Tài khoản nhân sự cửa hàng' : 'Tài khoản khách hàng thành viên'}
            variant="green"
            tooltip="Bấm để xem tất cả tài khoản"
            active={selectedStatus === 'ALL'}
            onClick={() => {
              setSelectedStatus('ALL')
              setPage(0)
            }}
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
            title="Đang hoạt động"
            value={stats?.activeUsers || 0}
            description="Có thể đăng nhập hệ thống"
            variant="green"
            tooltip="Bấm để lọc tài khoản đang hoạt động"
            active={selectedStatus === 'ACTIVE'}
            onClick={() => {
              setSelectedStatus(selectedStatus === 'ACTIVE' ? 'ALL' : 'ACTIVE')
              setPage(0)
            }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            }
          />

          <StatCard
            title="Tạm ngưng / Bị khóa"
            value={(stats?.inactiveUsers || 0) + (stats?.lockedUsers || 0)}
            description={`${stats?.lockedUsers || 0} bị khóa, ${stats?.inactiveUsers || 0} tạm ngưng`}
            variant="warning"
            tooltip="Bấm để lọc tài khoản tạm ngưng hoặc bị khóa"
            active={selectedStatus === 'LOCKED' || selectedStatus === 'INACTIVE'}
            onClick={() => {
              setSelectedStatus(selectedStatus === 'LOCKED' || selectedStatus === 'INACTIVE' ? 'ALL' : 'LOCKED')
              setPage(0)
            }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            }
          />

          <StatCard
            title={activeTab === 'STAFF' ? 'Phân quyền vai trò' : 'Nhóm tài khoản'}
            value={
              activeTab === 'STAFF'
                ? `${stats?.countByRole?.ADMIN || 0} Admin • ${stats?.countByRole?.MANAGER || 0} QL`
                : `${stats?.countByRole?.CUSTOMER || 0} Khách hàng`
            }
            description={
              activeTab === 'STAFF'
                ? `${(stats?.countByRole?.CHEF || 0) +
                    (stats?.countByRole?.WAITER || 0) +
                    (stats?.countByRole?.CASHIER || 0) +
                    (stats?.countByRole?.RECEPTIONIST || 0) +
                    (stats?.countByRole?.STAFF || 0)} Nhân viên vận hành`
                : 'Tài khoản cổng khách hàng'
            }
            variant="blue"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            }
          />
        </StatGrid>

        {/* ── UNIFIED FILTER CARD ── */}
        <AdminFilterCard
          searchPlaceholder="Tìm theo tên đăng nhập, họ tên, email, SĐT..."
          searchValue={searchTerm}
          onSearchChange={(val) => {
            setSearchTerm(val)
            setPage(0)
          }}
          onReset={handleResetFilters}
          hasActiveFilters={Boolean(searchTerm || selectedRole !== 'ALL' || selectedStatus !== 'ALL')}
          totalResults={totalElements}
          filters={[
            ...(activeTab === 'STAFF'
              ? [
                  {
                    id: 'role',
                    label: 'Vai trò',
                    value: selectedRole,
                    onChange: (val) => {
                      setSelectedRole(val)
                      setPage(0)
                    },
                    defaultValue: 'ALL',
                    options: [
                      { value: 'ALL', label: 'Tất cả vai trò', count: stats?.totalUsers },
                      { value: 'ADMIN', label: 'Quản trị viên', count: stats?.countByRole?.ADMIN || 0 },
                      { value: 'MANAGER', label: 'Quản lý', count: stats?.countByRole?.MANAGER || 0 },
                      { value: 'CHEF', label: 'Đầu bếp', count: stats?.countByRole?.CHEF || 0 },
                      { value: 'WAITER', label: 'Phục vụ', count: stats?.countByRole?.WAITER || 0 },
                      { value: 'CASHIER', label: 'Thu ngân', count: stats?.countByRole?.CASHIER || 0 },
                      { value: 'RECEPTIONIST', label: 'Lễ tân', count: stats?.countByRole?.RECEPTIONIST || 0 },
                      { value: 'STAFF', label: 'Nhân viên', count: stats?.countByRole?.STAFF || 0 },
                    ],
                  },
                ]
              : []),
            {
              id: 'status',
              label: 'Trạng thái',
              value: selectedStatus,
              onChange: (val) => {
                setSelectedStatus(val)
                setPage(0)
              },
              defaultValue: 'ALL',
              options: [
                { value: 'ALL', label: 'Tất cả trạng thái', count: stats?.totalUsers },
                { value: 'ACTIVE', label: 'Hoạt động', count: stats?.activeUsers || 0 },
                { value: 'INACTIVE', label: 'Tạm ngưng', count: stats?.inactiveUsers || 0 },
                { value: 'LOCKED', label: 'Bị khóa', count: stats?.lockedUsers || 0 },
              ],
            },
          ]}
        />

        {/* ── USERS TABLE ── */}
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Người dùng</th>
                <th>Vai trò & Chức vụ</th>
                <th>Liên hệ</th>
                <th>Trạng thái</th>
                <th>Đăng nhập gần nhất</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    Đang tải danh sách tài khoản...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
                    Không tìm thấy tài khoản nào phù hợp với điều kiện tìm kiếm.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const roleCfg = ROLE_CONFIG[u.role] || ROLE_CONFIG.STAFF
                  const statusCfg = STATUS_CONFIG[u.status] || STATUS_CONFIG.ACTIVE
                  const isSelf = u.username.toLowerCase() === currentUsername
                  const isRootAdmin = u.username.toLowerCase() === 'admin'

                  return (
                    <tr
                      key={u.id}
                      className="clickable-row"
                      onClick={() => setDetailUser(u)}
                      title="Bấm để xem chi tiết tài khoản"
                    >
                      {/* Cột 1: Thông tin người dùng */}
                      <td>
                        <div className="user-cell-profile">
                          <div
                            className="user-avatar-circle"
                            style={{ backgroundColor: roleCfg.bg, color: roleCfg.color }}
                          >
                            {getInitials(u.fullName, u.username)}
                          </div>
                          <div className="user-profile-text">
                            <span className="user-profile-name">
                              {u.fullName || 'Chưa đặt tên'}
                              {isSelf && <span className="user-tag-you">Bạn</span>}
                            </span>
                            <span className="user-profile-username">@{u.username}</span>
                          </div>
                        </div>
                      </td>

                      {/* Cột 2: Vai trò */}
                      <td>
                        <span className={`role-badge ${roleCfg.className}`}>
                          {roleCfg.label}
                        </span>
                      </td>

                      {/* Cột 3: Liên hệ */}
                      <td>
                        <div className="user-contact-info">
                          <div className="user-contact-item">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                              <polyline points="22,6 12,13 2,6" />
                            </svg>
                            <span>{u.email || '—'}</span>
                          </div>
                          <div className="user-contact-item">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                            </svg>
                            <span>{u.phone || '—'}</span>
                          </div>
                        </div>
                      </td>

                      {/* Cột 4: Trạng thái */}
                      <td>
                        <span className={`status-pill ${statusCfg.className}`}>
                          <span className="status-dot"></span>
                          {statusCfg.label}
                        </span>
                      </td>

                      {/* Cột 5: Lần đăng nhập cuối */}
                      <td>
                        <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                          {formatDateTime(u.lastLogin)}
                        </span>
                      </td>

                      {/* Cột 6: Thao tác */}
                      <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <div className="user-actions-cell">
                          {/* Đổi mật khẩu */}
                          <button
                            type="button"
                            className="user-action-btn key"
                            title="Đặt lại mật khẩu"
                            onClick={() => {
                              setResetModalUser(u)
                              setNewPassword('')
                              setConfirmPassword('')
                              setResetError('')
                            }}
                          >
                            Đổi MK
                          </button>

                          {/* Khóa / Mở khóa nhanh */}
                          <button
                            type="button"
                            className={`user-action-btn ${u.status === 'ACTIVE' ? 'lock' : 'unlock'}`}
                            title={u.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            disabled={isSelf}
                            onClick={() => handleToggleStatus(u)}
                          >
                            {u.status === 'ACTIVE' ? 'Khóa' : 'Mở'}
                          </button>

                          {/* Sửa thông tin */}
                          <button
                            type="button"
                            className="user-action-btn edit"
                            title="Chỉnh sửa thông tin"
                            onClick={() => handleOpenEdit(u)}
                          >
                            Sửa
                          </button>

                          {/* Xóa tài khoản */}
                          <button
                            type="button"
                            className="user-action-btn danger"
                            title={isSelf ? 'Không thể xóa chính mình' : isRootAdmin ? 'Không thể xóa admin gốc' : 'Xóa tài khoản'}
                            disabled={isSelf || isRootAdmin}
                            onClick={() => setUserToDelete(u)}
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

        {/* ── PAGINATION ── */}
        {totalElements > 0 && (
          <div className="users-pagination">
            <span>
              Hiển thị <strong>{users.length}</strong> / <strong>{totalElements}</strong> tài khoản (Trang {page + 1}/{totalPages || 1})
            </span>
            <div className="users-page-controls">
              <button
                type="button"
                className="users-page-btn"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                ← Trang trước
              </button>
              <button
                type="button"
                className="users-page-btn"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                Trang sau →
              </button>
            </div>
          </div>
        )}

        {/* ── MODAL THÊM TÀI KHOẢN MỚI ── */}
        {showAddModal && (
          <div className="users-modal-backdrop" onClick={() => !saving && setShowAddModal(false)}>
            <div className="users-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="users-modal-header">
                <h3>Thêm tài khoản người dùng</h3>
                <button
                  type="button"
                  className="users-modal-close"
                  onClick={() => setShowAddModal(false)}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateUser}>
                <div className="users-modal-body">
                  {formError && <div className="users-modal-error">⚠️ {formError}</div>}

                  <div className="users-form-grid">
                    <div className="users-form-group">
                      <label>
                        Tên đăng nhập <span className="required">*</span>
                      </label>
                      <input
                        type="text"
                        className="users-form-input"
                        placeholder="vd: nhanvien01"
                        value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        required
                      />
                      <span className="users-form-hint">Dùng để đăng nhập hệ thống (chữ, số, _)</span>
                    </div>

                    <div className="users-form-group">
                      <label>
                        Mật khẩu khởi tạo <span className="required">*</span>
                      </label>
                      <input
                        type="password"
                        className="users-form-input"
                        placeholder="Ít nhất 6 ký tự"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                      />
                      <span className="users-form-hint">Tối thiểu 6 ký tự</span>
                    </div>

                    <div className="users-form-group users-form-full">
                      <label>
                        Họ và tên <span className="required">*</span>
                      </label>
                      <input
                        type="text"
                        className="users-form-input"
                        placeholder="vd: Nguyễn Văn An"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        required
                      />
                    </div>

                    <div className="users-form-group">
                      <label>Email liên hệ</label>
                      <input
                        type="email"
                        className="users-form-input"
                        placeholder="vd: an.nguyen@restaurant.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>

                    <div className="users-form-group">
                      <label>Số điện thoại</label>
                      <input
                        type="tel"
                        className="users-form-input"
                        placeholder="vd: 0901234567"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>

                    <div className="users-form-group">
                      <label>
                        Vai trò (Chức vụ) <span className="required">*</span>
                      </label>
                      <select
                        className="users-form-select"
                        value={formData.role}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      >
                        <option value="STAFF">Nhân viên chung (Staff)</option>
                        <option value="WAITER">Nhân viên phục vụ (Waiter)</option>
                        <option value="CHEF">Bếp trưởng / Đầu bếp (Chef)</option>
                        <option value="CASHIER">Thu ngân (Cashier)</option>
                        <option value="RECEPTIONIST">Lễ tân (Receptionist)</option>
                        <option value="MANAGER">Quản lý (Manager)</option>
                        <option value="ADMIN">Quản trị viên (Admin)</option>
                        <option value="CUSTOMER">Khách hàng (Customer)</option>
                      </select>
                    </div>

                    <div className="users-form-group">
                      <label>
                        Trạng thái <span className="required">*</span>
                      </label>
                      <select
                        className="users-form-select"
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      >
                        <option value="ACTIVE">Hoạt động (Active)</option>
                        <option value="INACTIVE">Tạm ngưng (Inactive)</option>
                        <option value="LOCKED">Bị khóa (Locked)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="users-modal-footer">
                  <button
                    type="button"
                    className="users-btn-cancel"
                    onClick={() => setShowAddModal(false)}
                    disabled={saving}
                  >
                    Hủy bỏ
                  </button>
                  <button type="submit" className="users-btn-submit" disabled={saving}>
                    {saving ? 'Đang tạo...' : '+ Tạo tài khoản'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL CHỈNH SỬA TÀI KHOẢN ── */}
        {editingUser && (
          <div className="users-modal-backdrop" onClick={() => !saving && setEditingUser(null)}>
            <div className="users-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="users-modal-header">
                <h3>Chỉnh sửa tài khoản: @{editingUser.username}</h3>
                <button
                  type="button"
                  className="users-modal-close"
                  onClick={() => setEditingUser(null)}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleUpdateUser}>
                <div className="users-modal-body">
                  {formError && <div className="users-modal-error">⚠️ {formError}</div>}

                  <div className="users-form-grid">
                    <div className="users-form-group users-form-full">
                      <label>Tên đăng nhập</label>
                      <input
                        type="text"
                        className="users-form-input"
                        value={editingUser.username}
                        disabled
                      />
                      <span className="users-form-hint">Tên đăng nhập không thể thay đổi</span>
                    </div>

                    <div className="users-form-group users-form-full">
                      <label>
                        Họ và tên <span className="required">*</span>
                      </label>
                      <input
                        type="text"
                        className="users-form-input"
                        placeholder="vd: Nguyễn Văn An"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        required
                      />
                    </div>

                    <div className="users-form-group">
                      <label>Email liên hệ</label>
                      <input
                        type="email"
                        className="users-form-input"
                        placeholder="vd: an.nguyen@restaurant.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>

                    <div className="users-form-group">
                      <label>Số điện thoại</label>
                      <input
                        type="tel"
                        className="users-form-input"
                        placeholder="vd: 0901234567"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>

                    <div className="users-form-group">
                      <label>
                        Vai trò (Chức vụ) <span className="required">*</span>
                      </label>
                      <select
                        className="users-form-select"
                        value={formData.role}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      >
                        <option value="STAFF">Nhân viên chung (Staff)</option>
                        <option value="WAITER">Nhân viên phục vụ (Waiter)</option>
                        <option value="CHEF">Bếp trưởng / Đầu bếp (Chef)</option>
                        <option value="CASHIER">Thu ngân (Cashier)</option>
                        <option value="RECEPTIONIST">Lễ tân (Receptionist)</option>
                        <option value="MANAGER">Quản lý (Manager)</option>
                        <option value="ADMIN">Quản trị viên (Admin)</option>
                        <option value="CUSTOMER">Khách hàng (Customer)</option>
                      </select>
                    </div>

                    <div className="users-form-group">
                      <label>
                        Trạng thái <span className="required">*</span>
                      </label>
                      <select
                        className="users-form-select"
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                        disabled={editingUser.username.toLowerCase() === currentUsername}
                      >
                        <option value="ACTIVE">Hoạt động (Active)</option>
                        <option value="INACTIVE">Tạm ngưng (Inactive)</option>
                        <option value="LOCKED">Bị khóa (Locked)</option>
                      </select>
                      {editingUser.username.toLowerCase() === currentUsername && (
                        <span className="users-form-hint">Không thể đổi trạng thái của chính bạn</span>
                      )}
                    </div>

                    <div className="users-form-group users-form-full">
                      <label>Mật khẩu mới (Tùy chọn)</label>
                      <input
                        type="password"
                        className="users-form-input"
                        placeholder="Để trống nếu không muốn đổi mật khẩu"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      />
                      <span className="users-form-hint">Chỉ nhập khi muốn cập nhật mật khẩu mới</span>
                    </div>
                  </div>
                </div>

                <div className="users-modal-footer">
                  <button
                    type="button"
                    className="users-btn-cancel"
                    onClick={() => setEditingUser(null)}
                    disabled={saving}
                  >
                    Hủy bỏ
                  </button>
                  <button type="submit" className="users-btn-submit" disabled={saving}>
                    {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL ĐẶT LẠI MẬT KHẨU (RESET PASSWORD) ── */}
        {resetModalUser && (
          <div className="users-modal-backdrop" onClick={() => !resetting && setResetModalUser(null)}>
            <div className="users-modal-box small" onClick={(e) => e.stopPropagation()}>
              <div className="users-modal-header">
                <h3>Đổi mật khẩu: @{resetModalUser.username}</h3>
                <button
                  type="button"
                  className="users-modal-close"
                  onClick={() => setResetModalUser(null)}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleResetPassword}>
                <div className="users-modal-body">
                  {resetError && <div className="users-modal-error">⚠️ {resetError}</div>}

                  <p style={{ margin: 0, fontSize: '0.86rem', color: '#475569' }}>
                    Đặt lại mật khẩu cho tài khoản <strong>{resetModalUser.fullName}</strong> (@{resetModalUser.username}).
                  </p>

                  <div className="users-form-group">
                    <label>
                      Mật khẩu mới <span className="required">*</span>
                    </label>
                    <input
                      type="password"
                      className="users-form-input"
                      placeholder="Ít nhất 6 ký tự"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className="users-form-group">
                    <label>
                      Xác nhận mật khẩu mới <span className="required">*</span>
                    </label>
                    <input
                      type="password"
                      className="users-form-input"
                      placeholder="Nhập lại mật khẩu mới"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="users-modal-footer">
                  <button
                    type="button"
                    className="users-btn-cancel"
                    onClick={() => setResetModalUser(null)}
                    disabled={resetting}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="users-btn-submit" disabled={resetting}>
                    {resetting ? 'Đang đổi...' : 'Cập nhật mật khẩu'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── MODAL CHI TIẾT TÀI KHOẢN ── */}
        {detailUser && (
          <div className="users-modal-backdrop" onClick={() => setDetailUser(null)}>
            <div className="users-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="users-modal-header">
                <h3>Chi tiết tài khoản</h3>
                <button
                  type="button"
                  className="users-modal-close"
                  onClick={() => setDetailUser(null)}
                >
                  ✕
                </button>
              </div>

              <div className="users-modal-body">
                <div className="user-detail-header">
                  <div
                    className="user-detail-avatar"
                    style={{
                      backgroundColor: (ROLE_CONFIG[detailUser.role] || ROLE_CONFIG.STAFF).bg,
                      color: (ROLE_CONFIG[detailUser.role] || ROLE_CONFIG.STAFF).color,
                    }}
                  >
                    {getInitials(detailUser.fullName, detailUser.username)}
                  </div>
                  <div className="user-detail-title">
                    <h4>{detailUser.fullName}</h4>
                    <p>@{detailUser.username}</p>
                  </div>
                </div>

                <div className="user-detail-grid">
                  <div className="user-detail-item">
                    <span className="user-detail-label">Mã ID</span>
                    <span className="user-detail-val">#{detailUser.id}</span>
                  </div>

                  <div className="user-detail-item">
                    <span className="user-detail-label">Vai trò</span>
                    <span className="user-detail-val">
                      <span className={`role-badge ${(ROLE_CONFIG[detailUser.role] || ROLE_CONFIG.STAFF).className}`}>
                        {(ROLE_CONFIG[detailUser.role] || ROLE_CONFIG.STAFF).label}
                      </span>
                    </span>
                  </div>

                  <div className="user-detail-item">
                    <span className="user-detail-label">Trạng thái</span>
                    <span className="user-detail-val">
                      <span className={`status-pill ${(STATUS_CONFIG[detailUser.status] || STATUS_CONFIG.ACTIVE).className}`}>
                        <span className="status-dot"></span>
                        {(STATUS_CONFIG[detailUser.status] || STATUS_CONFIG.ACTIVE).label}
                      </span>
                    </span>
                  </div>

                  <div className="user-detail-item">
                    <span className="user-detail-label">Số điện thoại</span>
                    <span className="user-detail-val">{detailUser.phone || 'Chưa cung cấp'}</span>
                  </div>

                  <div className="user-detail-item users-form-full">
                    <span className="user-detail-label">Email liên hệ</span>
                    <span className="user-detail-val">{detailUser.email || 'Chưa cung cấp'}</span>
                  </div>

                  <div className="user-detail-item">
                    <span className="user-detail-label">Đăng nhập lần cuối</span>
                    <span className="user-detail-val">{formatDateTime(detailUser.lastLogin)}</span>
                  </div>

                  <div className="user-detail-item">
                    <span className="user-detail-label">Ngày tạo tài khoản</span>
                    <span className="user-detail-val">{formatDateTime(detailUser.createdAt)}</span>
                  </div>
                </div>
              </div>

              <div className="users-modal-footer">
                <button
                  type="button"
                  className="users-btn-cancel"
                  onClick={() => {
                    const u = detailUser
                    setDetailUser(null)
                    handleOpenEdit(u)
                  }}
                >
                  Sửa thông tin
                </button>
                <button
                  type="button"
                  className="users-btn-submit"
                  onClick={() => {
                    const u = detailUser
                    setDetailUser(null)
                    setResetModalUser(u)
                    setNewPassword('')
                    setConfirmPassword('')
                  }}
                >
                  Đổi mật khẩu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL XÁC NHẬN XÓA ── */}
        {userToDelete && (
          <div className="users-modal-backdrop" onClick={() => !deleting && setUserToDelete(null)}>
            <div className="users-modal-box small" onClick={(e) => e.stopPropagation()}>
              <div className="users-modal-body" style={{ paddingTop: 28 }}>
                <div className="users-delete-icon">!</div>
                <div className="users-delete-text">
                  <h4>Xác nhận xóa tài khoản?</h4>
                  <p>
                    Bạn có chắc chắn muốn xóa tài khoản <strong>{userToDelete.fullName}</strong> (@{userToDelete.username})?
                    Hành động này không thể hoàn tác.
                  </p>
                </div>
              </div>

              <div className="users-modal-footer" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="users-btn-cancel"
                  onClick={() => setUserToDelete(null)}
                  disabled={deleting}
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  className="user-action-btn danger"
                  style={{ width: 'auto', padding: '9px 18px', height: 'auto', color: '#dc2626', fontWeight: 600 }}
                  onClick={handleDeleteUser}
                  disabled={deleting}
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
