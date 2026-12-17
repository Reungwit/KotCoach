import { useEffect, useState } from 'react'
import { fetchStudentProfile, updateStudentProfile } from '../services/api'

const YEAR_LEVEL_OPTIONS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2']

/**
 * Student Profile Modal displaying account details, points, timestamps, and editable learning focus.
 *
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   student: Record<string, any>,
 *   onProfileUpdated: (updated: Record<string, any>) => void
 * }} props - Modal state and student profile callbacks.
 * @returns {JSX.Element | null} Profile modal UI.
 */
export default function ProfileModal({ isOpen, onClose, student, onProfileUpdated }) {
  const [full_name, set_full_name] = useState('')
  const [year_level, set_year_level] = useState('ปวช.2')
  const [learning_focus, set_learning_focus] = useState('')
  const [api_key_input, set_api_key_input] = useState('')
  const [saved_api_key, set_saved_api_key] = useState('')
  const [show_api_key, set_show_api_key] = useState(false)
  const [key_status_msg, set_key_status_msg] = useState('')
  const [profile_data, set_profile_data] = useState(student)
  const [is_saving, set_is_saving] = useState(false)
  const [error_text, set_error_text] = useState('')
  const [success_text, set_success_text] = useState('')

  useEffect(() => {
    if (!isOpen || !student?.id) return
    set_profile_data(student)
    set_full_name(student.full_name || '')
    set_year_level(student.year_level || 'ปวช.2')
    set_learning_focus(student.learning_focus || '')
    const existing_key = localStorage.getItem(`kotcoach_gemini_key_${student.id}`) || ''
    set_saved_api_key(existing_key)
    set_api_key_input(existing_key)
    set_show_api_key(false)
    set_key_status_msg('')
    set_error_text('')
    set_success_text('')

    fetchStudentProfile(Number(student.id))
      .then((res) => {
        if (res?.student) {
          set_profile_data(res.student)
          set_full_name(res.student.full_name || '')
          set_year_level(res.student.year_level || 'ปวช.2')
          set_learning_focus(res.student.learning_focus || '')
          onProfileUpdated(res.student)
        }
      })
      .catch(() => {})
  }, [isOpen, student?.id])

  if (!isOpen || !profile_data) {
    return null
  }

  /**
   * Save updated profile fields to POST /profile.php.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Form submit event.
   * @returns {Promise<void>}
   */
  async function handle_save(event) {
    event.preventDefault()
    set_error_text('')
    set_success_text('')

    if (!full_name.trim()) {
      set_error_text('กรุณากรอกชื่อ-นามสกุล')
      return
    }

    if (api_key_input.trim()) {
      localStorage.setItem(`kotcoach_gemini_key_${profile_data.id}`, api_key_input.trim())
      set_saved_api_key(api_key_input.trim())
    } else {
      localStorage.removeItem(`kotcoach_gemini_key_${profile_data.id}`)
      set_saved_api_key('')
    }

    set_is_saving(true)
    try {
      const res = await updateStudentProfile({
        student_id: Number(profile_data.id),
        full_name: full_name.trim(),
        year_level,
        learning_focus: learning_focus.trim(),
      })

      if (res?.student) {
        set_profile_data(res.student)
        onProfileUpdated(res.student)
      }
      set_success_text('บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว')
    } catch (err) {
      set_error_text(err.message || 'บันทึกโปรไฟล์ไม่สำเร็จ')
    } finally {
      set_is_saving(false)
    }
  }

  function handle_save_api_key() {
    if (!profile_data?.id) return
    const trimmed = api_key_input.trim()
    if (!trimmed) {
      set_error_text('กรุณากรอก Gemini API Key ก่อนกดบันทึก')
      return
    }
    localStorage.setItem(`kotcoach_gemini_key_${profile_data.id}`, trimmed)
    set_saved_api_key(trimmed)
    set_error_text('')
    set_key_status_msg('บันทึก Gemini API Key ส่วนตัวเรียบร้อยแล้ว')
    onProfileUpdated({ ...profile_data })
  }

  function handle_delete_api_key() {
    if (!profile_data?.id) return
    localStorage.removeItem(`kotcoach_gemini_key_${profile_data.id}`)
    set_saved_api_key('')
    set_api_key_input('')
    set_key_status_msg('ลบ Key ส่วนตัวแล้ว (ระบบจะกลับไปใช้ Key กลาง)')
    onProfileUpdated({ ...profile_data })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-scale-in">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
          <div>
            <h2 id="profile-modal-title" className="text-lg font-bold text-[#1E3A8A]">
              โปรไฟล์และการเรียนรู้ของฉัน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ข้อมูลส่วนตัว แต้มสะสมจากการบันทึกการเรียนรู้ และเป้าหมายการเรียนกับ KotCoach
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handle_save} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Points & Account Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] p-4 text-white">
              <div className="text-[11px] font-semibold text-blue-100 uppercase">แต้มสะสมการเรียนรู้</div>
              <div className="mt-1 text-2xl font-extrabold">{profile_data.points ?? 0} แต้ม</div>
              <div className="mt-1 text-[11px] text-blue-100">+10 แต้ม / 1 Debug Log</div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-slate-500">วันที่สมัคร</div>
              <div className="mt-1 font-mono text-xs font-semibold text-slate-800">
                {profile_data.created_at || '-'}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">รหัส: {profile_data.student_code}</div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-slate-500">เข้าใช้งานล่าสุด</div>
              <div className="mt-1 font-mono text-xs font-semibold text-slate-800">
                {profile_data.last_login_at || '-'}
              </div>
              <div className="mt-2 text-[11px] text-slate-400 truncate" title={profile_data.email}>
                {profile_data.email || '-'}
              </div>
            </div>
          </div>

          {/* Editable Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof_name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                ชื่อ-นามสกุล
              </label>
              <input
                id="prof_name"
                type="text"
                value={full_name}
                onChange={(e) => set_full_name(e.target.value)}
                disabled={is_saving}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            <div>
              <label htmlFor="prof_year" className="block text-xs font-semibold text-slate-700 mb-1.5">
                ชั้นปี
              </label>
              <select
                id="prof_year"
                value={year_level}
                onChange={(e) => set_year_level(e.target.value)}
                disabled={is_saving}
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
            <label htmlFor="prof_focus" className="block text-xs font-semibold text-slate-700 mb-1.5">
              ความเชี่ยวชาญ / แนวทางที่ต้องการให้ KotCoach เน้นเพิ่มเติม (การเรียนรู้ส่วนบุคคล)
            </label>
            <textarea
              id="prof_focus"
              rows={3}
              value={learning_focus}
              onChange={(e) => set_learning_focus(e.target.value)}
              disabled={is_saving}
              placeholder="เช่น อยากให้เน้นอธิบายเรื่อง Null Safety, การเชื่อมปุ่มใน Android Studio, หรืออธิบายแบบทีละขั้นตอน..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y transition"
            />
          </div>

          {/* Personal Gemini API Key Management (Add / Edit / Delete) */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-[#1E3A8A]">
                  จัดการ Gemini API Key ส่วนตัว (ไม่บังคับ)
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  ใส่คีย์ของตนเองเพื่อแยกโควตา ไม่แย่งกับเพื่อนในห้อง (เก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น)
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  saved_api_key
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {saved_api_key ? '🔑 ใช้ Key ส่วนตัว' : '🌐 ใช้ Key กลาง'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type={show_api_key ? 'text' : 'password'}
                  value={api_key_input}
                  onChange={(e) => set_api_key_input(e.target.value)}
                  placeholder="วาง Gemini API Key ที่ขึ้นต้นด้วย AIza..."
                  className="w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2 pr-14 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => set_show_api_key((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-[#2563EB] cursor-pointer"
                >
                  {show_api_key ? 'ซ่อน' : 'แสดง'}
                </button>
              </div>

              <button
                type="button"
                onClick={handle_save_api_key}
                className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-3.5 py-2 text-xs transition cursor-pointer shrink-0"
              >
                {saved_api_key ? 'แก้ไข Key' : 'เพิ่ม Key'}
              </button>

              {saved_api_key && (
                <button
                  type="button"
                  onClick={handle_delete_api_key}
                  className="rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold px-3 py-2 text-xs transition cursor-pointer shrink-0"
                >
                  ลบ Key
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#2563EB] hover:underline"
              >
                + ขอรับ Gemini API Key ฟรีที่ Google AI Studio ↗
              </a>
              {key_status_msg && <span className="font-medium text-emerald-700">{key_status_msg}</span>}
            </div>
          </div>

          {error_text && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error_text}
            </div>
          )}

          {success_text && (
            <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700">
              {success_text}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={is_saving}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium px-4 py-2 text-sm transition cursor-pointer"
            >
              ปิด
            </button>
            <button
              type="submit"
              disabled={is_saving}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 text-white font-semibold px-5 py-2 text-sm shadow-sm transition cursor-pointer"
            >
              {is_saving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
