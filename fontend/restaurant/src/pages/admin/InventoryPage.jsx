import { useState, useMemo } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import AdminFilterCard from '../../components/admin/AdminFilterCard'

function InventoryPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const inventory = [
    { id: 1, name: 'Thịt bò tươi', unit: 'kg', quantity: 6, minLevel: 10, status: 'low' },
    { id: 2, name: 'Gạo tấm thơm', unit: 'kg', quantity: 24, minLevel: 15, status: 'ok' },
    { id: 3, name: 'Dầu ăn thực vật', unit: 'lít', quantity: 3, minLevel: 5, status: 'low' },
    { id: 4, name: 'Muối tinh', unit: 'kg', quantity: 8, minLevel: 2, status: 'ok' },
    { id: 5, name: 'Hạt sen Huế', unit: 'kg', quantity: 12, minLevel: 5, status: 'ok' },
    { id: 6, name: 'Tôm sú tươi', unit: 'kg', quantity: 4, minLevel: 8, status: 'low' },
  ]

  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      const matchSearch =
        !searchTerm ||
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.unit.toLowerCase().includes(searchTerm.toLowerCase())
      const matchStatus = statusFilter === 'ALL' || item.status === statusFilter
      return matchSearch && matchStatus
    })
  }, [inventory, searchTerm, statusFilter])

  const counts = useMemo(() => {
    return {
      all: inventory.length,
      low: inventory.filter((i) => i.status === 'low').length,
      ok: inventory.filter((i) => i.status === 'ok').length,
    }
  }, [inventory])

  return (
    <AdminLayout
      title="Quản lý kho hàng"
      subtitle="Theo dõi tồn kho nguyên liệu và cảnh báo định mức tối thiểu"
      actions={<button type="button" className="lotus-btn lotus-btn--primary">+ Nhập kho</button>}
    >
      {/* ── UNIFIED FILTER CARD ── */}
      <AdminFilterCard
        searchPlaceholder="Tìm kiếm nguyên liệu theo tên, đơn vị tính..."
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        onReset={() => {
          setSearchTerm('')
          setStatusFilter('ALL')
        }}
        hasActiveFilters={Boolean(searchTerm || statusFilter !== 'ALL')}
        totalResults={filteredInventory.length}
        filters={[
          {
            id: 'status',
            label: 'Trạng thái tồn kho',
            value: statusFilter,
            onChange: setStatusFilter,
            defaultValue: 'ALL',
            options: [
              { value: 'ALL', label: 'Tất cả nguyên liệu', count: counts.all },
              { value: 'low', label: 'Cảnh báo sắp hết', count: counts.low },
              { value: 'ok', label: 'Bình thường / Đủ hàng', count: counts.ok },
            ],
          },
        ]}
      />

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Tên nguyên liệu</th>
              <th>Đơn vị</th>
              <th>Số lượng hiện tại</th>
              <th>Mức tối thiểu</th>
              <th>Trạng thái</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {filteredInventory.length === 0 ? (
              <tr>
                <td colSpan="6">
                  <div className="lotus-empty">
                    <p className="lotus-empty__title">Không tìm thấy nguyên liệu</p>
                    <p className="lotus-empty__desc">
                      Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc trạng thái tồn kho.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredInventory.map((item) => {
                const ratio = item.minLevel > 0 ? Math.min(100, Math.round((item.quantity / (item.minLevel * 2)) * 100)) : 100
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td>{item.unit}</td>
                    <td>
                      <div className="inv-stock-cell">
                        <span className="inv-stock-qty">
                          {item.quantity} {item.unit}
                        </span>
                        <div className="inv-stock-track" aria-hidden="true">
                          <div
                            className={`inv-stock-fill ${item.status === 'low' ? 'is-low' : 'is-ok'}`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>{item.minLevel} {item.unit}</td>
                    <td>
                      <span className={`status-badge status-${item.status}`}>
                        {item.status === 'low' ? 'Sắp hết' : 'Bình thường'}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="action-btn">Cập nhật</button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  )
}

export default InventoryPage
