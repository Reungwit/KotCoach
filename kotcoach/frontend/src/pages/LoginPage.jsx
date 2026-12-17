import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PlayCircle } from 'lucide-react'
import DemoGuideModal from '../components/DemoGuideModal'
import { loginStudent, registerStudent } from '../services/api'

const STUDENT_STORAGE_KEY = 'kotcoach_student'
const TOKEN_STORAGE_KEY = 'kotcoach_token'
const REMEMBER_LOGIN_KEY = 'kotcoach_remember_login'

const YEAR_LEVEL_OPTIONS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2']

/**
 * Student Authentication Page (Email+Password Login & Registration).
 *
 * @returns {JSX.Element} Centered authentication card UI.
 */
export default function LoginPage() {
  const navigate = useNavigate()
  const [auth_mode, set_auth_mode] = useState('login')
  const [show_password, set_show_password] = useState(false)

  // Login form state
  const [login_email, set_login_email] = useState('')
  const [login_password, set_login_password] = useState('')
  const [remember_me, set_remember_me] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(REMEMBER_LOGIN_KEY)
    if (!saved) return
    try {
      const parsed = JSON.parse(saved)
      if (parsed?.email) set_login_email(parsed.email)
      set_remember_me(true)
    } catch {
      localStorage.removeItem(REMEMBER_LOGIN_KEY)
    }
  }, [])

  // Register form state
  const [student_code, set_student_code] = useState('')
  const [full_name, set_full_name] = useState('')
  const [reg_email, set_reg_email] = useState('')
  const [year_level, set_year_level] = useState('ปวช.2')
  const [reg_password, set_reg_password] = useState('')
  const [confirm_password, set_confirm_password] = useState('')

  const [error_message, set_error_message] = useState('')
  const [is_submitting, set_is_submitting] = useState(false)
  const [is_demo_open, set_is_demo_open] = useState(false)

  /**
   * Handle login form submission with email and password.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Form submit event.
   * @returns {Promise<void>}
   */
  async function handle_login(event) {
    event.preventDefault()
    console.info(`[${new Date().toISOString()}] [INFO] LoginPage handle_login started`)
    set_error_message('')

    const trimmed_email = login_email.trim()
    if (!trimmed_email || !login_password) {
      set_error_message('กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน')
      return
    }

    set_is_submitting(true)
    try {
      const response = await loginStudent({
        email: trimmed_email,
        password: login_password,
      })

      localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(response.student))
      if (response.token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, response.token)
      }
      if (remember_me) {
        localStorage.setItem(REMEMBER_LOGIN_KEY, JSON.stringify({ email: trimmed_email }))
      } else {
        localStorage.removeItem(REMEMBER_LOGIN_KEY)
      }
      console.info(`[${new Date().toISOString()}] [INFO] LoginPage handle_login completed`)
      navigate('/workspace')
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] LoginPage handle_login failed:`, err)
      set_error_message(err.message || 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง')
    } finally {
      set_is_submitting(false)
    }
  }

  /**
   * Handle student registration with email, password, year_level, and learning_focus.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Form submit event.
   * @returns {Promise<void>}
   */
  async function handle_register(event) {
    event.preventDefault()
    console.info(`[${new Date().toISOString()}] [INFO] LoginPage handle_register started`)
    set_error_message('')

    const trimmed_code = student_code.trim()
    const trimmed_name = full_name.trim()
    const trimmed_email = reg_email.trim()

    if (!trimmed_code || !trimmed_name || !trimmed_email || !reg_password) {
      set_error_message('กรุณากรอกข้อมูลการสมัครสมาชิกให้ครบถ้วน')
      return
    }

    if (reg_password.length < 6) {
      set_error_message('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }

    if (reg_password !== confirm_password) {
      set_error_message('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน')
      return
    }

    set_is_submitting(true)
    try {
      const response = await registerStudent({
        student_code: trimmed_code,
        full_name: trimmed_name,
        email: trimmed_email,
        password: reg_password,
        year_level,
      })

      localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(response.student))
      if (response.token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, response.token)
      }
      console.info(`[${new Date().toISOString()}] [INFO] LoginPage handle_register completed`)
      navigate('/workspace')
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] LoginPage handle_register failed:`, err)
      set_error_message(err.message || 'สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
    } finally {
      set_is_submitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg bg-[#FFFFFF] rounded-2xl shadow-lg shadow-slate-200/70 border border-slate-200/80 p-8 animate-scale-in">
        <div className="text-center mb-6">
          <h1 className="text-4xl font-extrabold tracking-tight select-none">
            <span className="text-[#1E3A8A]">Kot</span>
            <span className="text-[#2563EB]">Coach</span>
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            โค้ช AI ผู้ช่วยถอดรหัสและฝึกคิดแก้ Error ภาษา Kotlin
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => {
              set_auth_mode('login')
              set_error_message('')
            }}
            className={`py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              auth_mode === 'login'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => {
              set_auth_mode('register')
              set_error_message('')
            }}
            className={`py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              auth_mode === 'register'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            สมัครสมาชิก
          </button>
        </div>

        {auth_mode === 'login' ? (
          <form onSubmit={handle_login} className="space-y-4">
            <div>
              <label htmlFor="login_email" className="block text-sm font-semibold text-slate-700 mb-1.5">
                อีเมล (Email)
              </label>
              <input
                id="login_email"
                type="email"
                value={login_email}
                onChange={(e) => set_login_email(e.target.value)}
                placeholder="เช่น somchai@student.ac.th"
                autoComplete="email"
                disabled={is_submitting}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            <div>
              <label htmlFor="login_password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                รหัสผ่าน (Password)
              </label>
              <div className="relative">
                <input
                  id="login_password"
                  type={show_password ? 'text' : 'password'}
                  value={login_password}
                  onChange={(e) => set_login_password(e.target.value)}
                  placeholder="กรอกรหัสผ่านของคุณ"
                  autoComplete="current-password"
                  disabled={is_submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 pr-16 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => set_show_password((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-[#2563EB] cursor-pointer"
                >
                  {show_password ? 'ซ่อน' : 'แสดง'}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember_me}
                onChange={(e) => set_remember_me(e.target.checked)}
                disabled={is_submitting}
                className="w-4 h-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span>จำอีเมลไว้ในเครื่องนี้</span>
            </label>

            {error_message && (
              <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error_message}
              </div>
            )}

            <button
              type="submit"
              disabled={is_submitting}
              className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 text-sm shadow-sm transition cursor-pointer"
            >
              {is_submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>
        ) : (
          <form onSubmit={handle_register} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="student_code" className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัสนักศึกษา <span className="text-red-500">*</span>
                </label>
                <input
                  id="student_code"
                  type="text"
                  value={student_code}
                  onChange={(e) => set_student_code(e.target.value)}
                  placeholder="เช่น 66209010001"
                  disabled={is_submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
                />
              </div>

              <div>
                <label htmlFor="year_level" className="block text-xs font-semibold text-slate-700 mb-1">
                  ชั้นปี <span className="text-red-500">*</span>
                </label>
                <select
                  id="year_level"
                  value={year_level}
                  onChange={(e) => set_year_level(e.target.value)}
                  disabled={is_submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
                >
                  {YEAR_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="full_name" className="block text-xs font-semibold text-slate-700 mb-1">
                ชื่อ-นามสกุล <span className="text-red-500">*</span>
              </label>
              <input
                id="full_name"
                type="text"
                value={full_name}
                onChange={(e) => set_full_name(e.target.value)}
                placeholder="เช่น สมชาย ใจดี"
                disabled={is_submitting}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            <div>
              <label htmlFor="reg_email" className="block text-xs font-semibold text-slate-700 mb-1">
                อีเมลสำหรับเข้าสู่ระบบ <span className="text-red-500">*</span>
              </label>
              <input
                id="reg_email"
                type="email"
                value={reg_email}
                onChange={(e) => set_reg_email(e.target.value)}
                placeholder="เช่น somchai@student.ac.th"
                disabled={is_submitting}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg_password" className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัสผ่าน (อย่างน้อย 6 ตัว) <span className="text-red-500">*</span>
                </label>
                <input
                  id="reg_password"
                  type="password"
                  value={reg_password}
                  onChange={(e) => set_reg_password(e.target.value)}
                  placeholder="ตั้งรหัสผ่าน"
                  disabled={is_submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
                />
              </div>

              <div>
                <label htmlFor="confirm_password" className="block text-xs font-semibold text-slate-700 mb-1">
                  ยืนยันรหัสผ่าน <span className="text-red-500">*</span>
                </label>
                <input
                  id="confirm_password"
                  type="password"
                  value={confirm_password}
                  onChange={(e) => set_confirm_password(e.target.value)}
                  placeholder="ยืนยันรหัสผ่าน"
                  disabled={is_submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
                />
              </div>
            </div>

            <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-[#1E3A8A]">
                การเรียนรู้ส่วนบุคคล: ต้องการให้ KotCoach เน้นหรือชำนาญด้านใดเป็นพิเศษ?
              </p>
              <div className="flex flex-wrap gap-1.5">
                {LEARNING_FOCUS_PRESETS.map((preset) => {
                  const active = selected_presets.includes(preset)
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => toggle_preset(preset)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-blue-200 text-slate-700 hover:border-[#2563EB]'
                      }`}
                    >
                      {preset}
                    </button>
                  )
                })}
              </div>
              <input
                type="text"
                value={custom_focus}
                onChange={(e) => set_custom_focus(e.target.value)}
                placeholder="หรือพิมพ์ความต้องการเพิ่มเติมเอง (เช่น อยากเข้าใจเรื่อง RecyclerView)..."
                disabled={is_submitting}
                className="w-full rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember_me}
                onChange={(e) => set_remember_me(e.target.checked)}
                disabled={is_submitting}
                className="w-4 h-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span>จำอีเมลไว้ในเครื่องนี้</span>
            </label>

            {error_message && (
              <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error_message}
              </div>
            )}

            <button
              type="submit"
              disabled={is_submitting}
              className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 text-sm shadow-sm transition cursor-pointer"
            >
              {is_submitting ? 'กำลังสมัครสมาชิก...' : 'สมัครสมาชิกและเริ่มใช้งาน'}
            </button>
          </form>
        )}
      </div>

      <footer className="mt-6 flex items-center justify-center gap-4 text-center">
        <button
          type="button"
          onClick={() => set_is_demo_open(true)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
        >
          <PlayCircle className="w-3.5 h-3.5" />
          <span>สาธิตการใช้งานระบบ</span>
        </button>
        <span className="text-slate-300">|</span>
        <Link
          to="/admin"
          className="text-xs text-slate-400 hover:text-[#2563EB] transition underline-offset-4 hover:underline"
        >
          สำหรับผู้สอน / ผู้ดูแลระบบ
        </Link>
      </footer>

      <DemoGuideModal isOpen={is_demo_open} onClose={() => set_is_demo_open(false)} />
    </div>
  )
}
