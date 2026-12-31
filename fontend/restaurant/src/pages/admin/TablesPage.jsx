import { useState, useEffect, useCallback, useMemo } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import AdminFilterCard from '../../components/admin/AdminFilterCard'
import StatCard, { StatGrid } from '../../components/admin/StatCard'
import '../../styles/pages/admin/TablesPage.css'
import {
  getAllTables,
  createTable,
  updateTable,
  updateTableStatus,
  deleteTable,
} from '../../services/tableService'

// ────────────────────────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────────────────────────
const STATUS_OPTIONS = [
  { value: 'ALL',         label: 'Tất cả' },
  { value: 'AVAILABLE',   label: 'Bàn trống',    cls: 'st-available'   },
  { value: 'OCCUPIED',    label: 'Đang dùng',    cls: 'st-occupied'    },
  { value: 'RESERVED',    label: 'Đặt trước',    cls: 'st-reserved'    },
  { value: 'MAINTENANCE', label: 'Bảo trì',      cls: 'st-maintenance' },
  { value: 'INACTIVE',    label: 'Ngừng dùng',   cls: 'st-inactive'    },
]

const STATUS_MAP = {
  AVAILABLE:   { label: 'Bàn trống',    cls: 'st-available'   },
  OCCUPIED:    { label: 'Đang dùng',    cls: 'st-occupied'    },
  RESERVED:    { label: 'Đặt trước',    cls: 'st-reserved'    },
  MAINTENANCE: { label: 'Bảo trì',      cls: 'st-maintenance' },
  INACTIVE:    { label: 'Ngừng dùng',   cls: 'st-inactive'    },
}

const EMPTY_FORM = { tableNumber: '', capacity: '', status: 'AVAILABLE' }

export default function TablesPage() {
  const [tables, setTables]             = useState([])
  const [loading, setLoading]           = useState(true)
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [search, setSearch]             = useState('')
  const [toast, setToast]               = useState(null)

  // Modal Thêm / Sửa
  const [showForm, setShowForm]         = useState(false)
  const [editTarget, setEditTarget]     = useState(null) // null = add, object = edit
  const [formData, setFormData]         = useState(EMPTY_FORM)
  const [formErrors, setFormErrors]     = useState({})
  const [submitting, setSubmitting]     = useState(false)

  // Confirm delete
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting]         = useState(false)

  // QR Code Modal
  const [qrTable, setQrTable]           = useState(null)
  const [qrServerIp, setQrServerIp]     = useState(
    typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? '192.168.1.227'
      : (typeof window !== 'undefined' ? window.location.hostname : 'localhost')
  )

  // ── Load data ──────────────────────────────────────────────────
  const loadTables = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getAllTables()
      setTables(Array.isArray(data) ? data : [])
    } catch (err) {
      showToast(err.message || 'Không thể tải danh sách bàn', 'error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadTables() }, [loadTables])

  // ── Toast helper ───────────────────────────────────────────────
  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  // ── Stats ──────────────────────────────────────────────────────
  const stats = useMemo(() => ({
    all:         tables.length,
    available:   tables.filter(t => t.status === 'AVAILABLE').length,
    occupied:    tables.filter(t => t.status === 'OCCUPIED').length,
    reserved:    tables.filter(t => t.status === 'RESERVED').length,
    maintenance: tables.filter(t => t.status === 'MAINTENANCE').length,
  }), [tables])

  // ── Filtered list ──────────────────────────────────────────────
  const filteredTables = useMemo(() => {
    return tables.filter(t => {
      const matchStatus = filterStatus === 'ALL' || t.status === filterStatus
      const matchSearch = search.trim() === '' ||
        String(t.tableNumber).includes(search.trim()) ||
        STATUS_MAP[t.status]?.label.toLowerCase().includes(search.toLowerCase())
      return matchStatus && matchSearch
    })
  }, [tables, filterStatus, search])

  // ── Form helpers ───────────────────────────────────────────────
  const openAddForm = () => {
    setEditTarget(null)
    setFormData(EMPTY_FORM)
    setFormErrors({})
    setShowForm(true)
  }

  const openEditForm = (table) => {
    setEditTarget(table)
    setFormData({
      tableNumber: String(table.tableNumber),
      capacity:    String(table.capacity),
      status:      table.status,
    })
    setFormErrors({})
    setShowForm(true)
  }

  const closeForm = () => { setShowForm(false) }

  const validateForm = () => {
    const errors = {}
    const num = parseInt(formData.tableNumber, 10)
    const cap = parseInt(formData.capacity, 10)
    if (!formData.tableNumber || isNaN(num) || num < 1) {
      errors.tableNumber = 'Số bàn phải là số nguyên dương'
    }
    if (!formData.capacity || isNaN(cap) || cap < 1 || cap > 100) {
      errors.capacity = 'Sức chứa hợp lệ từ 1 đến 100 người'
    }
    if (!formData.status) {
      errors.status = 'Vui lòng chọn trạng thái'
    }
    return errors
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateForm()
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return }

    const payload = {
      tableNumber: parseInt(formData.tableNumber, 10),
      capacity:    parseInt(formData.capacity, 10),
      status:      formData.status,
    }

    try {
      setSubmitting(true)
      if (editTarget) {
        await updateTable(editTarget.id, payload)
        showToast(`Đã cập nhật Bàn ${payload.tableNumber} thành công`)
      } else {
        await createTable(payload)
        showToast(`Đã thêm Bàn ${payload.tableNumber} mới thành công`)
      }
      closeForm()
      loadTables()
    } catch (err) {
      showToast(err.message || 'Lưu bàn thất bại', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickStatus = async (tableId, newStatus, tableNumber) => {
    try {
      await updateTableStatus(tableId, newStatus)
      showToast(`Đã đổi trạng thái Bàn ${tableNumber} sang "${STATUS_MAP[newStatus]?.label}"`)
      setTables(prev => prev.map(t => t.id === tableId ? { ...t, status: newStatus } : t))
    } catch (err) {
      showToast(err.message || 'Không thể đổi trạng thái', 'error')
    }
  }

  const openDeleteConfirm = (table) => { setDeleteTarget(table) }
  const closeDeleteConfirm = () => { setDeleteTarget(null) }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      await deleteTable(deleteTarget.id)
      showToast(`Đã xóa Bàn ${deleteTarget.tableNumber} khỏi hệ thống`)
      closeDeleteConfirm()
      loadTables()
    } catch (err) {
      showToast(err.message || 'Xóa bàn thất bại', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AdminLayout
      title="Quản lý bàn ăn"
      subtitle="Sơ đồ bố trí chỗ ngồi & quản trị trạng thái phục vụ"
      actions={
        <div className="tbl-topbar-actions">
          <a href="/staff" className="tbl-nav-link">
            Sơ đồ sảnh phục vụ
          </a>
          <button className="tbl-btn-refresh" onClick={loadTables} title="Tải lại danh sách">
            Làm mới
          </button>
          <button className="tbl-btn-primary" onClick={openAddForm}>
            Thêm bàn mới
          </button>
        </div>
      }
    >
      <div className="tables-admin-page">
        {/* ── 1. METRIC CARDS (5 Independent Lotus Cards) ─────────── */}
        <StatGrid columns={5}>
          <StatCard
            title="Tổng số bàn"
            value={stats.all}
            description="Toàn bộ bàn trong hệ thống"
            variant="green"
            active={filterStatus === 'ALL'}
            onClick={() => setFilterStatus('ALL')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="4" width="16" height="12" rx="2" />
                <line x1="6" y1="16" x2="6" y2="20" />
                <line x1="18" y1="16" x2="18" y2="20" />
                <line x1="4" y1="10" x2="20" y2="10" />
              </svg>
            }
          />

          <StatCard
            title="Bàn đang trống"
            value={stats.available}
            description="Sẵn sàng đón tiếp khách mới"
            variant="green"
            active={filterStatus === 'AVAILABLE'}
            onClick={() => setFilterStatus(filterStatus === 'AVAILABLE' ? 'ALL' : 'AVAILABLE')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            }
          />

          <StatCard
            title="Đang có khách"
            value={stats.occupied}
            description="Đang phục vụ ẩm thực tại bàn"
            variant="blue"
            active={filterStatus === 'OCCUPIED'}
            onClick={() => setFilterStatus(filterStatus === 'OCCUPIED' ? 'ALL' : 'OCCUPIED')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                <path d="M7 2v20" />
                <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
              </svg>
            }
          />

          <StatCard
            title="Đã đặt trước"
            value={stats.reserved}
            description="Đã xác nhận đặt chỗ hẹn giờ"
            variant="warning"
            active={filterStatus === 'RESERVED'}
            onClick={() => setFilterStatus(filterStatus === 'RESERVED' ? 'ALL' : 'RESERVED')}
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
            title="Bảo trì / Tạm ngưng"
            value={stats.maintenance}
            description="Đang sửa chữa hoặc dọn dẹp"
            variant="neutral"
            active={filterStatus === 'MAINTENANCE'}
            onClick={() => setFilterStatus(filterStatus === 'MAINTENANCE' ? 'ALL' : 'MAINTENANCE')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
              </svg>
            }
          />
        </StatGrid>

        {/* ── UNIFIED FILTER CARD ── */}
        <AdminFilterCard
          searchPlaceholder="Tìm kiếm số bàn (vd: Bàn 1, Bàn 10)..."
          searchValue={search}
          onSearchChange={setSearch}
          onReset={search ? () => setSearch('') : undefined}
          hasActiveFilters={Boolean(search)}
          totalResults={filteredTables.length}
        />

        {/* ── 3. DATA VIEW: TABLE ────────────────────────────────── */}
        {loading ? (
          <div className="tbl-state-box">
            <div className="tbl-spinner" />
            <div className="tbl-state-title">Đang tải danh sách bàn ăn...</div>
          </div>
        ) : filteredTables.length === 0 ? (
          <div className="tbl-state-box">
            <div className="tbl-state-title">Không tìm thấy bàn nào</div>
            <div className="tbl-state-desc">
              {search || filterStatus !== 'ALL'
                ? 'Không có bàn nào phù hợp với điều kiện tìm kiếm hiện tại.'
                : 'Chưa có bàn nào được cấu hình trong hệ thống.'}
            </div>
            <button type="button" className="tbl-btn-primary" onClick={openAddForm}>
              Tạo bàn mới ngay
            </button>
          </div>
        ) : (
          /* ── TABLE VIEW (Danh sách dạng bảng) ─────────────────── */
          <div className="tbl-table-wrap">
            <table className="tbl-data-table">
              <thead>
                <tr>
                  <th style={{ width: '120px' }}>Số bàn</th>
                  <th style={{ width: '140px' }}>Sức chứa</th>
                  <th>Trạng thái</th>
                  <th style={{ width: '180px' }}>Chuyển trạng thái nhanh</th>
                  <th style={{ width: '180px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredTables.map(table => {
                  const st = STATUS_MAP[table.status] || STATUS_MAP.AVAILABLE
                  return (
                    <tr
                      key={table.id}
                      className="clickable-row"
                      onClick={() => openEditForm(table)}
                      style={{ cursor: 'pointer' }}
                      title="Bấm để xem chi tiết và chỉnh sửa bàn"
                    >
                      <td>
                        <span className="tbl-num-tag">Bàn {table.tableNumber}</span>
                      </td>
                      <td>
                        <span className="tbl-cap-text">{table.capacity} chỗ</span>
                      </td>
                      <td>
                        <span className={`tbl-status-badge ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td>
                        <select
                          className="tbl-quick-select"
                          value={table.status}
                          onClick={e => e.stopPropagation()}
                          onChange={e => handleQuickStatus(table.id, e.target.value, table.tableNumber)}
                        >
                          <option value="AVAILABLE">Trống</option>
                          <option value="OCCUPIED">Đang dùng</option>
                          <option value="RESERVED">Đặt trước</option>
                          <option value="MAINTENANCE">Bảo trì</option>
                          <option value="INACTIVE">Ngừng dùng</option>
                        </select>
                      </td>
                      <td>
                        <div className="tbl-actions-cell">
                          <button
                            type="button"
                            className="tbl-act-btn qr"
                            onClick={(e) => {
                              e.stopPropagation()
                              setQrTable(table)
                            }}
                            title="Xem mã QR gọi món"
                            style={{ background: '#fdf2f8', color: '#be185d', borderColor: '#fbcfe8' }}
                          >
                            Mã QR
                          </button>
                          <button
                            type="button"
                            className="tbl-act-btn edit"
                            onClick={(e) => {
                              e.stopPropagation()
                              openEditForm(table)
                            }}
                          >
                            Chỉnh sửa
                          </button>
                          <button
                            type="button"
                            className="tbl-act-btn delete"
                            onClick={(e) => {
                              e.stopPropagation()
                              openDeleteConfirm(table)
                            }}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── 4. MODAL: THÊM / SỬA BÀN ───────────────────────────── */}
        {showForm && (
          <div className="tbl-modal-overlay" onClick={closeForm}>
            <div className="tbl-modal-dialog" onClick={e => e.stopPropagation()}>
              <div className="tbl-modal-header">
                <h2>{editTarget ? `Chỉnh sửa Bàn ${editTarget.tableNumber}` : 'Thêm bàn mới'}</h2>
                <button type="button" className="tbl-modal-close" onClick={closeForm}>✕</button>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="tbl-modal-body">
                  <div className="tbl-form-group">
                    <label>Số bàn <span className="req">*</span></label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Ví dụ: 1, 2, 12..."
                      value={formData.tableNumber}
                      onChange={e => setFormData({ ...formData, tableNumber: e.target.value })}
                      autoFocus
                    />
                    {formErrors.tableNumber && (
                      <span className="tbl-form-err">{formErrors.tableNumber}</span>
                    )}
                  </div>

                  <div className="tbl-form-group">
                    <label>Sức chứa (số khách tối đa) <span className="req">*</span></label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      placeholder="Ví dụ: 4, 6, 10..."
                      value={formData.capacity}
                      onChange={e => setFormData({ ...formData, capacity: e.target.value })}
                    />
                    {formErrors.capacity && (
                      <span className="tbl-form-err">{formErrors.capacity}</span>
                    )}
                  </div>

                  <div className="tbl-form-group">
                    <label>Trạng thái khởi tạo</label>
                    <select
                      value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value })}
                    >
                      <option value="AVAILABLE">Bàn trống (Sẵn sàng phục vụ)</option>
                      <option value="OCCUPIED">Đang có khách dùng</option>
                      <option value="RESERVED">Đã đặt trước</option>
                      <option value="MAINTENANCE">Bảo trì / Vệ sinh</option>
                      <option value="INACTIVE">Tạm ngưng phục vụ</option>
                    </select>
                  </div>
                </div>

                <div className="tbl-modal-footer">
                  <button
                    type="button"
                    className="tbl-btn-secondary"
                    onClick={closeForm}
                    disabled={submitting}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="tbl-btn-primary"
                    disabled={submitting}
                  >
                    {submitting ? 'Đang lưu...' : editTarget ? 'Cập nhật bàn' : 'Tạo bàn'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── 5. MODAL: XÁC NHẬN XÓA BÀN ─────────────────────────── */}
        {deleteTarget && (
          <div className="tbl-modal-overlay" onClick={closeDeleteConfirm}>
            <div className="tbl-dialog-confirm" onClick={e => e.stopPropagation()}>
              <h3>Xác nhận xóa Bàn {deleteTarget.tableNumber}?</h3>
              <p>
                Bàn này cùng lịch sử liên quan sẽ bị xóa khỏi hệ thống.
                Hành động này không thể hoàn tác.
              </p>
              <div className="tbl-dialog-actions">
                <button
                  type="button"
                  className="tbl-btn-secondary"
                  onClick={closeDeleteConfirm}
                  disabled={deleting}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="tbl-btn-danger"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── MODAL: MÃ QR GỌI MÓN CỦA BÀN ────────────────────────── */}
        {qrTable && (() => {
          const currentPort = window.location.port ? `:${window.location.port}` : ''
          const currentProtocol = window.location.protocol || 'http:'
          const baseUrl = `${currentProtocol}//${qrServerIp.trim() || 'localhost'}${currentPort}`
          const qrUrl = `${baseUrl}/order?tableId=${qrTable.id}&tableNumber=${qrTable.tableNumber}`
          const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrUrl)}`

          return (
            <div className="tbl-modal-overlay" onClick={() => setQrTable(null)}>
              <div className="tbl-modal-dialog" style={{ maxWidth: '440px' }} onClick={e => e.stopPropagation()}>
                <div className="tbl-modal-header">
                  <h2>Mã QR Gọi Món - Bàn {qrTable.tableNumber}</h2>
                  <button type="button" className="tbl-modal-close" onClick={() => setQrTable(null)}>✕</button>
                </div>
                <div className="tbl-modal-body" style={{ textAlign: 'center' }}>
                  <div style={{
                    border: '2px solid #fbcfe8',
                    borderRadius: '16px',
                    padding: '20px',
                    background: '#fff',
                    boxShadow: '0 4px 12px rgba(216, 104, 136, 0.08)',
                    marginBottom: '16px',
                  }}>
                    <h3 style={{ margin: '0 0 4px 0', color: '#b84d6e', fontSize: '18px', fontWeight: 'bold' }}>
                      NHÀ HÀNG HOA SEN
                    </h3>
                    <p style={{ margin: '0 0 14px 0', color: '#64748b', fontSize: '12px' }}>
                      Quét mã bằng camera điện thoại để gọi món tại bàn
                    </p>
                    <img
                      src={qrImgUrl}
                      alt={`QR Code Bàn ${qrTable.tableNumber}`}
                      style={{ width: '200px', height: '200px', display: 'block', margin: '0 auto' }}
                    />
                    <div style={{
                      marginTop: '14px',
                      fontSize: '18px',
                      fontWeight: 'bold',
                      color: '#2d6a4f',
                      background: '#d8f3dc',
                      padding: '4px 12px',
                      borderRadius: '20px',
                      display: 'inline-block',
                    }}>
                      BÀN SỐ {qrTable.tableNumber}
                    </div>
                  </div>

                  {/* Cấu hình IP cho điện thoại */}
                  <div style={{ textAlign: 'left', marginBottom: '12px', background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155' }}>
                        Host / IP cho điện thoại quét:
                      </label>
                      <button
                        type="button"
                        style={{ border: 'none', background: 'transparent', color: '#be185d', fontSize: '11px', cursor: 'pointer', textDecoration: 'underline' }}
                        onClick={() => setQrServerIp('192.168.1.227')}
                      >
                        Dùng IP máy (192.168.1.227)
                      </button>
                    </div>
                    <input
                      type="text"
                      value={qrServerIp}
                      onChange={e => setQrServerIp(e.target.value)}
                      placeholder="Nhập IP LAN máy tính (VD: 192.168.1.227)"
                      style={{
                        width: '100%',
                        padding: '6px 10px',
                        fontSize: '12px',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        background: '#fff',
                        boxSizing: 'border-box',
                      }}
                    />
                    <small style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '4px' }}>
                      Điện thoại cùng Wi-Fi sẽ truy cập link theo IP này.
                    </small>
                  </div>

                  <div style={{ textAlign: 'left', marginBottom: '8px' }}>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Link gọi món:
                    </label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        readOnly
                        value={qrUrl}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          fontSize: '12px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: '#f8fafc',
                        }}
                      />
                      <button
                        type="button"
                        className="tbl-btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px' }}
                        onClick={() => {
                          navigator.clipboard.writeText(qrUrl)
                          showToast('Đã sao chép liên kết gọi món!', 'success')
                        }}
                      >
                        Sao chép
                      </button>
                    </div>
                  </div>
                </div>
                <div className="tbl-modal-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="tbl-btn-secondary"
                    onClick={() => window.open(qrUrl, '_blank')}
                  >
                    Mở thử nghiệm
                  </button>
                  <button
                    type="button"
                    className="tbl-btn-primary"
                    style={{ background: 'linear-gradient(135deg, #d86888, #b84d6e)' }}
                    onClick={() => {
                      const printWin = window.open('', '_blank')
                      printWin.document.write(`
                        <html>
                          <head>
                            <title>Mã QR Bàn ${qrTable.tableNumber} - Hoa Sen</title>
                            <style>
                              body { font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
                              .card { border: 2px solid #d86888; border-radius: 16px; padding: 24px; text-align: center; width: 260px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
                              h2 { margin: 0 0 6px 0; color: #b84d6e; font-size: 20px; }
                              p { margin: 0 0 16px 0; color: #64748b; font-size: 13px; }
                              img { width: 200px; height: 200px; }
                              .table-num { margin-top: 14px; font-size: 22px; font-weight: bold; color: #2d6a4f; }
                            </style>
                          </head>
                          <body onload="window.print(); window.close();">
                            <div class="card">
                              <h2>NHÀ HÀNG HOA SEN</h2>
                              <p>Quét mã để gọi món tại bàn</p>
                              <img src="${qrImgUrl}" />
                              <div class="table-num">BÀN SỐ ${qrTable.tableNumber}</div>
                            </div>
                          </body>
                        </html>
                      `)
                      printWin.document.close()
                    }}
                  >
                    In mã dán bàn
                  </button>
                </div>
              </div>
            </div>
          )
        })()}

        {/* ── 6. TOAST NOTIFICATIONS ─────────────────────────────── */}
        {toast && (
          <div className={`tbl-toast-item ${toast.type}`}>
            <span className="tbl-toast-dot" />
            <span className="tbl-toast-msg">{toast.message}</span>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
