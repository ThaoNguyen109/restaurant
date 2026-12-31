import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import CustomerNavbar from '../../components/customer/CustomerNavbar'
import { loginUser, registerCustomer } from '../../services/authService'
import { saveAuthSession, isCustomerLoggedIn } from '../../utils/auth'
import '../../styles/pages/customer/customer-theme.css'
import '../../styles/pages/customer/CustomerPortal.css'

export default function CustomerAuthPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const initialMode =
    searchParams.get('mode') === 'register' || location.pathname === '/customer/register'
      ? 'register'
      : 'login'
  const [mode, setMode] = useState(initialMode) // 'login' | 'register'
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  const [loginForm, setLoginForm] = useState({
    username: '',
    password: '',
  })

  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    email: '',
    username: '',
    password: '',
    confirmPassword: '',
    gender: 'MALE',
    birthday: '',
    address: '',
  })

  useEffect(() => {
    const requestedMode =
      searchParams.get('mode') === 'register' || location.pathname === '/customer/register'
        ? 'register'
        : 'login'
    setMode(requestedMode)
  }, [searchParams, location.pathname])

  useEffect(() => {
    if (isCustomerLoggedIn()) {
      navigate('/customer/profile', { replace: true })
      return
    }
    const authMessage = sessionStorage.getItem('authMessage')
    if (authMessage) {
      setInfoMsg(authMessage)
      sessionStorage.removeItem('authMessage')
    }
  }, [navigate])

  const handleLoginSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    if (!loginForm.username.trim() || !loginForm.password) {
      setErrorMsg('Vui lòng nhập tên đăng nhập / số điện thoại và mật khẩu.')
      return
    }

    setLoading(true)
    try {
      const resp = await loginUser({
        username: loginForm.username.trim(),
        password: loginForm.password,
      })
      saveAuthSession(resp, loginForm.username.trim())

      const role = (resp.role || '').toUpperCase()
      if (role === 'CUSTOMER') {
        navigate('/customer/profile')
      } else if (role === 'ADMIN') {
        navigate('/admin')
      } else if (role === 'MANAGER') {
        navigate('/manager')
      } else if (role === 'CASHIER') {
        navigate('/cashier')
      } else if (role === 'KITCHEN' || role === 'CHEF') {
        navigate('/kitchen')
      } else {
        navigate('/staff')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Đăng nhập thất bại')
    } finally {
      setLoading(false)
    }
  }

  const handleRegisterSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    if (!regForm.name.trim() || !regForm.phone.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ họ tên và số điện thoại.')
      return
    }
    if (!regForm.password || regForm.password.length < 6) {
      setErrorMsg('Mật khẩu phải có ít nhất 6 ký tự.')
      return
    }
    if (regForm.password !== regForm.confirmPassword) {
      setErrorMsg('Xác nhận mật khẩu không khớp.')
      return
    }

    setLoading(true)
    try {
      const resp = await registerCustomer({
        name: regForm.name.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim() || null,
        username: regForm.username.trim() || null,
        password: regForm.password,
        gender: regForm.gender,
        birthday: regForm.birthday || null,
        address: regForm.address.trim() || null,
      })
      saveAuthSession(resp, regForm.username.trim() || regForm.phone.trim())
      navigate('/customer/profile')
    } catch (err) {
      setErrorMsg(err.message || 'Đăng ký tài khoản thất bại')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="cp-portal-page cp-portal-page--fixed-nav sv-theme">
      <div className="sv-ambient-bg" />
      <div className="sv-gold-pattern" />
      <CustomerNavbar />

      <main className="cp-auth-main">
        <div className="cp-auth-shell">
          <div className="cp-auth-aside">
            <div>
              <span className="cp-auth-aside-badge">Hội Viên Nhà Hàng Hoa Sen</span>
              <h1>Đặc Quyền Thành Viên &amp; Tích Điểm</h1>
              <p>
                Đăng nhập để theo dõi điểm thưởng Lotus Points, hạng thẻ thành viên,
                lịch sử dùng bữa và quản lý các lượt đặt bàn của quý khách.
              </p>
            </div>

            <div className="cp-auth-perks">
              <div className="cp-auth-perk-item">
                <div className="cp-auth-perk-dot">✓</div>
                <span>Tích lũy tự động 1 điểm cho mỗi 10.000đ chi tiêu khi dùng bữa tại nhà hàng.</span>
              </div>
              <div className="cp-auth-perk-item">
                <div className="cp-auth-perk-dot">✓</div>
                <span>Nâng hạng tự động Đồng → Bạc → Vàng → VIP Kim Cương.</span>
              </div>
              <div className="cp-auth-perk-item">
                <div className="cp-auth-perk-dot">✓</div>
                <span>Đã từng tích điểm bằng SĐT tại quầy? Đăng ký bằng SĐT đó để đồng bộ ngay!</span>
              </div>
            </div>
          </div>

          <div className="cp-auth-card">
            <div className="cp-auth-tabs">
              <button
                type="button"
                className={`cp-auth-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => { setMode('login'); setErrorMsg('') }}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                className={`cp-auth-tab ${mode === 'register' ? 'active' : ''}`}
                onClick={() => { setMode('register'); setErrorMsg('') }}
              >
                Đăng ký thành viên
              </button>
            </div>

            {infoMsg && <div className="cp-auth-alert info">{infoMsg}</div>}
            {errorMsg && <div className="cp-auth-alert error">{errorMsg}</div>}

            {mode === 'login' ? (
              <form className="cp-auth-form" onSubmit={handleLoginSubmit}>
                <div className="cp-auth-field">
                  <label>Tên đăng nhập, SĐT hoặc Email <span>*</span></label>
                  <input
                    type="text"
                    placeholder="VD: khachhang01 hoặc 0901234561"
                    value={loginForm.username}
                    onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                    required
                  />
                </div>

                <div className="cp-auth-field">
                  <label>Mật khẩu <span>*</span></label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    required
                  />
                </div>

                <button type="submit" className="cp-auth-submit" disabled={loading}>
                  {loading ? 'Đang đăng nhập...' : 'Đăng nhập xem thông tin'}
                </button>

                <div className="cp-auth-demo-box">
                  <span style={{ fontSize: '12.5px', color: '#4b5563' }}>
                    Tài khoản khách hàng mẫu: <strong>khachhang01</strong> / <strong>123456</strong>
                  </span>
                  <button
                    type="button"
                    className="cp-auth-demo-btn"
                    onClick={() => setLoginForm({ username: 'khachhang01', password: '123456' })}
                  >
                    Điền nhanh
                  </button>
                </div>
              </form>
            ) : (
              <form className="cp-auth-form" onSubmit={handleRegisterSubmit}>
                <div className="cp-auth-grid-2">
                  <div className="cp-auth-field">
                    <label>Họ và tên <span>*</span></label>
                    <input
                      type="text"
                      placeholder="Nguyễn Văn An"
                      value={regForm.name}
                      onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="cp-auth-field">
                    <label>Số điện thoại <span>*</span></label>
                    <input
                      type="tel"
                      placeholder="0901234567"
                      value={regForm.phone}
                      onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="cp-auth-grid-2">
                  <div className="cp-auth-field">
                    <label>Tên đăng nhập (tuỳ chọn)</label>
                    <input
                      type="text"
                      placeholder="Mặc định dùng SĐT"
                      value={regForm.username}
                      onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                    />
                  </div>
                  <div className="cp-auth-field">
                    <label>Email</label>
                    <input
                      type="email"
                      placeholder="example@gmail.com"
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    />
                  </div>
                </div>

                <div className="cp-auth-grid-2">
                  <div className="cp-auth-field">
                    <label>Ngày sinh</label>
                    <input
                      type="date"
                      value={regForm.birthday}
                      onChange={(e) => setRegForm({ ...regForm, birthday: e.target.value })}
                    />
                  </div>
                  <div className="cp-auth-field">
                    <label>Giới tính</label>
                    <select
                      value={regForm.gender}
                      onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}
                    >
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                </div>

                <div className="cp-auth-grid-2">
                  <div className="cp-auth-field">
                    <label>Mật khẩu <span>*</span></label>
                    <input
                      type="password"
                      placeholder="Ít nhất 6 ký tự"
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      required
                    />
                  </div>
                  <div className="cp-auth-field">
                    <label>Xác nhận mật khẩu <span>*</span></label>
                    <input
                      type="password"
                      placeholder="Nhập lại mật khẩu"
                      value={regForm.confirmPassword}
                      onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="cp-auth-submit" disabled={loading}>
                  {loading ? 'Đang tạo tài khoản...' : 'Đăng ký hội viên'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
