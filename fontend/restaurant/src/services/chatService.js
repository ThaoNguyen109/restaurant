import { buildApiUrl } from '../config/api'

function getOptionalAuthHeaders() {
  const headers = {
    'Content-Type': 'application/json',
  }
  try {
    const token = localStorage.getItem('token')
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  } catch {
    // Ignore storage access errors
  }
  return headers
}

/**
 * Gửi tin nhắn đến API Chatbot Gemini thông qua Backend Spring Boot
 * @param {string} message - Tin nhắn của khách hàng
 * @param {Array<{role: string, text: string}>} history - Lịch sử hội thoại
 * @returns {Promise<{reply: string, actionText?: string, actionUrl?: string, quickReplies?: string[], suggestHandoff?: boolean}>}
 */
export async function sendChatMessage(message, history = []) {
  const url = buildApiUrl('/api/chat')

  const response = await fetch(url, {
    method: 'POST',
    headers: getOptionalAuthHeaders(),
    body: JSON.stringify({
      message,
      history,
    }),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.message || `Lỗi máy chủ (${response.status})`)
  }

  return await response.json()
}

/**
 * Gửi yêu cầu chuyển tiếp hỗ trợ tới Lễ tân / Quản lý (Human Handoff)
 */
export async function requestChatHandoff({ customerName, customerPhone, summary }) {
  const url = buildApiUrl('/api/chat/handoff')

  const response = await fetch(url, {
    method: 'POST',
    headers: getOptionalAuthHeaders(),
    body: JSON.stringify({
      customerName,
      customerPhone,
      summary,
    }),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.message || `Lỗi gửi yêu cầu (${response.status})`)
  }

  return await response.json()
}

/**
 * Bóc tách câu gọi món bằng giọng nói thành danh sách món + số lượng + ghi chú
 * @param {string} transcript
 * @returns {Promise<{items: Array, summary: string, usedGemini: boolean}>}
 */
export async function parseVoiceOrder(transcript) {
  const url = buildApiUrl('/api/chat/voice-order')

  const response = await fetch(url, {
    method: 'POST',
    headers: getOptionalAuthHeaders(),
    body: JSON.stringify({ transcript }),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.message || `Không thể xử lý giọng nói (${response.status})`)
  }

  return await response.json()
}

/**
 * Lấy gợi ý 1-2 món ăn kèm thông minh (Smart Upsell) từ AI dựa trên giỏ hàng
 * @param {Array} cartItems
 * @returns {Promise<{suggestions: Array, usedGemini: boolean}>}
 */
export async function getCartUpsell(cartItems = []) {
  const url = buildApiUrl('/api/chat/upsell')

  const payload = {
    items: cartItems.map((i) => ({
      itemType: i.itemType || 'MENU_ITEM',
      id: i.id,
      name: i.name,
      quantity: i.quantity || 1,
    })),
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: getOptionalAuthHeaders(),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    return { suggestions: [], usedGemini: false }
  }

  return await response.json()
}
