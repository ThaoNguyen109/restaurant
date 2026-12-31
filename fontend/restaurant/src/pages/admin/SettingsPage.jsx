import { useEffect, useState } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import { getSettings, updateSettings } from '../../services/settingsService'

const INITIAL_SETTINGS = {
  restaurantName: '',
  address: '',
  phone: '',
  openingHours: '',
  specialOffers: '',
  chatbotName: '',
  chatbotTone: '',
  chatbotInstructions: '',
}

function SettingsPage() {
  const [form, setForm] = useState(INITIAL_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [savingSection, setSavingSection] = useState(null) // 'restaurant' | 'chatbot' | null
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    let active = true
    getSettings()
      .then((data) => {
        if (!active) return
        setForm({
          restaurantName: data.restaurantName || '',
          address: data.address || '',
          phone: data.phone || '',
          openingHours: data.openingHours || '',
          specialOffers: data.specialOffers || '',
          chatbotName: data.chatbotName || '',
          chatbotTone: data.chatbotTone || '',
          chatbotInstructions: data.chatbotInstructions || '',
        })
      })
      .catch((err) => {
        if (!active) return
        setFeedback({ type: 'error', text: err.message || 'Không thể tải cấu hình' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
  }

  const handleSave = async (section) => {
    setFeedback(null)
    setSavingSection(section)
    try {
      const updated = await updateSettings(form)
      setForm({
        restaurantName: updated.restaurantName || '',
        address: updated.address || '',
        phone: updated.phone || '',
        openingHours: updated.openingHours || '',
        specialOffers: updated.specialOffers || '',
        chatbotName: updated.chatbotName || '',
        chatbotTone: updated.chatbotTone || '',
        chatbotInstructions: updated.chatbotInstructions || '',
      })
      setFeedback({
        type: 'success',
        text:
          section === 'chatbot'
            ? 'Đã lưu cấu hình Chatbot AI và làm mới dữ liệu trả lời tự động.'
            : 'Đã lưu thông tin nhà hàng. Chatbot AI cũng đã được cập nhật theo thông tin mới.',
      })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Lưu cấu hình thất bại' })
    } finally {
      setSavingSection(null)
    }
  }

  return (
    <AdminLayout
      title="Cài đặt hệ thống"
      subtitle="Cấu hình thông tin nhà hàng, kiến thức cho Chatbot AI và tùy chọn vận hành"
    >
      <div className="settings-layout">
        {feedback && (
          <div
            style={{
              marginBottom: '16px',
              padding: '12px 16px',
              borderRadius: '10px',
              fontSize: '0.88rem',
              fontWeight: 600,
              background: feedback.type === 'success' ? '#e8f5e9' : '#fee2e2',
              color: feedback.type === 'success' ? '#2e7d32' : '#991b1b',
              border: `1px solid ${feedback.type === 'success' ? '#a5d6a7' : '#fecaca'}`,
            }}
          >
            {feedback.text}
          </div>
        )}

        <div className="settings-row">
          <div className="settings-row__info">
            <h3>Thông tin nhà hàng</h3>
            <p>
              Tên hiển thị, địa chỉ, hotline, giờ mở cửa và ưu đãi chung. Chatbot AI sẽ tự động
              dùng các thông tin này để trả lời khách hàng.
            </p>
          </div>
          <section className="settings-section">
            <div className="form-group">
              <label htmlFor="res-name">Tên nhà hàng</label>
              <input
                id="res-name"
                type="text"
                placeholder="Nhà hàng Hoa Sen"
                value={form.restaurantName}
                onChange={handleChange('restaurantName')}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="res-address">Địa chỉ</label>
              <input
                id="res-address"
                type="text"
                placeholder="123 Đường ABC, TP HCM"
                value={form.address}
                onChange={handleChange('address')}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="res-phone">Số điện thoại / Hotline</label>
              <input
                id="res-phone"
                type="text"
                placeholder="(028) 3822 1234"
                value={form.phone}
                onChange={handleChange('phone')}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="res-hours">Giờ mở cửa</label>
              <input
                id="res-hours"
                type="text"
                placeholder="10:00 - 22:30 mỗi ngày (cả Thứ 7, Chủ nhật và Lễ Tết)"
                value={form.openingHours}
                onChange={handleChange('openingHours')}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="res-offers">Ưu đãi đặc biệt</label>
              <textarea
                id="res-offers"
                rows={3}
                placeholder="VD: Tặng món tráng miệng cho bàn từ 4 khách; Giảm 10% dịp sinh nhật khi đặt trước."
                value={form.specialOffers}
                onChange={handleChange('specialOffers')}
                disabled={loading}
              />
            </div>
            <div className="settings-section__footer">
              <button
                type="button"
                className="lotus-btn lotus-btn--primary"
                onClick={() => handleSave('restaurant')}
                disabled={loading || savingSection !== null}
              >
                {savingSection === 'restaurant' ? 'Đang lưu...' : 'Lưu thông tin nhà hàng'}
              </button>
            </div>
          </section>
        </div>

        <div className="settings-row">
          <div className="settings-row__info">
            <h3>Cấu hình Chatbot AI</h3>
            <p>
              Tùy chỉnh tên trợ lý ảo, giọng điệu giao tiếp và bổ sung kiến thức riêng (bãi đỗ xe,
              phòng VIP, chính sách đặt tiệc, thanh toán...) để Chatbot tư vấn chính xác.
            </p>
          </div>
          <section className="settings-section">
            <div className="form-group">
              <label htmlFor="bot-name">Tên hiển thị của Chatbot</label>
              <input
                id="bot-name"
                type="text"
                placeholder="Trợ lý Hoa Sen 🌸"
                value={form.chatbotName}
                onChange={handleChange('chatbotName')}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="bot-tone">Phong cách &amp; giọng điệu trả lời</label>
              <input
                id="bot-tone"
                type="text"
                placeholder="Thân thiện, niềm nở, hiếu khách, xưng hô 'Em' và gọi khách là 'Quý khách'."
                value={form.chatbotTone}
                onChange={handleChange('chatbotTone')}
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="bot-instructions">Kiến thức &amp; hướng dẫn bổ sung cho Chatbot</label>
              <textarea
                id="bot-instructions"
                rows={5}
                placeholder="VD: Có bãi giữ xe ô tô miễn phí; Có 3 phòng VIP sức chứa 10-30 khách; Nhận thanh toán tiền mặt, chuyển khoản và VNPay; Không phụ thu phí phục vụ..."
                value={form.chatbotInstructions}
                onChange={handleChange('chatbotInstructions')}
                disabled={loading}
              />
            </div>
            <div className="settings-section__footer">
              <button
                type="button"
                className="lotus-btn lotus-btn--primary"
                onClick={() => handleSave('chatbot')}
                disabled={loading || savingSection !== null}
              >
                {savingSection === 'chatbot' ? 'Đang lưu...' : 'Lưu cấu hình Chatbot'}
              </button>
            </div>
          </section>
        </div>

        <div className="settings-row">
          <div className="settings-row__info">
            <h3>Vận hành &amp; Sao lưu</h3>
            <p>Kiểm soát thông báo thời gian thực và lịch sao lưu dữ liệu tự động hàng ngày.</p>
          </div>
          <section className="settings-section">
            <div className="form-group checkbox">
              <input type="checkbox" id="notifications" defaultChecked />
              <label htmlFor="notifications">Bật thông báo đơn hàng &amp; đặt bàn theo thời gian thực</label>
            </div>
            <div className="form-group checkbox">
              <input type="checkbox" id="backup" defaultChecked />
              <label htmlFor="backup">Sao lưu dữ liệu tự động hàng ngày</label>
            </div>
            <div className="settings-section__footer">
              <button type="button" className="lotus-btn lotus-btn--primary">
                Lưu cài đặt
              </button>
            </div>
          </section>
        </div>

        <div className="settings-row">
          <div className="settings-row__info">
            <h3>Vùng nguy hiểm</h3>
            <p>Các thao tác bên dưới có thể ảnh hưởng đến dữ liệu vận hành và không thể hoàn tác.</p>
          </div>
          <section className="settings-section danger">
            <p>Xóa toàn bộ dữ liệu tạm hoặc đặt lại hệ thống về trạng thái ban đầu.</p>
            <div className="settings-section__footer">
              <button type="button" className="lotus-btn lotus-btn--danger">
                Xóa tất cả dữ liệu
              </button>
            </div>
          </section>
        </div>
      </div>
    </AdminLayout>
  )
}

export default SettingsPage
