import { apiFetch, getAuthHeaders } from './apiClient'

export async function getMyNotifications({ unreadOnly = false, page = 0, size = 20 } = {}) {
  const params = new URLSearchParams({
    unreadOnly: String(unreadOnly),
    page: String(page),
    size: String(size),
  })
  const res = await apiFetch(`/api/notifications?${params.toString()}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể tải danh sách thông báo')
  }
  return res.json()
}

export async function getUnreadNotificationCount() {
  const res = await apiFetch('/api/notifications/unread-count', {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể lấy số thông báo chưa đọc')
  }
  return res.json()
}

export async function markNotificationAsRead(id) {
  const res = await apiFetch(`/api/notifications/${id}/read`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể đánh dấu đã đọc')
  }
  return res.json()
}

export async function markAllNotificationsAsRead() {
  const res = await apiFetch('/api/notifications/read-all', {
    method: 'PATCH',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể đánh dấu tất cả đã đọc')
  }
  return res.json()
}

export async function deleteNotification(id) {
  const res = await apiFetch(`/api/notifications/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể xóa thông báo')
  }
}

export async function broadcastNotification({ title, message, targetRoles = ['ALL'], priority = 'NORMAL', actionUrl = '' }) {
  const res = await apiFetch('/api/notifications/broadcast', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ title, message, targetRoles, priority, actionUrl: actionUrl || null }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || 'Không thể gửi thông báo hệ thống')
  }
  return res.json()
}

export async function sendCustomNotification(payload) {
  const res = await apiFetch('/api/notifications/send', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || 'Không thể gửi thông báo')
  }
  return res.json()
}

export async function getManagementNotifications({ type = '', channel = '', keyword = '', page = 0, size = 15 } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (type) params.set('type', type)
  if (channel) params.set('channel', channel)
  if (keyword.trim()) params.set('keyword', keyword.trim())

  const res = await apiFetch(`/api/notifications/manage?${params.toString()}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể tải lịch sử thông báo')
  }
  return res.json()
}

export async function getManagementNotificationStats() {
  const res = await apiFetch('/api/notifications/manage/stats', {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể tải thống kê thông báo')
  }
  return res.json()
}

export async function deleteManagedNotification(id) {
  const res = await apiFetch(`/api/notifications/manage/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  })
  if (!res.ok) {
    throw new Error('Không thể xóa thông báo')
  }
}
