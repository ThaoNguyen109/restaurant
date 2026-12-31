import { getAuthHeaders, apiFetch } from './apiClient'

/**
 * 1. Danh sách người dùng phân trang & tìm kiếm theo từ khóa, role, status
 */
export async function getUsers({ keyword = '', role = '', status = '', group = '', page = 0, size = 10 } = {}) {
  const params = new URLSearchParams()
  if (keyword) params.append('keyword', keyword)
  if (role) params.append('role', role)
  if (status) params.append('status', status)
  if (group) params.append('group', group)
  params.append('page', page)
  params.append('size', size)

  const response = await apiFetch(`/api/users?${params.toString()}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  const data = await response.json().catch(() => ({ content: [], totalElements: 0, totalPages: 0 }))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể tải danh sách tài khoản')
  }
  return data
}

/**
 * 2. Lấy toàn bộ người dùng (không phân trang)
 */
export async function getAllUsers({ keyword = '', role = '', status = '', group = '' } = {}) {
  const params = new URLSearchParams()
  if (keyword) params.append('keyword', keyword)
  if (role) params.append('role', role)
  if (status) params.append('status', status)
  if (group) params.append('group', group)

  const queryString = params.toString() ? `?${params.toString()}` : ''
  const response = await apiFetch(`/api/users/all${queryString}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  const data = await response.json().catch(() => [])
  if (!response.ok) {
    throw new Error(data.message || 'Không thể tải danh sách tài khoản')
  }
  return data
}

/**
 * 3. Thống kê tổng quan người dùng
 */
export async function getUserStats(group = '') {
  const params = new URLSearchParams()
  if (group) params.append('group', group)
  const queryString = params.toString() ? `?${params.toString()}` : ''
  const response = await apiFetch(`/api/users/stats${queryString}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể tải thống kê tài khoản')
  }
  return data
}

/**
 * 4. Lấy chi tiết tài khoản theo ID
 */
export async function getUserById(id) {
  const response = await apiFetch(`/api/users/${id}`, {
    method: 'GET',
    headers: getAuthHeaders(),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể tải thông tin tài khoản')
  }
  return data
}

/**
 * 5. Tạo mới tài khoản
 */
export async function createUser(payload) {
  const response = await apiFetch('/api/users', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể tạo tài khoản mới')
  }
  return data
}

/**
 * 6. Cập nhật thông tin tài khoản
 */
export async function updateUser(id, payload) {
  const response = await apiFetch(`/api/users/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể cập nhật tài khoản')
  }
  return data
}

/**
 * 7. Cập nhật trạng thái (ACTIVE / INACTIVE / LOCKED)
 */
export async function updateUserStatus(id, status) {
  const response = await apiFetch(`/api/users/${id}/status`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ status }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể cập nhật trạng thái tài khoản')
  }
  return data
}

/**
 * 8. Đặt lại mật khẩu (reset password)
 */
export async function resetUserPassword(id, newPassword) {
  const response = await apiFetch(`/api/users/${id}/password`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ newPassword }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể đổi mật khẩu tài khoản')
  }
  return data
}

/**
 * 9. Xóa tài khoản
 */
export async function deleteUser(id) {
  const response = await apiFetch(`/api/users/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.message || 'Không thể xóa tài khoản')
  }
  return data
}
