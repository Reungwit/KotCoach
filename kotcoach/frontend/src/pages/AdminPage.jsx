import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAdminRecords, getExportCsvUrl } from '../services/api'

/**
 * Teacher / Researcher Admin Dashboard protected by ADMIN_PASSCODE.
 * Displays summary statistics, Debugging Logs table, Chat Logs table, and CSV export actions.
 *
 * @returns {JSX.Element} Admin login gate or authenticated dashboard.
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

  /**
   * Load both debugging logs and chat logs from the backend using the admin passcode.
   *
   * @param {string} passcode - Admin passcode for X-Admin-Passcode header.
   * @returns {Promise<void>}
   */
  async function load_dashboard_data(passcode) {
    console.info(`[${new Date().toISOString()}] [INFO] AdminPage load_dashboard_data started`)
    set_is_loading(true)
    set_error_message('')

    try {
      const [logs_res, chats_res] = await Promise.all([
        fetchAdminRecords('logs', passcode),
        fetchAdminRecords('chats', passcode),
      ])

      set_logs_data(Array.isArray(logs_res.data) ? logs_res.data : [])
      set_chats_data(Array.isArray(chats_res.data) ? chats_res.data : [])
      set_active_passcode(passcode)
      set_is_authenticated(true)
      console.info(`[${new Date().toISOString()}] [INFO] AdminPage load_dashboard_data completed`)
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] AdminPage load_dashboard_data failed:`, err)
      set_error_message(err.message || 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง')
      set_is_authenticated(false)
    } finally {
      set_is_loading(false)
    }
  }

  /**
   * Handle admin passcode form submission.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Form submit event.
   * @returns {Promise<void>}
   */
  async function handle_login(event) {
    event.preventDefault()
    const trimmed = passcode_input.trim()
    if (!trimmed) {
      set_error_message('กรุณากรอกรหัสผ่านผู้ดูแลระบบ')
      return
    }
    await load_dashboard_data(trimmed)
  }

  /**
   * Sign out of the admin dashboard and clear loaded data.
   *
   * @returns {void}
   */
  function handle_logout() {
    console.info(`[${new Date().toISOString()}] [INFO] AdminPage handle_logout`)
    set_is_authenticated(false)
    set_active_passcode('')
    set_passcode_input('')
    set_logs_data([])
    set_chats_data([])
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

  if (!is_authenticated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-[#FFFFFF] rounded-2xl shadow-lg shadow-slate-200/70 border border-slate-200 p-8">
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
              <label
                htmlFor="admin_passcode"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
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
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
              >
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

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => load_dashboard_data(active_passcode)}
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              นักศึกษาที่มีการใช้งาน
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#1E3A8A]">{total_students}</p>
            <p className="mt-1 text-xs text-slate-400">คน (นับจากรหัสนักศึกษาไม่ซ้ำ)</p>
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              แบบบันทึก Debugging Logs
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#2563EB]">{logs_data.length}</p>
            <p className="mt-1 text-xs text-slate-400">รายการทั้งหมด</p>
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              ข้อความแชต AI (Chat Logs)
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#1E3A8A]">{chats_data.length}</p>
            <p className="mt-1 text-xs text-slate-400">ข้อความทั้งหมด (นักเรียน + AI)</p>
          </div>
        </section>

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
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={getExportCsvUrl('logs', active_passcode)}
                className="rounded-xl border border-[#2563EB] bg-blue-50/70 hover:bg-[#2563EB] text-[#1E3A8A] hover:text-white font-semibold px-3.5 py-2 text-xs sm:text-sm transition"
              >
                Export Debugging Logs (.CSV)
              </a>
              <a
                href={getExportCsvUrl('chats', active_passcode)}
                className="rounded-xl border border-[#1E3A8A] bg-slate-50 hover:bg-[#1E3A8A] text-[#1E3A8A] hover:text-white font-semibold px-3.5 py-2 text-xs sm:text-sm transition"
              >
                Export Chat Logs (.CSV)
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            {active_tab === 'logs' ? (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#F8FAFC] text-left text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">เวลา</th>
                    <th className="px-4 py-3">นักศึกษา</th>
                    <th className="px-4 py-3">ใบงาน / โจทย์</th>
                    <th className="px-4 py-3">Error</th>
                    <th className="px-4 py-3">สาเหตุ (ภาษาตนเอง)</th>
                    <th className="px-4 py-3">วิธีแก้ไข</th>
                    <th className="px-4 py-3">สิ่งที่ได้เรียนรู้ใหม่</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {logs_data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        ยังไม่มีข้อมูลแบบบันทึก Debugging Logs
                      </td>
                    </tr>
                  ) : (
                    logs_data.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 align-top">
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                          {row.created_at}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{row.full_name}</div>
                          <div className="font-mono text-xs text-slate-500">{row.student_code}</div>
                        </td>
                        <td className="px-4 py-3 min-w-[160px] text-slate-800">
                          {row.activity_name}
                        </td>
                        <td className="px-4 py-3 min-w-[180px] font-mono text-xs text-red-700 whitespace-pre-wrap">
                          {row.error_message}
                        </td>
                        <td className="px-4 py-3 min-w-[200px] text-slate-700 whitespace-pre-wrap">
                          {row.root_cause_self}
                        </td>
                        <td className="px-4 py-3 min-w-[200px] text-slate-700 whitespace-pre-wrap">
                          {row.solution_used}
                        </td>
                        <td className="px-4 py-3 min-w-[200px] text-slate-700 whitespace-pre-wrap">
                          {row.new_learning}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#F8FAFC] text-left text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">เวลา</th>
                    <th className="px-4 py-3">Session</th>
                    <th className="px-4 py-3">นักศึกษา</th>
                    <th className="px-4 py-3">ใบงาน</th>
                    <th className="px-4 py-3">ผู้ส่ง</th>
                    <th className="px-4 py-3">ข้อความ</th>
                    <th className="px-4 py-3">Model</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {chats_data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        ยังไม่มีข้อมูลประวัติแชต AI
                      </td>
                    </tr>
                  ) : (
                    chats_data.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 align-top">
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
                        <td className="px-4 py-3 min-w-[150px] text-slate-800">
                          {row.activity_name}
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
                        <td className="px-4 py-3 min-w-[280px] max-w-xl text-slate-700 whitespace-pre-wrap break-words">
                          {row.content}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-slate-500">
                          {row.model_used || '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
