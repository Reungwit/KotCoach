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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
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
