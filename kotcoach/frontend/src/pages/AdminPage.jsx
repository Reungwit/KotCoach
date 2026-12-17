import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  KeyRound,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import {
  deleteAdminRecord,
  fetchActiveTopic,
  fetchAdminAnalytics,
  fetchAdminRecords,
  fetchAdminStudents,
  fetchAdminTranscript,
  getExportCsvUrl,
  updateActiveTopic,
  updateAdminStudent,
} from '../services/api'

const YEAR_OPTIONS = ['', 'ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2']

/**
 * Clean Chat Transcript Modal for inspecting full user/AI conversation bubbles.
 */
function ChatTranscriptModal({ isOpen, onClose, transcript, isLoading }) {
  if (!isOpen) return null

  const session = transcript?.session
  const messages = transcript?.messages || []

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transcript-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-scale-in">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-4">
          <div>
            <h2 id="transcript-modal-title" className="text-base font-bold text-[#1E3A8A]">
              บันทึกการสนทนาเต็ม (Session #{session?.id || '-'})
            </h2>
            {session && (
              <p className="text-xs text-slate-600 mt-0.5">
                {session.full_name} ({session.student_code}) • {session.activity_name} •{' '}
                <span className="font-semibold text-[#2563EB]">{session.error_type || 'Other'}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5 bg-[#F8FAFC]">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-slate-500">กำลังโหลดบทสนทนา...</div>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">ไม่พบข้อความในเซสชันนี้</div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-xs ${
                    m.sender === 'user'
                      ? 'bg-[#2563EB] text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between gap-3 text-[11px] font-semibold mb-1 ${
                      m.sender === 'user' ? 'text-blue-100' : 'text-[#2563EB]'
                    }`}
                  >
                    <span>{m.sender === 'user' ? 'นักศึกษา' : 'KotCoach AI'}</span>
                    <span className="font-mono opacity-80">{m.created_at}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Teacher / Researcher Admin Dashboard with Research Analytics, Filters, Auto-Refresh, and Transcript Viewer.
 */
export default function AdminPage() {
  const [passcode_input, set_passcode_input] = useState('')
  const [active_passcode, set_active_passcode] = useState('')
  const [is_authenticated, set_is_authenticated] = useState(false)
  const [is_loading, set_is_loading] = useState(false)
  const [error_message, set_error_message] = useState('')
  const [active_tab, set_active_tab] = useState('logs')

  const [logs_data, set_logs_data] = useState([])
  const [chats_data, set_chats_data] = useState([])
  const [students_data, set_students_data] = useState([])
  const [analytics, set_analytics] = useState({
    error_distribution: [],
    weekly_trends: [],
    struggling_sessions: [],
  })

  // Global Active Topic
  const [active_topic, set_active_topic] = useState('')
  const [is_saving_topic, set_is_saving_topic] = useState(false)
  const [toast_msg, set_toast_msg] = useState('')

  // Reset Password Modal
  const [reset_target, set_reset_target] = useState(null)
  const [new_password_input, set_new_password_input] = useState('')
  const [is_updating_student, set_is_updating_student] = useState(false)

  // Left Student Filter Sidebar
  const [selected_student_code, set_selected_student_code] = useState('')
  const [student_sidebar_search, set_student_sidebar_search] = useState('')

  // Filter Bar & Auto-Refresh
  const [filters, set_filters] = useState({
    start_date: '',
    end_date: '',
    activity_name: '',
    year_level: '',
    search: '',
  })
  const [auto_refresh, set_auto_refresh] = useState(false)

  // Transcript Modal
  const [transcript_open, set_transcript_open] = useState(false)
  const [transcript_loading, set_transcript_loading] = useState(false)
  const [transcript_data, set_transcript_data] = useState(null)

  const load_dashboard_data = useCallback(
    async (passcode, active_filters = filters, silent = false) => {
      if (!silent) set_is_loading(true)
      set_error_message('')

      try {
        const [logs_res, chats_res, analytics_res, students_res, topic_res] = await Promise.all([
          fetchAdminRecords('logs', passcode),
          fetchAdminRecords('chats', passcode),
          fetchAdminAnalytics(passcode, active_filters),
          fetchAdminStudents(passcode),
          fetchActiveTopic(),
        ])

        set_logs_data(Array.isArray(logs_res.data) ? logs_res.data : [])
        set_chats_data(Array.isArray(chats_res.data) ? chats_res.data : [])
        set_students_data(Array.isArray(students_res.students) ? students_res.students : [])
        if (topic_res?.active_topic !== undefined) {
          set_active_topic(topic_res.active_topic)
        }
        set_analytics({
          error_distribution: analytics_res.error_distribution || [],
          weekly_trends: analytics_res.weekly_trends || [],
          struggling_sessions: analytics_res.struggling_sessions || [],
        })
        set_active_passcode(passcode)
        set_is_authenticated(true)
      } catch (err) {
        if (!silent) {
          set_error_message(err.message || 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง')
          set_is_authenticated(false)
        }
      } finally {
        if (!silent) set_is_loading(false)
      }
    },
    [filters]
  )

  useEffect(() => {
    if (!is_authenticated || !auto_refresh || !active_passcode) return
    const timer = setInterval(() => {
      load_dashboard_data(active_passcode, filters, true)
    }, 30000)
    return () => clearInterval(timer)
  }, [is_authenticated, auto_refresh, active_passcode, filters, load_dashboard_data])

  async function handle_login(event) {
    event.preventDefault()
    const trimmed = passcode_input.trim()
    if (!trimmed) {
      set_error_message('กรุณากรอกรหัสผ่านผู้ดูแลระบบ')
      return
    }
    await load_dashboard_data(trimmed, filters, false)
  }

  function show_toast(msg) {
    set_toast_msg(msg)
    setTimeout(() => set_toast_msg(''), 3000)
  }

  async function handle_save_topic(event) {
    event.preventDefault()
    if (!active_passcode || !active_topic.trim()) return
    set_is_saving_topic(true)
    try {
      await updateActiveTopic(active_passcode, active_topic.trim())
      show_toast('บันทึกหัวข้อบทเรียนประจำคาบเรียบร้อยแล้ว!')
    } catch (err) {
      set_error_message(err.message || 'บันทึกหัวข้อไม่สำเร็จ')
    } finally {
      set_is_saving_topic(false)
    }
  }

  async function handle_delete_record(target, label) {
    if (!active_passcode) return
    if (!window.confirm(`ต้องการลบ${label}นี้ถาวรใช่หรือไม่?`)) return
    try {
      await deleteAdminRecord(active_passcode, target)
      show_toast(`ลบ${label}เรียบร้อยแล้ว`)
      await load_dashboard_data(active_passcode, filters, true)
    } catch (err) {
      set_error_message(err.message || 'ลบข้อมูลไม่สำเร็จ')
    }
  }

  async function handle_adjust_points(student_row) {
    if (!active_passcode) return
    const next_str = window.prompt(
      `ปรับแต้มสะสมของ ${student_row.full_name} (${student_row.student_code}):`,
      String(student_row.points ?? 0)
    )
    if (next_str === null) return
    const parsed = Number(next_str)
    if (Number.isNaN(parsed) || parsed < 0) return

    try {
      await updateAdminStudent(active_passcode, {
        student_id: Number(student_row.id),
        points: Math.floor(parsed),
      })
      show_toast('อัปเดตแต้มสะสมเรียบร้อยแล้ว')
      await load_dashboard_data(active_passcode, filters, true)
    } catch (err) {
      set_error_message(err.message || 'อัปเดตแต้มไม่สำเร็จ')
    }
  }

  async function handle_reset_password(event) {
    event.preventDefault()
    if (!active_passcode || !reset_target || new_password_input.length < 6) return
    set_is_updating_student(true)
    try {
      await updateAdminStudent(active_passcode, {
        student_id: Number(reset_target.id),
        new_password: new_password_input,
      })
      set_reset_target(null)
      set_new_password_input('')
      show_toast('รีเซ็ตรหัสผ่านนักศึกษาเรียบร้อยแล้ว')
    } catch (err) {
      set_error_message(err.message || 'รีเซ็ตรหัสผ่านไม่สำเร็จ')
    } finally {
      set_is_updating_student(false)
    }
  }

  function handle_logout() {
    set_auto_refresh(false)
    set_is_authenticated(false)
    set_active_passcode('')
    set_passcode_input('')
    set_logs_data([])
    set_chats_data([])
  }

  async function handle_open_transcript(session_id) {
    if (!active_passcode || !session_id) return
    set_transcript_open(true)
    set_transcript_loading(true)
    set_transcript_data(null)
    try {
      const res = await fetchAdminTranscript(active_passcode, Number(session_id))
      set_transcript_data(res)
    } catch {
      set_transcript_data(null)
    } finally {
      set_transcript_loading(false)
    }
  }

  const total_students = useMemo(() => {
    const unique_codes = new Set()
    logs_data.forEach((row) => {
      if (row.student_code) unique_codes.add(row.student_code)
    })
    chats_data.forEach((row) => {
      if (row.student_code) unique_codes.add(row.student_code)
    })
    return unique_codes.size
  }, [logs_data, chats_data])

  const max_error_count = useMemo(() => {
    return Math.max(1, ...analytics.error_distribution.map((e) => Number(e.count || 0)))
  }, [analytics.error_distribution])

  const sidebar_students = useMemo(() => {
    const q = student_sidebar_search.trim().toLowerCase()
    const list = students_data.filter((st) => {
      if (!q) return true
      return (
        String(st.full_name || '').toLowerCase().includes(q) ||
        String(st.student_code || '').toLowerCase().includes(q)
      )
    })
    return list
  }, [students_data, student_sidebar_search])

  const filtered_logs_data = useMemo(() => {
    if (!selected_student_code) return logs_data
    return logs_data.filter((row) => row.student_code === selected_student_code)
  }, [logs_data, selected_student_code])

  const filtered_chats_data = useMemo(() => {
    if (!selected_student_code) return chats_data
    return chats_data.filter((row) => row.student_code === selected_student_code)
  }, [chats_data, selected_student_code])

  if (!is_authenticated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-[#FFFFFF] rounded-2xl shadow-lg shadow-slate-200/70 border border-slate-200 p-8 animate-scale-in">
          <div className="text-center mb-6">
            <h1 className="text-3xl font-extrabold tracking-tight">
              <span className="text-[#1E3A8A]">Kot</span>
              <span className="text-[#2563EB]">Coach</span>
              <span className="ml-2 text-sm font-semibold text-slate-500">Admin</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              หน้าสำหรับผู้สอนและนักวิจัย (กรุณายืนยันรหัสผ่าน)
            </p>
          </div>

          <form onSubmit={handle_login} className="space-y-4">
            <div>
              <label htmlFor="admin_passcode" className="block text-sm font-semibold text-slate-700 mb-1.5">
                รหัสผ่านผู้ดูแลระบบ (ADMIN_PASSCODE)
              </label>
              <input
                id="admin_passcode"
                type="password"
                value={passcode_input}
                onChange={(e) => set_passcode_input(e.target.value)}
                disabled={is_loading}
                placeholder="กรอกรหัสผ่านผู้ดูแลระบบ"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            {error_message && (
              <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error_message}
              </div>
            )}

            <button
              type="submit"
              disabled={is_loading}
              className="w-full rounded-xl bg-[#1E3A8A] hover:bg-[#2563EB] disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm shadow-sm transition cursor-pointer"
            >
              {is_loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบผู้ดูแล'}
            </button>
          </form>
        </div>

        <footer className="mt-6">
          <Link to="/login" className="text-xs text-slate-400 hover:text-[#2563EB] transition">
            ← กลับหน้าเข้าสู่ระบบนักศึกษา
          </Link>
        </footer>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-[#FFFFFF] border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl font-extrabold tracking-tight">
            <span className="text-[#1E3A8A]">Kot</span>
            <span className="text-[#2563EB]">Coach</span>
          </span>
          <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-0.5 text-xs font-semibold text-[#1E3A8A]">
            Dashboard ผู้สอน / นักวิจัย
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => set_auto_refresh((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              auto_refresh
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${auto_refresh ? 'animate-spin' : ''}`} />
            <span>Auto-Refresh (30s): {auto_refresh ? 'เปิด' : 'ปิด'}</span>
          </button>

          <button
            type="button"
            onClick={() => load_dashboard_data(active_passcode, filters, false)}
            disabled={is_loading}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium px-3.5 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            {is_loading ? 'กำลังโหลด...' : 'รีเฟรชข้อมูล'}
          </button>

          <button
            type="button"
            onClick={handle_logout}
            className="rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 font-medium px-3.5 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            ออกจากระบบ
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {toast_msg && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-700 animate-fade-in"
          >
            {toast_msg}
          </div>
        )}

        {/* Global Active Topic Card */}
        <section className="bg-[#FFFFFF] rounded-2xl border border-blue-200 p-4 shadow-xs">
          <form onSubmit={handle_save_topic} className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1E3A8A] shrink-0">
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              <span>หัวข้อบทเรียน / ใบงานประจำคาบนี้:</span>
            </div>
            <input
              type="text"
              value={active_topic}
              onChange={(e) => set_active_topic(e.target.value)}
              placeholder="เช่น การสร้างตัวแปรและชนิดข้อมูล (Kotlin)"
              className="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={is_saving_topic}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 text-white font-semibold px-4 py-2 text-xs sm:text-sm transition cursor-pointer shrink-0"
            >
              {is_saving_topic ? 'กำลังบันทึก...' : 'บันทึกหัวข้อประจำคาบ'}
            </button>
          </form>
        </section>

        {/* Filter Bar */}
        <section className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">ตั้งแต่วันที่</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => set_filters((f) => ({ ...f, start_date: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">ถึงวันที่</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => set_filters((f) => ({ ...f, end_date: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">เรื่องที่เรียน / ใบงาน</label>
              <input
                type="text"
                value={filters.activity_name}
                onChange={(e) => set_filters((f) => ({ ...f, activity_name: e.target.value }))}
                placeholder="เช่น Null Safety"
                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">ชั้นปี</label>
              <select
                value={filters.year_level}
                onChange={(e) => set_filters((f) => ({ ...f, year_level: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">ทุกชั้นปี</option>
                {YEAR_OPTIONS.filter(Boolean).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">ค้นหานักศึกษา</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => set_filters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="ชื่อ, รหัส, อีเมล"
                  className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => load_dashboard_data(active_passcode, filters, false)}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold py-2 px-4 text-xs transition cursor-pointer"
            >
              กรองข้อมูล
            </button>
          </div>
        </section>

        {/* Top Summary Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">นักศึกษาที่มีการใช้งาน</p>
            <p className="mt-2 text-3xl font-extrabold text-[#1E3A8A]">{total_students}</p>
          </div>
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">Debugging Logs</p>
            <p className="mt-2 text-3xl font-extrabold text-[#2563EB]">{logs_data.length}</p>
          </div>
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">ข้อความแชต AI</p>
            <p className="mt-2 text-3xl font-extrabold text-[#1E3A8A]">{chats_data.length}</p>
          </div>
          <div className="bg-[#FFFFFF] rounded-2xl border border-red-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-red-600 uppercase flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>ติดปัญหา (≥ 5 รอบ)</span>
            </p>
            <p className="mt-2 text-3xl font-extrabold text-red-600">
              {analytics.struggling_sessions.length}
            </p>
          </div>
        </section>

        {/* Research Charts Section */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
              <BarChart3 className="w-4 h-4 text-[#2563EB]" />
              <span>สัดส่วนประเภท Error (Error Distribution)</span>
            </div>
            {analytics.error_distribution.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">ยังไม่มีข้อมูล Error</p>
            ) : (
              <div className="space-y-2.5">
                {analytics.error_distribution.map((item) => {
                  const pct = Math.round((Number(item.count) / max_error_count) * 100)
                  return (
                    <div key={item.error_type} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                        <span>{item.error_type}</span>
                        <span className="font-mono font-bold text-[#1E3A8A]">{item.count}</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
              <TrendingUp className="w-4 h-4 text-[#2563EB]" />
              <span>พัฒนาการรายสัปดาห์ (Weekly Trends)</span>
            </div>
            {analytics.weekly_trends.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">ยังไม่มีข้อมูลรายสัปดาห์</p>
            ) : (
              <div className="space-y-3">
                {analytics.weekly_trends.map((w) => (
                  <div
                    key={w.week_start}
                    className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-mono font-semibold text-slate-700">
                      สัปดาห์ {w.week_start}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-semibold text-[#1E3A8A]">
                        เฉลี่ย {w.avg_turn_count} รอบ
                      </span>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-700">
                        ความเข้าใจ {w.avg_confidence_rating} / 5
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Data Tables & CSV Export */}
        <section className="bg-[#FFFFFF] rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => set_active_tab('logs')}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                  active_tab === 'logs'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                แบบบันทึก Debugging Logs ({logs_data.length})
              </button>
              <button
                type="button"
                onClick={() => set_active_tab('chats')}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                  active_tab === 'chats'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                ประวัติแชต AI (Chat Logs) ({chats_data.length})
              </button>
              <button
                type="button"
                onClick={() => set_active_tab('students')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                  active_tab === 'students'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>จัดการนักเรียน ({students_data.length})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={getExportCsvUrl('logs', active_passcode, filters)}
                className="rounded-xl border border-[#2563EB] bg-blue-50/70 hover:bg-[#2563EB] text-[#1E3A8A] hover:text-white font-semibold px-3.5 py-2 text-xs sm:text-sm transition"
              >
                Export Debugging Logs (.CSV)
              </a>
              <a
                href={getExportCsvUrl('chats', active_passcode, filters)}
                className="rounded-xl border border-[#1E3A8A] bg-slate-50 hover:bg-[#1E3A8A] text-[#1E3A8A] hover:text-white font-semibold px-3.5 py-2 text-xs sm:text-sm transition"
              >
                Export Chat Logs (.CSV)
              </a>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row">
            {(active_tab === 'logs' || active_tab === 'chats') && (
              <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-[#F8FAFC]/70 p-3 flex flex-col gap-2.5 max-h-60 lg:max-h-[540px]">
                <div className="text-xs font-bold text-[#1E3A8A] px-1">
                  เลือกดูรายบุคคล ({students_data.length} คน)
                </div>
                <input
                  type="search"
                  value={student_sidebar_search}
                  onChange={(e) => set_student_sidebar_search(e.target.value)}
                  placeholder="ค้นหาชื่อ / รหัส..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
                <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                  <button
                    type="button"
                    onClick={() => set_selected_student_code('')}
                    className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer border ${
                      selected_student_code === ''
                        ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    แสดงทั้งหมด ({active_tab === 'logs' ? logs_data.length : chats_data.length})
                  </button>
                  {sidebar_students.map((st) => {
                    const is_selected = selected_student_code === st.student_code
                    const count =
                      active_tab === 'logs' ? st.total_logs ?? 0 : st.total_sessions ?? 0
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => set_selected_student_code(st.student_code)}
                        className={`w-full text-left rounded-xl px-3 py-2 transition cursor-pointer border ${
                          is_selected
                            ? 'bg-blue-50 border-[#2563EB] text-[#1E3A8A]'
                            : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{st.full_name}</span>
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 shrink-0">
                            {count}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 truncate">
                          {st.student_code} • {st.year_level}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </aside>
            )}

            <div className="flex-1 min-w-0 overflow-x-auto">
            {active_tab === 'logs' ? (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#F8FAFC] text-left text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">เวลา</th>
                    <th className="px-4 py-3">นักศึกษา</th>
                    <th className="px-4 py-3">เรื่องที่เรียน</th>
                    <th className="px-4 py-3">Error</th>
                    <th className="px-4 py-3">สาเหตุ</th>
                    <th className="px-4 py-3">วิธีแก้ไข</th>
                    <th className="px-4 py-3">สิ่งที่ได้เรียนรู้</th>
                    <th className="px-4 py-3">ความเข้าใจ</th>
                    <th className="px-4 py-3">รูปภาพ</th>
                    <th className="px-4 py-3">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filtered_logs_data.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                        ยังไม่มีข้อมูลแบบบันทึก Debugging Logs
                      </td>
                    </tr>
                  ) : (
                    filtered_logs_data.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 align-top">
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                          {row.created_at}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{row.full_name}</div>
                          <div className="font-mono text-xs text-slate-500">{row.student_code}</div>
                        </td>
                        <td className="px-4 py-3 min-w-[150px] text-slate-800">{row.activity_name}</td>
                        <td className="px-4 py-3 min-w-[160px] font-mono text-xs text-red-700 whitespace-pre-wrap">
                          {row.error_message}
                        </td>
                        <td className="px-4 py-3 min-w-[180px] text-slate-700 whitespace-pre-wrap">
                          {row.root_cause_self}
                        </td>
                        <td className="px-4 py-3 min-w-[180px] text-slate-700 whitespace-pre-wrap">
                          {row.solution_used}
                        </td>
                        <td className="px-4 py-3 min-w-[180px] text-slate-700 whitespace-pre-wrap">
                          {row.new_learning}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-center">
                          <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-[#1E3A8A]">
                            {row.confidence_rating ?? 3} / 5
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {row.image_data ? (
                            <a href={row.image_data} target="_blank" rel="noreferrer">
                              <img
                                src={row.image_data}
                                alt="ภาพประกอบ"
                                className="w-16 h-12 object-cover rounded-lg border border-slate-200"
                              />
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handle_delete_record({ log_id: row.id }, 'บันทึกการเรียนรู้')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ลบ</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : active_tab === 'chats' ? (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#F8FAFC] text-left text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">เวลา</th>
                    <th className="px-4 py-3">Session</th>
                    <th className="px-4 py-3">นักศึกษา</th>
                    <th className="px-4 py-3">เรื่องที่เรียน</th>
                    <th className="px-4 py-3">Error Type</th>
                    <th className="px-4 py-3">สถานะ / รอบ</th>
                    <th className="px-4 py-3">ผู้ส่ง</th>
                    <th className="px-4 py-3">ข้อความ</th>
                    <th className="px-4 py-3">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filtered_chats_data.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        ยังไม่มีข้อมูลประวัติแชต AI
                      </td>
                    </tr>
                  ) : (
                    filtered_chats_data.map((row) => {
                      const is_struggling = !row.is_solved && Number(row.turn_count || 0) >= 5
                      return (
                        <tr
                          key={row.id}
                          className={`align-top ${
                            is_struggling ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                            {row.created_at}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-600">
                            #{row.session_id}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">{row.full_name}</div>
                            <div className="font-mono text-xs text-slate-500">{row.student_code}</div>
                          </td>
                          <td className="px-4 py-3 min-w-[140px] text-slate-800">{row.activity_name}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {row.error_type || 'Other'}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                                  row.is_solved
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                              >
                                {row.is_solved ? 'แก้ผ่านแล้ว' : 'กำลังแก้'}
                              </span>
                              <span className="font-mono text-slate-500">({row.turn_count ?? 0} รอบ)</span>
                            </div>
                            {is_struggling && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                                <AlertTriangle className="w-3 h-3" />
                                <span>ติดปัญหา (คุยเกิน 5 รอบ)</span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                row.sender === 'ai'
                                  ? 'bg-blue-50 text-[#2563EB] border border-blue-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              {row.sender === 'ai' ? 'KotCoach' : 'นักศึกษา'}
                            </span>
                          </td>
                          <td className="px-4 py-3 min-w-[240px] max-w-md text-slate-700 whitespace-pre-wrap break-words">
                            {row.content}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handle_open_transcript(row.session_id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1E3A8A] px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>ดูแชตเต็ม</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handle_delete_record({ session_id: row.session_id }, `เซสชัน #${row.session_id}`)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 px-2 py-1 text-xs font-semibold transition cursor-pointer"
                                title="ลบเซสชัน"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#F8FAFC] text-left text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">รหัสนักศึกษา</th>
                    <th className="px-4 py-3">ชื่อ-นามสกุล</th>
                    <th className="px-4 py-3">อีเมล</th>
                    <th className="px-4 py-3">ชั้นปี</th>
                    <th className="px-4 py-3">เข้าใช้งานล่าสุด</th>
                    <th className="px-4 py-3">แชต / แก้ผ่าน / Logs</th>
                    <th className="px-4 py-3">แต้มสะสม</th>
                    <th className="px-4 py-3">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {students_data.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                        ยังไม่มีข้อมูลนักศึกษาในระบบ
                      </td>
                    </tr>
                  ) : (
                    students_data.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">{st.student_code}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{st.full_name}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{st.email}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">{st.year_level}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{st.last_login_at || '-'}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {st.total_sessions} แชต / {st.solved_count} ผ่าน / {st.total_logs} Logs
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                            {st.points ?? 0} แต้ม
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                set_reset_target(st)
                                set_new_password_input('')
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1E3A8A] px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>รีเซ็ตรหัสผ่าน</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handle_adjust_points(st)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
                            >
                              ปรับแต้ม
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
            </div>
          </div>
        </section>
      </main>

      <ChatTranscriptModal
        isOpen={transcript_open}
        onClose={() => set_transcript_open(false)}
        transcript={transcript_data}
        isLoading={transcript_loading}
      />

      {reset_target && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1E3A8A]">
                รีเซ็ตรหัสผ่าน: {reset_target.full_name}
              </h3>
              <button
                type="button"
                onClick={() => set_reset_target(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handle_reset_password} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  รหัสผ่านชั่วคราวใหม่ (อย่างน้อย 6 ตัวอักษร)
                </label>
                <input
                  type="text"
                  minLength={6}
                  required
                  value={new_password_input}
                  onChange={(e) => set_new_password_input(e.target.value)}
                  placeholder="เช่น temp1234"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => set_reset_target(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={is_updating_student}
                  className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {is_updating_student ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่านใหม่'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
