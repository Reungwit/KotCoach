import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchStudentLogs } from '../services/api'

const STUDENT_STORAGE_KEY = 'kotcoach_student'

/**
 * Dedicated page for students to review their own Debugging Log history.
 *
 * @returns {JSX.Element | null} Debugging Log history UI.
 */
export default function DebugLogsHistoryPage() {
  const navigate = useNavigate()
  const [student, set_student] = useState(null)
  const [logs, set_logs] = useState([])
  const [search_query, set_search_query] = useState('')
  const [is_loading, set_is_loading] = useState(true)
  const [error_message, set_error_message] = useState('')

  useEffect(() => {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
    if (!raw) {
      navigate('/login', { replace: true })
      return
    }
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || !parsed.id) {
        navigate('/login', { replace: true })
        return
      }
      set_student(parsed)
      load_logs(Number(parsed.id))
    } catch {
      localStorage.removeItem(STUDENT_STORAGE_KEY)
      navigate('/login', { replace: true })
    }
  }, [navigate])

  /**
   * Load debugging logs for the logged-in student.
   *
   * @param {number} student_id - Student ID.
   * @returns {Promise<void>}
   */
  async function load_logs(student_id) {
    set_is_loading(true)
    set_error_message('')
    try {
      const res = await fetchStudentLogs(student_id)
      set_logs(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      set_error_message(err.message || 'ไม่สามารถโหลดประวัติ Debugging Log ได้')
    } finally {
      set_is_loading(false)
    }
  }

  const filtered_logs = useMemo(() => {
    const q = search_query.trim().toLowerCase()
    if (!q) return logs
    return logs.filter((item) =>
      [
        item.activity_name,
        item.error_message,
        item.root_cause_self,
        item.solution_used,
        item.new_learning,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    )
  }, [logs, search_query])

  if (!student) return null

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-[#FFFFFF] border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-2xl font-extrabold tracking-tight select-none">
            <span className="text-[#1E3A8A]">Kot</span>
            <span className="text-[#2563EB]">Coach</span>
          </Link>
          <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-0.5 text-xs font-semibold text-[#1E3A8A]">
            ประวัติ Debugging Log ของฉัน
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-block rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-700">
            ★ {student.points ?? 0} แต้ม
          </span>
          <Link
            to="/workspace"
            className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-4 py-2 text-xs sm:text-sm shadow-xs transition"
          >
            ← กลับหน้า Workspace
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-lg font-bold text-[#1E3A8A]">
              บันทึกการเรียนรู้ทั้งหมด ({filtered_logs.length} รายการ)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              ทบทวนสาเหตุและวิธีแก้ Error ที่เคยบันทึกไว้ เพื่อเตรียมสอบและพัฒนาทักษะ Kotlin
            </p>
          </div>

          <input
            type="search"
            value={search_query}
            onChange={(e) => set_search_query(e.target.value)}
            placeholder="ค้นหาเรื่องที่เรียน, Error, หรือวิธีแก้..."
            className="w-full sm:w-72 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none transition"
          />
        </div>

        {error_message && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error_message}
          </div>
        )}

        {is_loading ? (
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            กำลังโหลดประวัติ Debugging Log...
          </div>
        ) : filtered_logs.length === 0 ? (
          <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <p className="text-base font-semibold text-slate-700">
              {search_query ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีประวัติ Debugging Log'}
            </p>
            <p className="text-sm text-slate-500">
              เมื่อแก้ Error ในหน้า Workspace สำเร็จแล้ว กดปุ่ม "บันทึก Debugging Log" เพื่อสะสม +10 แต้มได้เลย
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered_logs.map((item) => (
              <article
                key={item.id}
                className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <h2 className="text-base font-bold text-[#1E3A8A]">{item.activity_name}</h2>
                  <span className="font-mono text-xs text-slate-400">{item.created_at}</span>
                </div>

                <div className="rounded-xl bg-red-50/70 border border-red-200 px-3.5 py-2.5">
                  <span className="block text-[11px] font-bold text-red-700 uppercase mb-0.5">
                    ข้อความ Error
                  </span>
                  <p className="font-mono text-xs text-red-800 whitespace-pre-wrap">{item.error_message}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5">
                    <span className="block text-[11px] font-bold text-slate-500 mb-1">
                      สาเหตุของปัญหา
                    </span>
                    <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{item.root_cause_self}</p>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5">
                    <span className="block text-[11px] font-bold text-slate-500 mb-1">
                      วิธีแก้ไขที่ใช้ได้ผล
                    </span>
                    <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{item.solution_used}</p>
                  </div>
                </div>

                <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-3.5 py-2.5 text-sm">
                  <span className="block text-[11px] font-bold text-[#2563EB] mb-1">
                    สิ่งที่ได้เรียนรู้ใหม่
                  </span>
                  <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">{item.new_learning}</p>
                </div>

                {item.image_data && (
                  <div className="pt-1">
                    <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      รูปภาพประกอบ
                    </span>
                    <a href={item.image_data} target="_blank" rel="noreferrer" className="inline-block">
                      <img
                        src={item.image_data}
                        alt="ภาพประกอบการเรียนรู้"
                        className="max-h-56 rounded-xl border border-slate-200 object-contain bg-[#F8FAFC] hover:opacity-95 transition"
                      />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
