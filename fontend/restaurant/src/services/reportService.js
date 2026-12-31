import * as XLSX from 'xlsx'

/**
 * Format tiền tệ VNĐ
 */
export function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

export function formatShortDate(d) {
  if (!d) return ''
  const date = new Date(d)
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
}

/**
 * Lấy ISO week number + year
 */
function getWeekKey(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7)
  return {
    key: `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`,
    label: `Tuần ${weekNo}/${d.getUTCFullYear()}`,
  }
}

/**
 * Tính toán khung thời gian lọc theo Tháng & Năm (month: 'ALL' hoặc 1..12)
 */
export function getMonthYearBounds(year, month) {
  const y = Number(year)
  if (month === 'ALL') {
    const start = new Date(y, 0, 1, 0, 0, 0, 0)
    const end = new Date(y, 11, 31, 23, 59, 59, 999)
    const prevStart = new Date(y - 1, 0, 1, 0, 0, 0, 0)
    const prevEnd = new Date(y - 1, 11, 31, 23, 59, 59, 999)
    return { start, end, prevStart, prevEnd, label: `Năm ${y}` }
  }

  const m = Number(month) - 1 // 0-indexed
  const start = new Date(y, m, 1, 0, 0, 0, 0)
  const end = new Date(y, m + 1, 0, 23, 59, 59, 999)
  const prevStart = new Date(y, m - 1, 1, 0, 0, 0, 0)
  const prevEnd = new Date(y, m, 0, 23, 59, 59, 999)
  return {
    start,
    end,
    prevStart,
    prevEnd,
    label: `Tháng ${String(month).padStart(2, '0')}/${y}`,
  }
}

/**
 * Tính toán khung thời gian lọc & kỳ trước đối ứng
 */
export function getTimeBounds(period, customStart, customEnd) {
  const now = new Date()
  let start, end, prevStart, prevEnd, label

  if (period === 'TODAY') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    prevStart = new Date(start)
    prevStart.setDate(prevStart.getDate() - 1)
    prevEnd = new Date(end)
    prevEnd.setDate(prevEnd.getDate() - 1)
    label = `Hôm nay (${formatShortDate(start)})`
  } else if (period === '7DAYS') {
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0)
    prevEnd = new Date(start.getTime() - 1)
    prevStart = new Date(prevEnd)
    prevStart.setDate(prevStart.getDate() - 6)
    prevStart.setHours(0, 0, 0, 0)
    label = `7 ngày qua (${formatShortDate(start)} - ${formatShortDate(end)})`
  } else if (period === 'THIS_MONTH') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
    prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0)
    prevEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
    label = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`
  } else if (period === 'LAST_MONTH') {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0)
    end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
    prevStart = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0, 0)
    prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59, 999)
    label = `Tháng ${start.getMonth() + 1}/${start.getFullYear()}`
  } else if (period === 'THIS_YEAR') {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999)
    prevStart = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0, 0)
    prevEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999)
    label = `Năm ${now.getFullYear()}`
  } else {
    const s = customStart ? new Date(customStart) : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)
    s.setHours(0, 0, 0, 0)
    const e = customEnd ? new Date(customEnd) : new Date()
    e.setHours(23, 59, 59, 999)
    start = s
    end = e
    const durationMs = Math.max(end.getTime() - start.getTime(), 86400000)
    prevEnd = new Date(start.getTime() - 1)
    prevStart = new Date(prevEnd.getTime() - durationMs)
    label = `${formatShortDate(start)} - ${formatShortDate(end)}`
  }

  return { start, end, prevStart, prevEnd, label }
}

/**
 * Chuỗi doanh thu theo Ngày / Tuần / Tháng
 */
export function buildRevenueSeries(completedOrders, start, end, granularity = 'DAY') {
  const buckets = new Map()

  if (granularity === 'DAY') {
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate())
    const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate())
    let guard = 0
    while (cursor <= endDay && guard < 90) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
      const label = `${String(cursor.getDate()).padStart(2, '0')}/${String(cursor.getMonth() + 1).padStart(2, '0')}`
      buckets.set(key, { key, label, revenue: 0, orderCount: 0 })
      cursor.setDate(cursor.getDate() + 1)
      guard++
    }
  } else if (granularity === 'MONTH') {
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    const endMonth = new Date(end.getFullYear(), end.getMonth(), 1)
    let guard = 0
    while (cursor <= endMonth && guard < 24) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
      const label = `T${cursor.getMonth() + 1}/${String(cursor.getFullYear()).slice(-2)}`
      buckets.set(key, { key, label, revenue: 0, orderCount: 0 })
      cursor.setMonth(cursor.getMonth() + 1)
      guard++
    }
  }

  completedOrders.forEach((order) => {
    if (!order.createdAt) return
    const d = new Date(order.createdAt)
    const amount = Number(order.finalAmount > 0 ? order.finalAmount : order.totalAmount || 0)

    let key, label
    if (granularity === 'DAY') {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
    } else if (granularity === 'WEEK') {
      const wk = getWeekKey(d)
      key = wk.key
      label = wk.label
    } else {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      label = `T${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}`
    }

    if (!buckets.has(key)) {
      buckets.set(key, { key, label, revenue: 0, orderCount: 0 })
    }
    const item = buckets.get(key)
    item.revenue += amount
    item.orderCount += 1
  })

  const series = Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key))
  const maxRevenue = Math.max(...series.map((s) => s.revenue), 1)
  return { series, maxRevenue }
}

/**
 * Thống kê tỷ lệ phương thức thanh toán (Tiền mặt vs VNPay vs CK vs Thẻ)
 */
export function buildPaymentMethodBreakdown(payments) {
  const defs = {
    CASH: { key: 'CASH', label: 'Tiền mặt', color: '#2a4736', count: 0, amount: 0 },
    VNPAY: { key: 'VNPAY', label: 'VNPay (QR / Thẻ)', color: '#d86888', count: 0, amount: 0 },
    BANK_TRANSFER: { key: 'BANK_TRANSFER', label: 'Chuyển khoản', color: '#3b82f6', count: 0, amount: 0 },
    CREDIT_CARD: { key: 'CREDIT_CARD', label: 'Thẻ tín dụng', color: '#f59e0b', count: 0, amount: 0 },
  }

  payments.forEach((p) => {
    if (p.status && p.status !== 'SUCCESS') return
    const method = (p.paymentMethod || 'CASH').toUpperCase()
    if (!defs[method]) {
      defs[method] = { key: method, label: method, color: '#64748b', count: 0, amount: 0 }
    }
    defs[method].count += 1
    defs[method].amount += Number(p.amount || 0)
  })

  const list = Object.values(defs)
  const totalAmount = list.reduce((s, m) => s + m.amount, 0)
  const totalCount = list.reduce((s, m) => s + m.count, 0)

  return {
    items: list.map((m) => ({
      ...m,
      percent: totalAmount > 0 ? Math.round((m.amount / totalAmount) * 1000) / 10 : 0,
    })),
    totalAmount,
    totalCount,
  }
}

/**
 * Thống kê Top món bán chạy
 */
export function buildTopDishes(orders, menuItems = [], limit = 10) {
  const menuCatMap = new Map()
  menuItems.forEach((m) => {
    menuCatMap.set(m.id, m.categoryName || 'Món lẻ')
  })

  const dishMap = new Map()
  orders.forEach((order) => {
    if (order.status === 'CANCELLED' || !Array.isArray(order.items)) return
    order.items.forEach((item) => {
      if (item.status === 'CANCELLED') return
      const isCombo = item.itemType === 'COMBO' || Boolean(item.comboId)
      const idKey = isCombo ? `combo_${item.comboId || item.id}` : `menu_${item.menuItemId || item.id}`
      const name = item.menuItemName || item.comboName || item.itemName || 'Món ăn'
      const category = isCombo ? 'Combo' : (menuCatMap.get(item.menuItemId) || 'Món chính')
      const qty = Number(item.quantity || 1)
      const unitPrice = Number(item.unitPrice || 0)
      const subtotal = Number(item.subtotal || unitPrice * qty)

      if (!dishMap.has(idKey)) {
        dishMap.set(idKey, { id: idKey, name, category, isCombo, unitPrice, quantity: 0, revenue: 0 })
      }
      const entry = dishMap.get(idKey)
      entry.quantity += qty
      entry.revenue += subtotal
    })
  })

  const sorted = Array.from(dishMap.values()).sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
  const top = sorted.slice(0, limit)
  const maxQty = Math.max(...top.map((d) => d.quantity), 1)
  return top.map((d, idx) => ({
    ...d,
    rank: idx + 1,
    percentOfTop: Math.round((d.quantity / maxQty) * 100),
  }))
}

/**
 * Phân tích khung giờ cao điểm theo từng giờ (07:00 - 23:00)
 */
export function buildPeakHours(orders) {
  const hours = []
  for (let h = 7; h <= 23; h++) {
    hours.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      orderCount: 0,
      revenue: 0,
    })
  }

  orders.forEach((order) => {
    if (!order.createdAt || order.status === 'CANCELLED') return
    const h = new Date(order.createdAt).getHours()
    const slot = hours.find((x) => x.hour === h)
    if (slot) {
      slot.orderCount += 1
      slot.revenue += Number(order.finalAmount > 0 ? order.finalAmount : order.totalAmount || 0)
    }
  })

  const maxOrders = Math.max(...hours.map((x) => x.orderCount), 1)
  let peakSlot = hours[0]
  hours.forEach((x) => {
    if (x.orderCount > peakSlot.orderCount) peakSlot = x
  })

  return {
    hours: hours.map((x) => ({
      ...x,
      intensity: Math.round((x.orderCount / maxOrders) * 100),
      isPeak: peakSlot.orderCount > 0 && x.hour === peakSlot.hour,
    })),
    peakSlot,
  }
}

/**
 * Thống kê doanh thu & số đơn theo Thứ trong tuần (T2 -> CN)
 */
export function buildDayOfWeekStats(orders) {
  // JS getDay(): 0 = CN, 1 = T2 ... 6 = T7 -> sắp xếp T2..CN
  const defs = [
    { jsDay: 1, label: 'T2', fullLabel: 'Thứ 2', orderCount: 0, revenue: 0 },
    { jsDay: 2, label: 'T3', fullLabel: 'Thứ 3', orderCount: 0, revenue: 0 },
    { jsDay: 3, label: 'T4', fullLabel: 'Thứ 4', orderCount: 0, revenue: 0 },
    { jsDay: 4, label: 'T5', fullLabel: 'Thứ 5', orderCount: 0, revenue: 0 },
    { jsDay: 5, label: 'T6', fullLabel: 'Thứ 6', orderCount: 0, revenue: 0 },
    { jsDay: 6, label: 'T7', fullLabel: 'Thứ 7', orderCount: 0, revenue: 0 },
    { jsDay: 0, label: 'CN', fullLabel: 'Chủ nhật', orderCount: 0, revenue: 0 },
  ]

  orders.forEach((o) => {
    if (!o.createdAt || o.status !== 'COMPLETED') return
    const d = new Date(o.createdAt).getDay()
    const slot = defs.find((x) => x.jsDay === d)
    if (slot) {
      slot.orderCount += 1
      slot.revenue += Number(o.finalAmount > 0 ? o.finalAmount : o.totalAmount || 0)
    }
  })

  const maxRevenue = Math.max(...defs.map((d) => d.revenue), 1)
  let bestDay = defs[0]
  defs.forEach((d) => {
    if (d.revenue > bestDay.revenue) bestDay = d
  })

  return {
    days: defs.map((d) => ({
      ...d,
      heightPct: d.revenue > 0 ? Math.max(Math.round((d.revenue / maxRevenue) * 100), 6) : 2,
      isBest: bestDay.revenue > 0 && d.jsDay === bestDay.jsDay,
    })),
    bestDay,
  }
}

/**
 * Cơ cấu doanh thu theo Danh mục món ăn & Combo
 */
export function buildCategoryBreakdown(orders, menuItems = []) {
  const menuCatMap = new Map()
  menuItems.forEach((m) => {
    menuCatMap.set(m.id, m.categoryName || 'Món lẻ')
  })

  const catMap = new Map()
  orders.forEach((order) => {
    if (order.status === 'CANCELLED' || !Array.isArray(order.items)) return
    order.items.forEach((item) => {
      if (item.status === 'CANCELLED') return
      const isCombo = item.itemType === 'COMBO' || Boolean(item.comboId)
      const category = isCombo ? 'Combo ưu đãi' : (menuCatMap.get(item.menuItemId) || 'Khác')
      const qty = Number(item.quantity || 1)
      const subtotal = Number(item.subtotal || Number(item.unitPrice || 0) * qty)

      if (!catMap.has(category)) {
        catMap.set(category, { category, quantity: 0, revenue: 0 })
      }
      const entry = catMap.get(category)
      entry.quantity += qty
      entry.revenue += subtotal
    })
  })

  const palette = ['#2a4736', '#d86888', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#64748b']
  const list = Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue)
  const totalRevenue = list.reduce((s, c) => s + c.revenue, 0)

  return list.slice(0, 6).map((c, idx) => ({
    ...c,
    color: palette[idx % palette.length],
    percent: totalRevenue > 0 ? Math.round((c.revenue / totalRevenue) * 1000) / 10 : 0,
  }))
}

/**
 * Phân tích hiệu suất đặt bàn (Hoàn thành / Chờ & Xác nhận / Hủy & Vắng mặt)
 */
export function buildReservationFunnel(reservations = []) {
  const total = reservations.length
  const completed = reservations.filter((r) => r.status === 'COMPLETED').length
  const confirmed = reservations.filter((r) => r.status === 'CONFIRMED').length
  const pending = reservations.filter((r) => r.status === 'PENDING').length
  const cancelled = reservations.filter((r) => r.status === 'CANCELLED').length
  const noShow = reservations.filter((r) => r.status === 'NO_SHOW').length

  const totalGuests = reservations
    .filter((r) => r.status !== 'CANCELLED' && r.status !== 'NO_SHOW')
    .reduce((s, r) => s + Number(r.numberOfGuests || 0), 0)

  const items = [
    { key: 'COMPLETED', label: 'Đã đến / Hoàn tất', count: completed, color: '#166534' },
    { key: 'CONFIRMED', label: 'Đã xác nhận', count: confirmed, color: '#2a4736' },
    { key: 'PENDING', label: 'Chờ duyệt', count: pending, color: '#f59e0b' },
    { key: 'CANCELLED', label: 'Đã hủy', count: cancelled, color: '#64748b' },
    { key: 'NO_SHOW', label: 'Vắng mặt (No-show)', count: noShow, color: '#dc2626' },
  ].map((it) => ({
    ...it,
    percent: total > 0 ? Math.round((it.count / total) * 100) : 0,
  }))

  return {
    total,
    totalGuests,
    conversionRate: total > 0 ? Math.round(((completed + confirmed) / total) * 100) : 0,
    noShowRate: total > 0 ? Math.round(((cancelled + noShow) / total) * 100) : 0,
    items,
  }
}

/**
 * Xuất toàn bộ báo cáo ra file Excel (.xlsx) nhiều sheet
 */
export function exportReportToExcel({
  periodLabel,
  kpis,
  revenueSeries,
  paymentBreakdown,
  topDishes,
  peakHours,
}) {
  const wb = XLSX.utils.book_new()

  // Sheet 1: Tổng quan KPI
  const kpiRows = [
    ['BÁO CÁO KINH DOANH NHÀ HÀNG HOA SEN'],
    ['Kỳ báo cáo:', periodLabel],
    ['Thời gian xuất:', new Date().toLocaleString('vi-VN')],
    [],
    ['Chỉ số', 'Giá trị', 'So với kỳ trước'],
    ['Tổng doanh thu (VNĐ)', kpis.revenue, `${kpis.revenueGrowth >= 0 ? '+' : ''}${kpis.revenueGrowth.toFixed(1)}%`],
    ['Tổng số đơn hàng', kpis.totalOrders, `${kpis.ordersGrowth >= 0 ? '+' : ''}${kpis.ordersGrowth.toFixed(1)}%`],
    ['Đơn hoàn tất', kpis.completedOrders, `${kpis.completionRate}% tổng đơn`],
    ['Giá trị đơn trung bình (AOV)', kpis.avgOrderValue, ''],
    ['Tổng giảm giá khuyến mãi', kpis.totalDiscount, ''],
    ['Tỷ lệ thanh toán không tiền mặt', `${kpis.cashlessRate}%`, ''],
  ]
  const wsKpi = XLSX.utils.aoa_to_sheet(kpiRows)
  wsKpi['!cols'] = [{ wch: 34 }, { wch: 22 }, { wch: 22 }]
  XLSX.utils.book_append_sheet(wb, wsKpi, 'Tong_Quan_KPI')

  // Sheet 2: Doanh thu theo kỳ
  const revRows = [
    ['Mốc thời gian', 'Số đơn hoàn tất', 'Doanh thu (VNĐ)'],
    ...revenueSeries.map((r) => [r.label, r.orderCount, r.revenue]),
  ]
  const wsRev = XLSX.utils.aoa_to_sheet(revRows)
  wsRev['!cols'] = [{ wch: 18 }, { wch: 18 }, { wch: 22 }]
  XLSX.utils.book_append_sheet(wb, wsRev, 'Doanh_Thu')

  // Sheet 3: Phương thức thanh toán
  const payRows = [
    ['Phương thức', 'Số giao dịch', 'Tổng tiền (VNĐ)', 'Tỷ trọng (%)'],
    ...paymentBreakdown.items.map((p) => [p.label, p.count, p.amount, `${p.percent}%`]),
  ]
  const wsPay = XLSX.utils.aoa_to_sheet(payRows)
  wsPay['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 22 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(wb, wsPay, 'Thanh_Toan')

  // Sheet 4: Top món bán chạy
  const dishRows = [
    ['Hạng', 'Tên món / Combo', 'Danh mục', 'Số lượng bán', 'Doanh thu (VNĐ)'],
    ...topDishes.map((d) => [d.rank, d.name, d.category, d.quantity, d.revenue]),
  ]
  const wsDish = XLSX.utils.aoa_to_sheet(dishRows)
  wsDish['!cols'] = [{ wch: 8 }, { wch: 32 }, { wch: 18 }, { wch: 16 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(wb, wsDish, 'Top_Mon_Ban_Chay')

  // Sheet 5: Khung giờ cao điểm
  const hourRows = [
    ['Khung giờ', 'Số đơn hàng', 'Doanh thu (VNĐ)', 'Ghi chú'],
    ...peakHours.hours.map((h) => [h.label, h.orderCount, h.revenue, h.isPeak ? 'Giờ cao điểm nhất' : '']),
  ]
  const wsHour = XLSX.utils.aoa_to_sheet(hourRows)
  wsHour['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 22 }]
  XLSX.utils.book_append_sheet(wb, wsHour, 'Khung_Gio_Cao_Diem')

  const todayStr = new Date().toISOString().split('T')[0]
  XLSX.writeFile(wb, `Bao_Cao_Nha_Hang_Hoa_Sen_${todayStr}.xlsx`)
}
