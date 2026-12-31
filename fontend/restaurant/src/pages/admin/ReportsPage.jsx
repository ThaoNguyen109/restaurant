import { useState, useEffect, useCallback, useMemo } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import StatCard, { StatGrid } from '../../components/admin/StatCard'
import '../../styles/pages/admin/ReportsPage.css'
import { getAllOrders } from '../../services/orderService'
import { getAllPayments } from '../../services/paymentService'
import { getAllMenuItems } from '../../services/menuItemService'
import { getAllCategories } from '../../services/categoryService'
import { getAllCombos } from '../../services/comboService'
import { getCustomerStats } from '../../services/customerService'
import { getActivePromotions, getAllPromotions } from '../../services/promotionService'
import { getAllTables, getActiveTables } from '../../services/tableService'
import { getAllReservations } from '../../services/reservationService'
import {
  formatVND,
  getMonthYearBounds,
  buildRevenueSeries,
  buildPaymentMethodBreakdown,
  buildTopDishes,
  buildPeakHours,
  buildDayOfWeekStats,
  buildCategoryBreakdown,
  exportReportToExcel,
} from '../../services/reportService'

const MONTH_OPTIONS = [
  { value: 'ALL', label: 'Cả năm' },
  ...Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: `Tháng ${i + 1}`,
  })),
]

function formatCompactAxis(val) {
  if (!val) return '0'
  if (val >= 1_000_000) {
    const m = val / 1_000_000
    return `${Number.isInteger(m) ? m : m.toFixed(1)}tr`
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)}k`
  }
  return String(val)
}

function SvgVerticalBarChart({ items, valueKey, labelKey, highlightKey, formatTick, formatTooltip }) {
  const [hoverIdx, setHoverIdx] = useState(null)
  const W = 520
  const H = 205
  const padL = 44
  const padR = 12
  const padT = 18
  const padB = 26
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const maxVal = Math.max(...items.map((it) => Number(it[valueKey] || 0)), 1)
  const stepW = plotW / Math.max(items.length, 1)
  const barW = Math.min(stepW * 0.56, 34)

  const yTicks = [0, 0.5, 1].map((r) => ({
    val: Math.round(maxVal * r),
    y: padT + plotH - r * plotH,
  }))

  const activeItem = hoverIdx !== null ? items[hoverIdx] : null

  return (
    <div className="rep-line-chart-box">
      <div style={{ minHeight: '18px', fontSize: '0.76rem', color: '#64748b', marginBottom: '4px' }}>
        {activeItem ? (
          <strong style={{ color: '#0f172a' }}>{formatTooltip(activeItem)}</strong>
        ) : (
          <span>Rê chuột lên cột để xem chi tiết</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="rep-line-svg" style={{ height: '205px' }} onMouseLeave={() => setHoverIdx(null)}>
        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={t.y}
              x2={W - padR}
              y2={t.y}
              stroke="#e2e8f0"
              strokeDasharray={i === 0 ? undefined : '3 3'}
            />
            <text x={padL - 8} y={t.y + 4} textAnchor="end" className="rep-axis-text">
              {formatTick(t.val)}
            </text>
          </g>
        ))}

        {items.map((it, idx) => {
          const val = Number(it[valueKey] || 0)
          const h = val > 0 ? Math.max((val / maxVal) * plotH, 4) : 0
          const x = padL + idx * stepW + (stepW - barW) / 2
          const y = padT + plotH - h
          const isHighlight = Boolean(it[highlightKey])
          const isHover = hoverIdx === idx
          const fill = isHover ? '#0f172a' : isHighlight ? '#d86888' : '#2a4736'

          return (
            <g key={it[labelKey]} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(idx)}>
              <rect x={padL + idx * stepW} y={padT} width={stepW} height={plotH} fill="transparent" />
              {h > 0 && (
                <rect x={x} y={y} width={barW} height={h} rx="4" ry="4" fill={fill} />
              )}
              {val > 0 && (
                <text
                  x={x + barW / 2}
                  y={y - 5}
                  textAnchor="middle"
                  style={{ fontSize: '10px', fontWeight: 700, fill: '#334155' }}
                >
                  {formatTick(val)}
                </text>
              )}
              <text x={x + barW / 2} y={H - 7} textAnchor="middle" className="rep-axis-text">
                {it[labelKey]}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function ReportsPage() {
  const now = new Date()
  const [loading, setLoading] = useState(true)
  const [orders, setOrders] = useState([])
  const [payments, setPayments] = useState([])
  const [menuItems, setMenuItems] = useState([])
  const [categories, setCategories] = useState([])
  const [combos, setCombos] = useState([])
  const [customerStats, setCustomerStats] = useState(null)
  const [customerStatsError, setCustomerStatsError] = useState('')
  const [activePromotions, setActivePromotions] = useState([])
  const [allPromotions, setAllPromotions] = useState([])
  const [tables, setTables] = useState([])
  const [reservations, setReservations] = useState([])

  // Bộ lọc Tháng & Năm đặt ngay tại Biểu đồ doanh thu
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()))
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1))
  const [granularity, setGranularity] = useState('DAY')
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const [hoveredDonut, setHoveredDonut] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [
        ordersRes,
        paymentsRes,
        menuRes,
        catsRes,
        combosRes,
        customerStatsRes,
        activePromosRes,
        allPromosRes,
        tablesRes,
        resvRes,
      ] = await Promise.allSettled([
        getAllOrders(),
        getAllPayments(),
        getAllMenuItems(),
        getAllCategories(),
        getAllCombos(),
        getCustomerStats(),
        getActivePromotions(),
        getAllPromotions(),
        getAllTables().catch(() => getActiveTables()),
        getAllReservations(),
      ])
      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)) setOrders(ordersRes.value)
      if (paymentsRes.status === 'fulfilled' && Array.isArray(paymentsRes.value)) setPayments(paymentsRes.value)
      if (menuRes.status === 'fulfilled' && Array.isArray(menuRes.value)) setMenuItems(menuRes.value)
      if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) setCategories(catsRes.value)
      if (combosRes.status === 'fulfilled' && Array.isArray(combosRes.value)) setCombos(combosRes.value)
      if (customerStatsRes.status === 'fulfilled') {
        setCustomerStats(customerStatsRes.value)
        setCustomerStatsError('')
      } else {
        setCustomerStats(null)
        setCustomerStatsError(customerStatsRes.reason?.message || 'Không thể tải thống kê hạng thành viên.')
      }
      if (activePromosRes.status === 'fulfilled' && Array.isArray(activePromosRes.value)) setActivePromotions(activePromosRes.value)
      if (allPromosRes.status === 'fulfilled' && Array.isArray(allPromosRes.value)) setAllPromotions(allPromosRes.value)
      if (tablesRes.status === 'fulfilled' && Array.isArray(tablesRes.value)) setTables(tablesRes.value)
      if (resvRes.status === 'fulfilled' && Array.isArray(resvRes.value)) setReservations(resvRes.value)
    } catch (err) {
      console.error('Lỗi tải dữ liệu báo cáo:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Danh sách năm lấy động từ dữ liệu + năm hiện tại
  const yearOptions = useMemo(() => {
    const years = new Set([now.getFullYear(), now.getFullYear() - 1])
    orders.forEach((o) => {
      if (o.createdAt) {
        const y = new Date(o.createdAt).getFullYear()
        if (!Number.isNaN(y)) years.add(y)
      }
    })
    return Array.from(years).sort((a, b) => b - a).map(String)
  }, [orders])

  const handleChangeMonth = (val) => {
    setSelectedMonth(val)
    setHoveredIdx(null)
    if (val === 'ALL') {
      setGranularity('MONTH')
    } else if (granularity === 'MONTH') {
      setGranularity('DAY')
    }
  }

  const timeBounds = useMemo(
    () => getMonthYearBounds(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  )

  // Lọc đơn hàng riêng cho Biểu đồ đường doanh thu theo Tháng & Năm đã chọn
  const chartOrders = useMemo(() => {
    const { start, end } = timeBounds
    const sMs = start.getTime()
    const eMs = end.getTime()
    return orders.filter((o) => {
      if (!o.createdAt) return false
      const t = new Date(o.createdAt).getTime()
      return t >= sMs && t <= eMs
    })
  }, [orders, timeBounds])

  // 5 KPI tổng quan TỪ TRƯỚC ĐẾN NAY (hữu ích cho quản lý nhà hàng)
  const kpis = useMemo(() => {
    const completed = orders.filter((o) => o.status === 'COMPLETED')
    const cancelled = orders.filter((o) => o.status === 'CANCELLED').length
    const activeOrders = orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length

    const sumOrder = (arr) =>
      arr.reduce((sum, o) => sum + Number(o.finalAmount > 0 ? o.finalAmount : o.totalAmount || 0), 0)

    const revenue = sumOrder(completed)
    const totalDiscount = completed.reduce((s, o) => s + Number(o.discountAmount || 0), 0)

    // Doanh thu tháng hiện tại để đối chiếu nhanh
    const curMonthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime()
    const thisMonthRevenue = sumOrder(
      completed.filter((o) => o.createdAt && new Date(o.createdAt).getTime() >= curMonthStart)
    )

    const totalOrders = orders.length
    const completedOrders = completed.length
    const completionRate = totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0
    const avgOrderValue = completedOrders > 0 ? Math.round(revenue / completedOrders) : 0

    // Tổng số món đã bán & trung bình món/đơn
    const totalItemsSold = completed.reduce((sum, o) => {
      if (!Array.isArray(o.items)) return sum
      return sum + o.items.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + Number(i.quantity || 1), 0)
    }, 0)
    const avgItemsPerOrder = completedOrders > 0 ? (totalItemsSold / completedOrders).toFixed(1) : '0.0'

    const successPayments = payments.filter((p) => !p.status || p.status === 'SUCCESS')
    const totalPaidAmount = successPayments.reduce((s, p) => s + Number(p.amount || 0), 0)
    const cashlessAmount = successPayments
      .filter((p) => (p.paymentMethod || '').toUpperCase() !== 'CASH')
      .reduce((s, p) => s + Number(p.amount || 0), 0)
    const cashlessRate = totalPaidAmount > 0 ? Math.round((cashlessAmount / totalPaidAmount) * 100) : 0

    const activeTables = tables.filter((t) => t.status !== 'INACTIVE')
    const occupiedTables = activeTables.filter((t) => ['OCCUPIED', 'BILLING_REQUESTED'].includes(t.status)).length
    const totalTables = activeTables.length
    const pendingReservations = reservations.filter((r) => ['PENDING', 'CONFIRMED'].includes(r.status)).length

    const activeMenuItems = menuItems.filter((m) => m.status === 'ACTIVE').length
    const activeCategories = categories.filter((c) => c.status === 'ACTIVE').length
    const activeCombos = combos.filter((c) => c.status === 'ACTIVE').length
    const activeVoucherCount = activePromotions.length > 0
      ? activePromotions.length
      : allPromotions.filter((p) => p.status === 'ACTIVE' || p.active === true).length

    return {
      revenue,
      thisMonthRevenue,
      totalOrders,
      completedOrders,
      activeOrders,
      cancelled,
      completionRate,
      avgOrderValue,
      avgItemsPerOrder,
      totalItemsSold,
      totalDiscount,
      cashlessRate,
      cashlessAmount,
      occupiedTables,
      totalTables,
      reservationCount: reservations.length,
      pendingReservations,
      customerCount: Number(customerStats?.totalCustomers || 0),
      categoryCount: categories.length,
      activeCategories,
      menuItemCount: menuItems.length,
      activeMenuItems,
      comboCount: combos.length,
      activeCombos,
      activeVoucherCount,
      totalVoucherCount: allPromotions.length,
    }
  }, [orders, payments, tables, reservations, customerStats, categories, menuItems, combos, activePromotions, allPromotions])

  const revenueChart = useMemo(() => {
    const completed = chartOrders.filter((o) => o.status === 'COMPLETED')
    return buildRevenueSeries(completed, timeBounds.start, timeBounds.end, granularity)
  }, [chartOrders, timeBounds, granularity])

  // Tính tọa độ cho biểu đồ đường SVG (fit gọn trong container, không tràn ngang)
  const lineChartGeo = useMemo(() => {
    const series = revenueChart.series
    const W = 720
    const H = 220
    const padL = 48
    const padR = 16
    const padT = 18
    const padB = 28
    const plotW = W - padL - padR
    const plotH = H - padT - padB
    const maxVal = revenueChart.maxRevenue > 0 ? revenueChart.maxRevenue : 1

    const points = series.map((item, idx) => {
      const x = series.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (series.length - 1)) * plotW
      const y = padT + plotH - (item.revenue / maxVal) * plotH
      return { ...item, idx, x, y }
    })

    const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    const areaPath = points.length > 0
      ? `M ${points[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} `
        + points.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
        + ` L ${points[points.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : ''

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(maxVal * ratio),
      y: padT + plotH - ratio * plotH,
    }))

    // Chỉ hiện nhãn trục X hợp lý để 31 ngày không dính chữ
    const step = series.length > 20 ? 5 : series.length > 12 ? 3 : 1

    return { W, H, padL, padR, padT, padB, plotH, points, polylinePoints, areaPath, yTicks, step }
  }, [revenueChart])

  const paymentBreakdown = useMemo(
    () => buildPaymentMethodBreakdown(payments),
    [payments]
  )

  const memberTierBreakdown = useMemo(() => {
    if (!customerStats) return []

    const tiers = [
      { key: 'BRONZE', label: 'Đồng', color: '#e58a5a', count: Number(customerStats.bronzeCount || 0) },
      { key: 'SILVER', label: 'Bạc', color: '#7f9db8', count: Number(customerStats.silverCount || 0) },
      { key: 'GOLD', label: 'Vàng', color: '#f2c14e', count: Number(customerStats.goldCount || 0) },
      { key: 'VIP', label: 'VIP Kim Cương', color: '#8c67d6', count: Number(customerStats.vipCount || 0) },
    ]
    const knownCustomerCount = tiers.reduce((sum, tier) => sum + tier.count, 0)
    const otherCustomerCount = Math.max(Number(customerStats.totalCustomers || 0) - knownCustomerCount, 0)
    if (otherCustomerCount > 0) {
      tiers.push({ key: 'OTHER', label: 'Khác', color: '#94a3b8', count: otherCustomerCount })
    }

    const total = Number(customerStats.totalCustomers || 0)
    return tiers.map((tier) => ({
      ...tier,
      percent: total > 0 ? Math.round((tier.count / total) * 1000) / 10 : 0,
    }))
  }, [customerStats])

  const memberTierDonutSegments = useMemo(() => {
    if (!customerStats) return []

    const radius = 58
    const circumference = 2 * Math.PI * radius
    const total = Number(customerStats.totalCustomers || 0)
    return memberTierBreakdown
      .filter((tier) => tier.count > 0)
      .map((tier, index, tiers) => {
        const offset = tiers.slice(0, index)
          .reduce((sum, previousTier) => sum + (total > 0 ? (previousTier.count / total) * circumference : 0), 0)
        const length = total > 0 ? (tier.count / total) * circumference : 0
        return {
          ...tier,
          radius,
          dashArray: `${length} ${circumference - length}`,
          dashOffset: -offset,
        }
      })
  }, [customerStats, memberTierBreakdown])

  const topDishes = useMemo(
    () => buildTopDishes(orders, menuItems, 5),
    [orders, menuItems]
  )

  const peakHours = useMemo(() => buildPeakHours(orders), [orders])

  const dayOfWeekStats = useMemo(() => buildDayOfWeekStats(orders), [orders])

  const categoryBreakdown = useMemo(() => buildCategoryBreakdown(orders, menuItems), [orders, menuItems])

  const categoryTotalRevenue = useMemo(
    () => categoryBreakdown.reduce((s, c) => s + c.revenue, 0),
    [categoryBreakdown]
  )

  const categoryDonutSegments = useMemo(() => {
    const radius = 58
    const circumference = 2 * Math.PI * radius
    let offset = 0
    return categoryBreakdown
      .filter((c) => c.revenue > 0)
      .map((c) => {
        const len = categoryTotalRevenue > 0 ? (c.revenue / categoryTotalRevenue) * circumference : 0
        const seg = {
          ...c,
          radius,
          dashArray: `${len} ${circumference - len}`,
          dashOffset: -offset,
        }
        offset += len
        return seg
      })
  }, [categoryBreakdown, categoryTotalRevenue])

  const handleExportExcel = () => {
    exportReportToExcel({
      periodLabel: `Tổng quan từ trước đến nay (Biểu đồ: ${timeBounds.label})`,
      kpis: {
        ...kpis,
        revenueGrowth: 0,
        ordersGrowth: 0,
      },
      revenueSeries: revenueChart.series,
      paymentBreakdown,
      topDishes,
      peakHours,
    })
  }

  const activePoint = hoveredIdx !== null ? lineChartGeo.points[hoveredIdx] : null

  return (
    <AdminLayout
      title="Báo cáo thống kê"
      subtitle="Tổng quan"
      actions={
        <div className="rep-topbar-actions">
          <button type="button" className="rep-btn-secondary" onClick={loadData} disabled={loading}>
            {loading ? 'Đang tải...' : 'Làm mới'}
          </button>
          <button type="button" className="rep-btn-excel" onClick={handleExportExcel}>
            Xuất Excel (.xlsx)
          </button>
          <button type="button" className="rep-btn-primary" onClick={() => window.print()}>
            Xuất PDF / In
          </button>
        </div>
      }
    >
      <div className="reports-admin-page">
        <div className="rep-print-header">
          <h2>NHÀ HÀNG HOA SEN — BÁO CÁO KINH DOANH</h2>
          <p>Kỳ báo cáo: {timeBounds.label} • Xuất lúc: {new Date().toLocaleString('vi-VN')}</p>
        </div>

        {/* 1. 8 Metric Cards tổng hợp TỪ TRƯỚC ĐẾN NAY (chia 2 hàng x 4 cột) */}
        <StatGrid columns={4}>
          <StatCard
            title="Tổng doanh thu"
            value={formatVND(kpis.revenue)}
            description={`Tháng này: ${formatVND(kpis.thisMonthRevenue)}`}
            variant="green"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
                <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
              </svg>
            }
          />

          <StatCard
            title="Tổng số đơn hàng"
            value={kpis.totalOrders}
            badge={`${kpis.completionRate}% xong`}
            description={`Xong: ${kpis.completedOrders} • Đang mở: ${kpis.activeOrders} • Hủy: ${kpis.cancelled}`}
            variant="blue"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                <path d="M8 7h8" />
                <path d="M8 11h8" />
                <path d="M8 15h5" />
              </svg>
            }
          />

          <StatCard
            title="Khách hàng thành viên"
            value={kpis.customerCount}
            description="Tổng số khách hàng trong hệ thống"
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
            title="Tổng số lượng đặt bàn"
            value={kpis.reservationCount}
            description={`${kpis.pendingReservations} đặt bàn sắp tới`}
            variant="gold"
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
            title="Số danh mục"
            value={kpis.categoryCount}
            description={`${kpis.activeCategories} danh mục đang hiển thị`}
            variant="neutral"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            }
          />

          <StatCard
            title="Số món ăn"
            value={kpis.menuItemCount}
            description={`${kpis.activeMenuItems} món đang phục vụ`}
            variant="green"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                <path d="M7 2v20" />
                <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
              </svg>
            }
          />

          <StatCard
            title="Số menu (Combo)"
            value={kpis.comboCount}
            description={`${kpis.activeCombos} combo đang áp dụng`}
            variant="blue"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            }
          />

          <StatCard
            title="Voucher đang hoạt động"
            value={kpis.activeVoucherCount}
            description={`Tổng ${kpis.totalVoucherCount} chương trình khuyến mãi`}
            variant="gold"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                <line x1="7" y1="7" x2="7.01" y2="7" />
              </svg>
            }
          />
        </StatGrid>

        {/* 2. Biểu đồ đường doanh thu (có chọn Tháng & Năm ngay tại đây) + Tỷ lệ thanh toán */}
        <div className="rep-grid-main">
          <div className="rep-card">
            <div className="rep-card-header">
              <div>
                <h3 className="rep-card-title">Biểu đồ doanh thu</h3>
                <p className="rep-card-sub">
                  {activePoint
                    ? `${activePoint.label}: ${formatVND(activePoint.revenue)} (${activePoint.orderCount} đơn)`
                    : `Xu hướng doanh thu ${timeBounds.label} (rê chuột lên điểm để xem chi tiết)`}
                </p>
              </div>

              <div className="rep-chart-controls">
                <select
                  className="rep-select"
                  value={selectedMonth}
                  onChange={(e) => handleChangeMonth(e.target.value)}
                  aria-label="Chọn tháng"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>

                <select
                  className="rep-select"
                  value={selectedYear}
                  onChange={(e) => { setSelectedYear(e.target.value); setHoveredIdx(null) }}
                  aria-label="Chọn năm"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>Năm {y}</option>
                  ))}
                </select>

                <div className="rep-seg-tabs">
                  <button
                    type="button"
                    className={`rep-seg-tab ${granularity === 'DAY' ? 'active' : ''}`}
                    onClick={() => setGranularity('DAY')}
                    disabled={selectedMonth === 'ALL'}
                  >
                    Ngày
                  </button>
                  <button
                    type="button"
                    className={`rep-seg-tab ${granularity === 'WEEK' ? 'active' : ''}`}
                    onClick={() => setGranularity('WEEK')}
                  >
                    Tuần
                  </button>
                  <button
                    type="button"
                    className={`rep-seg-tab ${granularity === 'MONTH' ? 'active' : ''}`}
                    onClick={() => setGranularity('MONTH')}
                  >
                    Tháng
                  </button>
                </div>
              </div>
            </div>

            {revenueChart.series.length === 0 ? (
              <div className="rep-empty">Chưa có dữ liệu doanh thu trong {timeBounds.label}.</div>
            ) : (
              <div className="rep-line-chart-box">
                <svg
                  viewBox={`0 0 ${lineChartGeo.W} ${lineChartGeo.H}`}
                  className="rep-line-svg"
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <defs>
                    <linearGradient id="repAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#285943" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#285943" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Đường lưới ngang + Nhãn trục Y */}
                  {lineChartGeo.yTicks.map((tick, i) => (
                    <g key={i}>
                      <line
                        x1={lineChartGeo.padL}
                        y1={tick.y}
                        x2={lineChartGeo.W - lineChartGeo.padR}
                        y2={tick.y}
                        stroke="#E7ECE7"
                        strokeDasharray={i === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={lineChartGeo.padL - 8}
                        y={tick.y + 4}
                        textAnchor="end"
                        className="rep-axis-text"
                      >
                        {formatCompactAxis(tick.value)}
                      </text>
                    </g>
                  ))}

                  {/* Vùng tô dưới đường */}
                  {lineChartGeo.areaPath && (
                    <path d={lineChartGeo.areaPath} fill="url(#repAreaGrad)" />
                  )}

                  {/* Đường doanh thu chính */}
                  {lineChartGeo.polylinePoints && (
                    <polyline
                      fill="none"
                      stroke="#285943"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={lineChartGeo.polylinePoints}
                    />
                  )}

                  {/* Đường gióng dọc khi hover */}
                  {activePoint && (
                    <line
                      x1={activePoint.x}
                      y1={lineChartGeo.padT}
                      x2={activePoint.x}
                      y2={lineChartGeo.padT + lineChartGeo.plotH}
                      stroke="#D5B46A"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Các điểm dữ liệu & vùng hover rộng */}
                  {lineChartGeo.points.map((pt) => {
                    const isHovered = hoveredIdx === pt.idx
                    const showXLabel = pt.idx % lineChartGeo.step === 0 || pt.idx === lineChartGeo.points.length - 1
                    return (
                      <g key={pt.key}>
                        {showXLabel && (
                          <text
                            x={pt.x}
                            y={lineChartGeo.H - 6}
                            textAnchor="middle"
                            className="rep-axis-text"
                          >
                            {pt.label}
                          </text>
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 5.5 : 3}
                          fill={isHovered ? '#D5B46A' : '#285943'}
                          stroke="#ffffff"
                          strokeWidth={isHovered ? 2 : 1.5}
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={12}
                          fill="transparent"
                          style={{ cursor: 'pointer' }}
                          onMouseEnter={() => setHoveredIdx(pt.idx)}
                        />
                      </g>
                    )
                  })}
                </svg>
              </div>
            )}
          </div>

          <div className="rep-card">
            <div className="rep-card-header">
              <div>
                <h3 className="rep-card-title">Hạng thẻ thành viên</h3>
                <p className="rep-card-sub">
                  {customerStats
                    ? `${Number(customerStats.totalCustomers || 0).toLocaleString('vi-VN')} khách hàng (từ trước đến nay)`
                    : 'Thống kê khách hàng từ hệ thống'}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="rep-empty">Đang tải dữ liệu hạng thành viên...</div>
            ) : customerStatsError ? (
              <div className="rep-empty" role="alert">{customerStatsError}</div>
            ) : Number(customerStats?.totalCustomers || 0) === 0 ? (
              <div className="rep-empty">Chưa có dữ liệu hạng thành viên.</div>
            ) : (
              <div className="rep-donut-wrap" onMouseLeave={() => setHoveredDonut(null)}>
                <div className="rep-donut-svg-box">
                  <svg
                    viewBox="0 0 150 150"
                    width="152"
                    height="152"
                    role="img"
                    aria-label="Tỷ lệ khách hàng theo hạng thành viên"
                  >
                    <circle cx="75" cy="75" r="58" fill="none" stroke="#f1f5f9" strokeWidth="20" />
                    {memberTierDonutSegments.map((seg) => (
                      <circle
                        key={seg.key}
                        cx="75"
                        cy="75"
                        r={seg.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="20"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        transform="rotate(-90 75 75)"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredDonut({ chart: 'member', item: seg })}
                      />
                    ))}
                  </svg>
                  <div className="rep-donut-center">
                    <span>Tổng khách</span>
                    <strong>{Number(customerStats.totalCustomers).toLocaleString('vi-VN')}</strong>
                  </div>
                  {hoveredDonut?.chart === 'member' && (
                    <div className="rep-donut-tooltip" role="status">
                      <div className="rep-donut-tooltip-title">
                        <span className="rep-donut-tooltip-dot" style={{ backgroundColor: hoveredDonut.item.color }} />
                        <strong>{hoveredDonut.item.label}: {hoveredDonut.item.count.toLocaleString('vi-VN')} khách</strong>
                      </div>
                      <span className="rep-donut-tooltip-detail">{hoveredDonut.item.percent}% khách hàng</span>
                    </div>
                  )}
                </div>

                <div className="rep-pay-list">
                  {memberTierBreakdown.map((tier) => (
                    <div key={tier.key} className="rep-pay-item">
                      <div className="rep-pay-row">
                        <span className="rep-pay-name">
                          <span className="rep-pay-dot" style={{ backgroundColor: tier.color }} />
                          {tier.label}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

              </div>
            )}
          </div>
        </div>

        {/* 3. Top món bán chạy & Khung giờ cao điểm */}
        <div className="rep-grid-secondary">
          <div className="rep-card">
            <div className="rep-card-header">
              <div>
                <h3 className="rep-card-title">Top món bán chạy</h3>
                <p className="rep-card-sub">Xếp hạng theo tổng số lượng bán ra từ trước đến nay</p>
              </div>
            </div>

            {topDishes.length === 0 ? (
              <div className="rep-empty">Chưa có món ăn nào được bán.</div>
            ) : (
              <table className="rep-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Món ăn / Combo</th>
                    <th>Số lượng</th>
                    <th style={{ textAlign: 'right' }}>Doanh thu</th>
                  </tr>
                </thead>
                <tbody>
                  {topDishes.map((dish) => (
                    <tr key={dish.id}>
                      <td>
                        <span className={`rep-rank ${dish.rank <= 3 ? `top-${dish.rank}` : ''}`}>
                          {dish.rank}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{dish.name}</div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{dish.category}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{dish.quantity}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatVND(dish.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="rep-card">
            <div className="rep-card-header">
              <div>
                <h3 className="rep-card-title">Khung giờ cao điểm</h3>
                <p className="rep-card-sub">
                  {peakHours.peakSlot && peakHours.peakSlot.orderCount > 0
                    ? `Khung giờ vàng: ${peakHours.peakSlot.label} (${peakHours.peakSlot.orderCount} đơn)`
                    : 'Mật độ đơn hàng theo giờ (07:00 – 23:00)'}
                </p>
              </div>
            </div>

            <SvgVerticalBarChart
              items={peakHours.hours.map((h) => ({ ...h, shortHour: `${String(h.hour).padStart(2, '0')}h` }))}
              valueKey="orderCount"
              labelKey="shortHour"
              highlightKey="isPeak"
              formatTick={(v) => String(v)}
              formatTooltip={(h) => `${h.label}: ${h.orderCount} đơn (${formatVND(h.revenue)})`}
            />
          </div>
        </div>

        {/* 4. Hàng phân tích chuyên sâu */}
        <div className="rep-grid-secondary">
          <div className="rep-card">
            <div className="rep-card-header">
              <div>
                <h3 className="rep-card-title">Doanh thu theo Thứ trong tuần</h3>
                <p className="rep-card-sub">
                  {dayOfWeekStats.bestDay?.revenue > 0
                    ? `Ngày cao nhất: ${dayOfWeekStats.bestDay.fullLabel} (${formatVND(dayOfWeekStats.bestDay.revenue)})`
                    : 'Hiệu suất kinh doanh từ Thứ 2 – Chủ nhật'}
                </p>
              </div>
            </div>

            <SvgVerticalBarChart
              items={dayOfWeekStats.days}
              valueKey="revenue"
              labelKey="label"
              highlightKey="isBest"
              formatTick={formatCompactAxis}
              formatTooltip={(d) => `${d.fullLabel}: ${formatVND(d.revenue)} (${d.orderCount} đơn)`}
            />
          </div>

          <div className="rep-card">
            <div className="rep-card-header">
              <div>
                <h3 className="rep-card-title">Cơ cấu doanh thu theo Danh mục</h3>
                <p className="rep-card-sub">Nhóm món ăn &amp; Combo đóng góp doanh thu</p>
              </div>
            </div>

            {categoryBreakdown.length === 0 ? (
              <div className="rep-empty">Chưa có dữ liệu danh mục món ăn.</div>
            ) : (
              <div className="rep-donut-wrap" onMouseLeave={() => setHoveredDonut(null)}>
                <div className="rep-donut-svg-box">
                  <svg
                    viewBox="0 0 150 150"
                    width="152"
                    height="152"
                    role="img"
                    aria-label="Tỷ lệ doanh thu theo danh mục món"
                  >
                    <circle cx="75" cy="75" r="58" fill="none" stroke="#f1f5f9" strokeWidth="20" />
                    {categoryDonutSegments.map((seg) => (
                      <circle
                        key={seg.category}
                        cx="75"
                        cy="75"
                        r={seg.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="20"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        transform="rotate(-90 75 75)"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredDonut({ chart: 'category', item: seg })}
                      />
                    ))}
                  </svg>
                  <div className="rep-donut-center">
                    <span>Tổng món</span>
                    <strong>{formatVND(categoryTotalRevenue)}</strong>
                  </div>
                  {hoveredDonut?.chart === 'category' && (
                    <div className="rep-donut-tooltip" role="status">
                      <div className="rep-donut-tooltip-title">
                        <span className="rep-donut-tooltip-dot" style={{ backgroundColor: hoveredDonut.item.color }} />
                        <strong>{hoveredDonut.item.category}: {hoveredDonut.item.quantity.toLocaleString('vi-VN')} món</strong>
                      </div>
                      <span className="rep-donut-tooltip-detail">{hoveredDonut.item.percent}% doanh thu</span>
                      <span className="rep-donut-tooltip-detail">{formatVND(hoveredDonut.item.revenue)}</span>
                    </div>
                  )}
                </div>

                <div className="rep-pay-list">
                  {categoryBreakdown.map((cat) => (
                    <div key={cat.category} className="rep-pay-item">
                      <div className="rep-pay-row">
                        <span className="rep-pay-name">
                          <span className="rep-pay-dot" style={{ backgroundColor: cat.color }} />
                          {cat.category}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

              </div>
            )}
          </div>

        </div>
      </div>
    </AdminLayout>
  )
}

export default ReportsPage
