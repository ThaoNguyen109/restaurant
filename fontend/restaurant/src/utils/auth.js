/**
 * Helpers xác thực - parse JWT token phía client, kiểm tra quyền, đăng xuất
 */

/**
 * Lấy token từ localStorage
 */
export function getToken() {
  return localStorage.getItem('token')
}

/**
 * Lấy role của user hiện tại
 */
export function getRole() {
  return localStorage.getItem('userRole') || null
}

/**
 * Lấy username của user hiện tại
 */
export function getUsername() {
  return localStorage.getItem('username') || null
}

/**
 * Lấy họ tên hiển thị
 */
export function getFullName() {
  return localStorage.getItem('userFullName') || null
}

/**
 * Lấy customerId (nếu là tài khoản CUSTOMER)
 */
export function getCustomerId() {
  const id = localStorage.getItem('customerId')
  return id ? Number(id) : null
}

export function isCustomerLoggedIn() {
  return isAuthenticated() && getRole()?.toUpperCase() === 'CUSTOMER'
}

/**
 * Lưu phiên đăng nhập sau khi login/register thành công
 */
export function saveAuthSession(authResp, fallbackUsername = '') {
  if (!authResp?.token) return
  localStorage.setItem('token', authResp.token)
  localStorage.setItem('userRole', authResp.role || 'STAFF')
  localStorage.setItem('username', authResp.username || fallbackUsername)
  if (authResp.fullName) {
    localStorage.setItem('userFullName', authResp.fullName)
  } else {
    localStorage.removeItem('userFullName')
  }
  if (authResp.customerId != null) {
    localStorage.setItem('customerId', String(authResp.customerId))
  } else {
    localStorage.removeItem('customerId')
  }
}

/**
 * Parse payload của JWT token (không verify signature phía client)
 */
function parseJwtPayload(token) {
  try {
    const base64 = token.split('.')[1]
    const decoded = atob(base64.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

/**
 * Kiểm tra token có hết hạn chưa (kiểm tra phía client)
 * @returns {boolean} true nếu token đã hết hạn hoặc không hợp lệ
 */
export function isTokenExpired() {
  const token = getToken()
  if (!token) return true

  const payload = parseJwtPayload(token)
  if (!payload || !payload.exp) return true

  // exp là Unix timestamp tính bằng giây
  return Date.now() >= payload.exp * 1000
}

/**
 * Kiểm tra user đã đăng nhập và token còn hợp lệ
 */
export function isAuthenticated() {
  return getToken() !== null && !isTokenExpired()
}

/**
 * Kiểm tra user có role được phép không
 * @param {string[]} allowedRoles - Danh sách role được phép
 */
export function hasRole(allowedRoles) {
  if (!allowedRoles || allowedRoles.length === 0) return true
  const role = getRole()
  if (!role) return false
  return allowedRoles.includes(role.toUpperCase())
}

/**
 * Đăng xuất: xóa dữ liệu trong localStorage
 * @param {string} [reason] - Lý do đăng xuất
 * @param {string} [redirectTo] - Đường dẫn chuyển hướng sau khi đăng xuất
 */
export function logout(reason, redirectTo) {
  const previousRole = getRole()?.toUpperCase()
  localStorage.removeItem('token')
  localStorage.removeItem('userRole')
  localStorage.removeItem('username')
  localStorage.removeItem('userFullName')
  localStorage.removeItem('customerId')

  if (reason) {
    sessionStorage.setItem('authMessage', reason)
  }

  if (redirectTo) {
    window.location.href = redirectTo
  } else if (previousRole === 'CUSTOMER' || window.location.pathname.startsWith('/customer')) {
    window.location.href = '/customer/login'
  } else {
    window.location.href = '/'
  }
}
