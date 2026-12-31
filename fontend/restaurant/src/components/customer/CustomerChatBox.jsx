import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { sendChatMessage, requestChatHandoff } from '../../services/chatService'
import '../../styles/components/CustomerChatBox.css'

const CHAT_STORAGE_KEY = 'hoasen_chat_history_v1'

function createWelcomeMessage() {
  return {
    id: 'welcome-1',
    sender: 'bot',
    text: 'Kính chào quý khách! Em là Trợ lý Hoa Sen 🌸. Em có thể hỗ trợ quý khách **đặt bàn trực tiếp**, **tra cứu đơn hàng**, **tư vấn món theo ngân sách / chế độ ăn**, hoặc **tính mã voucher lợi nhất** ạ!',
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
  }
}

function loadSavedMessages() {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(-40)
      }
    }
  } catch {
    // Ignore parse/storage errors
  }
  return [createWelcomeMessage()]
}

/**
 * Hàm hỗ trợ định dạng text (hỗ trợ in đậm **tên món** và xuống dòng tự nhiên)
 */
function renderFormattedText(text) {
  if (!text) return null
  const lines = text.split('\n')
  return lines.map((line, lineIdx) => {
    const parts = []
    let lastIndex = 0
    const boldRegex = /\*\*(.*?)\*\*/g
    let match

    while ((match = boldRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.substring(lastIndex, match.index))
      }
      parts.push(<strong key={`${lineIdx}-${match.index}`}>{match[1]}</strong>)
      lastIndex = match.index + match[0].length
    }
    if (lastIndex < line.length) {
      parts.push(line.substring(lastIndex))
    }

    return (
      <span key={lineIdx} style={{ display: 'block', minHeight: line.trim() ? undefined : '0.4em' }}>
        {parts.length > 0 ? parts : '\u00A0'}
      </span>
    )
  })
}

export default function CustomerChatBox() {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showTooltip, setShowTooltip] = useState(true)
  const [unreadCount, setUnreadCount] = useState(1)
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)

  // Vị trí bong bóng chat (kéo thả tự do như Messenger)
  const [bubblePos, setBubblePos] = useState({ x: null, y: null })
  const dragRef = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    initialX: 0,
    initialY: 0,
    hasMoved: false,
  })

  // Danh sách tin nhắn (khôi phục từ localStorage để không mất khi chuyển trang / F5)
  const [messages, setMessages] = useState(loadSavedMessages)
  const [showHandoffForm, setShowHandoffForm] = useState(false)
  const [handoffForm, setHandoffForm] = useState({ customerName: '', customerPhone: '', summary: '' })
  const [handoffSending, setHandoffSending] = useState(false)

  // Lưu lịch sử chat vào localStorage mỗi khi có tin nhắn mới
  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)))
    } catch {
      // Ignore quota errors
    }
  }, [messages])

  const chatBodyRef = useRef(null)
  const inputRef = useRef(null)

  // Tự động cuộn xuống tin nhắn mới nhất
  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight
    }
  }, [messages, isTyping, isOpen])

  // Focus ô nhập khi mở chat trên desktop
  useEffect(() => {
    if (isOpen && !isMinimized && window.innerWidth > 640) {
      setTimeout(() => inputRef.current?.focus(), 250)
    }
  }, [isOpen, isMinimized])

  // Tự động ẩn tooltip chào sau 8 giây
  useEffect(() => {
    const timer = setTimeout(() => setShowTooltip(false), 8000)
    return () => clearTimeout(timer)
  }, [])

  const handleOpenChat = () => {
    setIsOpen(true)
    setIsMinimized(false)
    setShowTooltip(false)
    setUnreadCount(0)
  }

  const handleToggleMinimize = () => {
    setIsMinimized((prev) => !prev)
  }

  const handleCloseChat = () => {
    setIsOpen(false)
  }

  // ── Xử lý kéo thả bong bóng chat (Touch trên điện thoại & Mouse trên Desktop) ──
  const handleTouchStart = (e) => {
    const touch = e.touches[0]
    const btn = e.currentTarget
    const rect = btn.getBoundingClientRect()
    dragRef.current = {
      isDragging: true,
      startX: touch.clientX,
      startY: touch.clientY,
      initialX: rect.left,
      initialY: rect.top,
      hasMoved: false,
    }
  }

  const handleTouchMove = (e) => {
    if (!dragRef.current.isDragging) return
    const touch = e.touches[0]
    const deltaX = touch.clientX - dragRef.current.startX
    const deltaY = touch.clientY - dragRef.current.startY

    if (Math.hypot(deltaX, deltaY) > 8) {
      dragRef.current.hasMoved = true
    }

    if (dragRef.current.hasMoved) {
      if (e.cancelable) e.preventDefault()
      const newX = Math.min(Math.max(10, dragRef.current.initialX + deltaX), window.innerWidth - 65)
      const newY = Math.min(Math.max(10, dragRef.current.initialY + deltaY), window.innerHeight - 65)
      setBubblePos({ x: newX, y: newY })
    }
  }

  const handleTouchEnd = () => {
    if (!dragRef.current.hasMoved) {
      handleOpenChat()
    }
    dragRef.current.isDragging = false
  }

  const handleMouseDown = (e) => {
    if (e.button !== 0) return
    const btn = e.currentTarget
    const rect = btn.getBoundingClientRect()
    dragRef.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      initialX: rect.left,
      initialY: rect.top,
      hasMoved: false,
    }

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - dragRef.current.startX
      const deltaY = moveEvent.clientY - dragRef.current.startY
      if (Math.hypot(deltaX, deltaY) > 8) {
        dragRef.current.hasMoved = true
      }
      if (dragRef.current.hasMoved) {
        const newX = Math.min(Math.max(10, dragRef.current.initialX + deltaX), window.innerWidth - 65)
        const newY = Math.min(Math.max(10, dragRef.current.initialY + deltaY), window.innerHeight - 65)
        setBubblePos({ x: newX, y: newY })
      }
    }

    const onMouseUp = () => {
      if (!dragRef.current.hasMoved) {
        handleOpenChat()
      }
      dragRef.current.isDragging = false
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  // Quick replies mặc định ban đầu
  const defaultQuickPrompts = [
    { label: '📅 Đặt bàn trực tiếp', query: 'Tôi muốn đặt bàn trực tiếp qua chat' },
    { label: '🔍 Tra cứu đơn / bàn', query: 'Kiểm tra trạng thái đơn hàng và bàn đã đặt của tôi' },
    { label: '💸 Gợi ý theo ngân sách', query: 'Nhóm 4 người tầm 800k nên ăn gì ngon và dùng voucher nào?' },
    { label: '🏷️ Tính voucher lợi nhất', query: 'Đơn 500k áp mã voucher nào lợi nhất?' },
    { label: '🥗 Món chay / Ít cay', query: 'Nhà hàng có món thanh đạm, món chay hoặc ít cay cho trẻ em không?' },
  ]

  // Lấy gợi ý câu hỏi động từ tin nhắn bot gần nhất (nếu có)
  const lastBotMsg = [...messages].reverse().find((m) => m.sender === 'bot')
  const activeQuickChips =
    lastBotMsg?.quickReplies && lastBotMsg.quickReplies.length > 0
      ? lastBotMsg.quickReplies.map((q) => ({ label: q, query: q }))
      : defaultQuickPrompts

  const handleClearHistory = () => {
    const fresh = [createWelcomeMessage()]
    setMessages(fresh)
    setShowHandoffForm(false)
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(fresh))
    } catch {
      // Ignore
    }
  }

  const handleOpenHandoff = (prefillSummary = '') => {
    const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'user')
    setHandoffForm((prev) => ({
      ...prev,
      summary: prefillSummary || lastUserMsg?.text || 'Cần lễ tân hỗ trợ trực tiếp',
    }))
    setShowHandoffForm(true)
  }

  const handleSubmitHandoff = async (e) => {
    e.preventDefault()
    if (!handoffForm.summary.trim() || handoffSending) return
    setHandoffSending(true)
    try {
      const res = await requestChatHandoff({
        customerName: handoffForm.customerName,
        customerPhone: handoffForm.customerPhone,
        summary: handoffForm.summary,
      })
      setShowHandoffForm(false)
      setHandoffForm({ customerName: '', customerPhone: '', summary: '' })
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-handoff-${Date.now()}`,
          sender: 'bot',
          text: res.message || 'Dạ em đã chuyển yêu cầu tới Lễ tân Hoa Sen rồi ạ! 🌸',
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-handoff-err-${Date.now()}`,
          sender: 'bot',
          text: `Dạ chưa thể gửi yêu cầu tự động (${err.message}). Quý khách vui lòng gọi Hotline **(028) 3822 1234** để được lễ tân hỗ trợ ngay ạ! 🌸`,
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setHandoffSending(false)
    }
  }

  const handleSend = async (overrideText) => {
    const textToSend = (overrideText || inputMessage).trim()
    if (!textToSend || isTyping) return

    const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      time: nowStr,
    }

    const updatedMessages = [...messages, userMsg]
    setMessages(updatedMessages)
    if (!overrideText) setInputMessage('')
    setIsTyping(true)

    try {
      // Chuẩn bị ngữ cảnh 10 tin nhắn gần nhất
      const history = updatedMessages
        .slice(-10)
        .map((m) => ({
          role: m.sender === 'user' ? 'user' : 'model',
          text: m.text,
        }))

      const response = await sendChatMessage(textToSend, history)

      const botMsg = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: response.reply,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        actionText: response.actionText,
        actionUrl: response.actionUrl,
        quickReplies: response.quickReplies || [],
        suggestHandoff: Boolean(response.suggestHandoff),
      }
      setMessages((prev) => [...prev, botMsg])
    } catch (error) {
      console.error('Lỗi gọi Gemini AI chatbot:', error)
      const botErrMsg = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: 'Dạ, hiện tại đường truyền đang gián đoạn hoặc hệ thống đang được cập nhật. Quý khách có thể xem nhanh thực đơn hoặc liên hệ Hotline **(028) 3822 1234** để được tư vấn ngay ạ! 🌸',
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        actionText: 'Xem thực đơn',
        actionUrl: '/customer/menu',
      }
      setMessages((prev) => [...prev, botErrMsg])
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleActionClick = (url) => {
    if (!url) return
    if (url.startsWith('/customer#')) {
      const targetId = url.split('#')[1]
      navigate('/customer')
      setTimeout(() => {
        const el = document.getElementById(targetId)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      }, 300)
    } else {
      navigate(url)
    }
    // Thu nhỏ chatbox trên di động sau khi chuyển trang
    if (window.innerWidth <= 640) {
      setIsOpen(false)
    }
  }

  return (
    <aside
      className={`ccb-container ${bubblePos.x !== null && !isOpen ? 'has-custom-pos' : ''}`}
      style={
        bubblePos.x !== null && !isOpen
          ? { left: `${bubblePos.x}px`, top: `${bubblePos.y}px`, bottom: 'auto', right: 'auto' }
          : undefined
      }
      aria-label="Khung chat hỗ trợ khách hàng"
    >
      {/* ── BONG BÓNG GỢI Ý CHÀO MỪNG (DESKTOP) ── */}
      {!isOpen && showTooltip && (
        <div className="ccb-welcome-bubble" onClick={handleOpenChat}>
          <div className="ccb-welcome-bubble-text">
            <strong>Trợ lý Hoa Sen</strong>
            <span>Em có thể giúp gì cho quý khách hôm nay ạ?</span>
          </div>
          <button
            className="ccb-welcome-bubble-close"
            onClick={(e) => {
              e.stopPropagation()
              setShowTooltip(false)
            }}
            title="Đóng gợi ý"
          >
            ×
          </button>
        </div>
      )}

      {/* ── NÚT NỔI LAUNCHER (KÉO THẢ DI CHUYỂN NHƯ MESSENGER) ── */}
      {!isOpen && (
        <button
          className="ccb-launcher-btn"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          title="Trợ lý Hoa Sen — Nhấp để trò chuyện"
          aria-label="Mở Trợ lý Hoa Sen"
        >
          <span className="ccb-launcher-tooltip" aria-hidden="true">Trợ lý Hoa Sen</span>
          <div className="ccb-launcher-icon">
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <span className="ccb-launcher-lotus-mini" aria-hidden="true">
            <img src="/lotus-logo.png" alt="" className="ccb-lotus-avatar-img" />
          </span>
          {unreadCount > 0 && <span className="ccb-launcher-badge">{unreadCount}</span>}
        </button>
      )}

      {/* ── CỬA SỔ CHAT ── */}
      {isOpen && (
        <div className={`ccb-window ${isMinimized ? 'minimized' : ''}`}>
          {/* Header */}
          <div className="ccb-header">
            <div className="ccb-header-info">
              <div className="ccb-avatar">
                <img src="/lotus-logo.png" alt="Hoa Sen" className="ccb-lotus-avatar-img" />
                <span className="ccb-online-dot" title="Đang trực tuyến" />
              </div>
              <div className="ccb-header-text">
                <div className="ccb-header-title">Trợ Lý Hoa Sen 🌸</div>
                <div className="ccb-header-status">
                  <span className="ccb-pulse-dot" />
                  Gemini AI · Trực tuyến 24/7
                </div>
              </div>
            </div>

            <div className="ccb-header-actions">
              <button
                className="ccb-header-btn"
                onClick={handleClearHistory}
                title="Cuộc trò chuyện mới"
                aria-label="Xóa lịch sử trò chuyện"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
              <button
                className="ccb-header-btn"
                onClick={handleToggleMinimize}
                title={isMinimized ? 'Mở rộng' : 'Thu nhỏ'}
                aria-label="Thu nhỏ khung chat"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M5 12h14" />
                </svg>
              </button>
              <button
                className="ccb-header-btn ccb-header-close"
                onClick={handleCloseChat}
                title="Đóng chat"
                aria-label="Đóng khung chat"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Body nội dung (ẩn khi minimize) */}
          {!isMinimized && (
            <>
              <div className="ccb-body" ref={chatBodyRef}>
                <div className="ccb-date-divider">Hôm nay</div>

                {messages.map((m) => (
                  <div key={m.id} className={`ccb-message-row ${m.sender}`}>
                    {m.sender === 'bot' && (
                      <div className="ccb-msg-avatar">
                        <img src="/lotus-logo.png" alt="Hoa Sen" className="ccb-lotus-avatar-img" />
                      </div>
                    )}
                    <div className="ccb-bubble-wrap">
                      <div className="ccb-bubble">
                        <div className="ccb-bubble-text">{renderFormattedText(m.text)}</div>
                        {m.actionText && (
                          <button
                            className="ccb-msg-action-btn"
                            onClick={() => handleActionClick(m.actionUrl)}
                          >
                            <span>{m.actionText}</span>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M5 12h14" />
                              <path d="m12 5 7 7-7 7" />
                            </svg>
                          </button>
                        )}
                        {m.suggestHandoff && (
                          <button
                            className="ccb-handoff-btn"
                            onClick={() => handleOpenHandoff()}
                          >
                            <span>🛎️ Gửi yêu cầu lễ tân hỗ trợ</span>
                          </button>
                        )}
                      </div>
                      <span className="ccb-time">{m.time}</span>
                    </div>
                  </div>
                ))}

                {/* Hiệu ứng đang nhập tin nhắn */}
                {isTyping && (
                  <div className="ccb-message-row bot">
                    <div className="ccb-msg-avatar">
                      <img src="/lotus-logo.png" alt="Hoa Sen" className="ccb-lotus-avatar-img" />
                    </div>
                    <div className="ccb-bubble-wrap">
                      <div className="ccb-bubble ccb-typing-bubble">
                        <span className="ccb-dot" />
                        <span className="ccb-dot" />
                        <span className="ccb-dot" />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Form chuyển tiếp lễ tân (Human Handoff) */}
              {showHandoffForm && (
                <form className="ccb-handoff-card" onSubmit={handleSubmitHandoff}>
                  <div className="ccb-handoff-title">
                    <span>🛎️ Chuyển yêu cầu tới Lễ tân</span>
                    <button type="button" className="ccb-handoff-close" onClick={() => setShowHandoffForm(false)}>×</button>
                  </div>
                  <div className="ccb-handoff-row">
                    <input
                      type="text"
                      className="ccb-handoff-input"
                      placeholder="Tên của quý khách (tuỳ chọn)"
                      value={handoffForm.customerName}
                      onChange={(e) => setHandoffForm({ ...handoffForm, customerName: e.target.value })}
                    />
                    <input
                      type="text"
                      className="ccb-handoff-input"
                      placeholder="Số điện thoại liên hệ"
                      value={handoffForm.customerPhone}
                      onChange={(e) => setHandoffForm({ ...handoffForm, customerPhone: e.target.value })}
                    />
                  </div>
                  <input
                    type="text"
                    className="ccb-handoff-input"
                    placeholder="Nội dung cần hỗ trợ..."
                    value={handoffForm.summary}
                    onChange={(e) => setHandoffForm({ ...handoffForm, summary: e.target.value })}
                    required
                  />
                  <button type="submit" className="ccb-handoff-submit" disabled={handoffSending || !handoffForm.summary.trim()}>
                    {handoffSending ? 'Đang gửi...' : 'Gửi lễ tân ngay'}
                  </button>
                </form>
              )}

              {/* Quick suggestions pills (Ngữ cảnh động + Mặc định) */}
              <div className="ccb-quick-prompts">
                <div className="ccb-quick-scroll">
                  {activeQuickChips.map((p) => (
                    <button
                      key={p.label}
                      className="ccb-quick-chip"
                      onClick={() => handleSend(p.query)}
                      disabled={isTyping}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Footer */}
              <div className="ccb-footer">
                <div className="ccb-input-wrap">
                  <input
                    ref={inputRef}
                    type="text"
                    className="ccb-input"
                    placeholder="Hỏi món ăn, đặt bàn, tra cứu đơn..."
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isTyping}
                  />
                  <button
                    className="ccb-send-btn"
                    onClick={() => handleSend()}
                    disabled={!inputMessage.trim() || isTyping}
                    title="Gửi tin nhắn"
                    aria-label="Gửi tin nhắn"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13" />
                      <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                  </button>
                </div>
                <div className="ccb-footer-sub">
                  Hotline: <strong>(028) 3822 1234</strong> ·{' '}
                  <button
                    type="button"
                    className="ccb-footer-handoff-link"
                    onClick={() => handleOpenHandoff()}
                  >
                    Gặp lễ tân hỗ trợ
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  )
}
