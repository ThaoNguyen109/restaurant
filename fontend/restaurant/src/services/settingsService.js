import { apiFetch, getAuthHeaders } from './apiClient'

export async function getSettings() {
  const res = await apiFetch('/api/settings', {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.message || 'Không thể tải cấu hình hệ thống')
  }
  return data
}

export async function updateSettings(payload) {
  const res = await apiFetch('/api/settings', {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.message || 'Không thể lưu cấu hình hệ thống')
  }
  return data
}
