import { useEffect, useState } from 'react'
import { submitDebuggingLog } from '../services/api'

/**
 * Modal dialog for submitting a student's Debugging Log reflection.
 * Pre-fills activity_name and error_message from the active workspace session.
 *
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   studentId: number,
 *   sessionId: number | null,
 *   initialActivityName?: string,
 *   initialErrorMessage?: string
 * }} props - Modal visibility, close handler, and session context.
 * @returns {JSX.Element | null} Modal dialog UI when open.
 */
export default function DebugLogModal({
  isOpen,
  onClose,
  studentId,
  sessionId,
  initialActivityName = '',
  initialErrorMessage = '',
  onLogSaved,
}) {
  const [activity_name, set_activity_name] = useState('')
  const [error_message, set_error_message] = useState('')
  const [root_cause_self, set_root_cause_self] = useState('')
  const [solution_used, set_solution_used] = useState('')
  const [new_learning, set_new_learning] = useState('')
  const [is_submitting, set_is_submitting] = useState(false)
  const [error_text, set_error_text] = useState('')
  const [success_text, set_success_text] = useState('')

  useEffect(() => {
    if (isOpen) {
      set_activity_name(initialActivityName)
      set_error_message(initialErrorMessage)
      set_root_cause_self('')
      set_solution_used('')
      set_new_learning('')
      set_error_text('')
      set_success_text('')
    }
  }, [isOpen, initialActivityName, initialErrorMessage])

  if (!isOpen) {
    return null
  }

  /**
   * Validate and submit the debugging log form to POST /logs.php.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Form submit event.
   * @returns {Promise<void>}
   */
  async function handle_submit(event) {
    event.preventDefault()
    console.info(`[${new Date().toISOString()}] [INFO] DebugLogModal handle_submit started`)
    set_error_text('')
    set_success_text('')

    const payload = {
      student_id: Number(studentId),
      session_id: sessionId ?? null,
      activity_name: activity_name.trim(),
      error_message: error_message.trim(),
      root_cause_self: root_cause_self.trim(),
      solution_used: solution_used.trim(),
      new_learning: new_learning.trim(),
    }

    if (
      !payload.activity_name ||
      !payload.error_message ||
      !payload.root_cause_self ||
      !payload.solution_used ||
      !payload.new_learning
    ) {
      set_error_text('กรุณากรอกข้อมูลการบันทึก Debugging Log ให้ครบทุกช่อง')
      return
    }

    set_is_submitting(true)
    try {
      const res = await submitDebuggingLog(payload)
      console.info(`[${new Date().toISOString()}] [INFO] DebugLogModal handle_submit completed`)
      if (typeof onLogSaved === 'function' && typeof res.total_points === 'number') {
        onLogSaved(res.total_points)
      }
      const earned = res.points_earned ?? 10
      set_success_text(`บันทึก Debugging Log เรียบร้อยแล้ว! ได้รับ +${earned} แต้มสะสม`)
      setTimeout(() => {
        onClose()
      }, 1200)
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] DebugLogModal handle_submit failed:`, err)
      set_error_text(err.message || 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
    } finally {
      set_is_submitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debug-log-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
          <div>
            <h2 id="debug-log-modal-title" className="text-lg font-bold text-[#1E3A8A]">
              บันทึกการเรียนรู้ (Debugging Log)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              สรุปสาเหตุและวิธีแก้ Error ด้วยภาษาของตนเอง เพื่อทบทวนความเข้าใจ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={is_submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handle_submit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="modal_activity_name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                ชื่อใบงาน / โจทย์ PBL <span className="text-red-500">*</span>
              </label>
              <input
                id="modal_activity_name"
                type="text"
                value={activity_name}
                onChange={(e) => set_activity_name(e.target.value)}
                disabled={is_submitting}
                placeholder="เช่น ใบงานที่ 3: แอปคำนวณเกรด"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            <div>
              <label
                htmlFor="modal_error_message"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                ข้อความ Error ที่พบ <span className="text-red-500">*</span>
              </label>
              <input
                id="modal_error_message"
                type="text"
                value={error_message}
                onChange={(e) => set_error_message(e.target.value)}
                disabled={is_submitting}
                placeholder="เช่น Unresolved reference..."
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2 font-mono text-xs text-red-700 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="root_cause_self"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              สาเหตุของปัญหา — อธิบายด้วยภาษาของตนเอง <span className="text-red-500">*</span>
            </label>
            <textarea
              id="root_cause_self"
              rows={3}
              value={root_cause_self}
              onChange={(e) => set_root_cause_self(e.target.value)}
              disabled={is_submitting}
              placeholder="อธิบายว่า Error นี้เกิดขึ้นเพราะอะไรในโค้ดของเรา..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y transition"
            />
          </div>

          <div>
            <label
              htmlFor="solution_used"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              วิธีแก้ไขที่ใช้จนโค้ดทำงานได้ <span className="text-red-500">*</span>
            </label>
            <textarea
              id="solution_used"
              rows={3}
              value={solution_used}
              onChange={(e) => set_solution_used(e.target.value)}
              disabled={is_submitting}
              placeholder="อธิบายขั้นตอนหรือจุดที่ปรับแก้ในโค้ดจนรันผ่าน..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y transition"
            />
          </div>

          <div>
            <label
              htmlFor="new_learning"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              สิ่งที่ได้เรียนรู้ใหม่จากการแก้ Error ครั้งนี้ <span className="text-red-500">*</span>
            </label>
            <textarea
              id="new_learning"
              rows={3}
              value={new_learning}
              onChange={(e) => set_new_learning(e.target.value)}
              disabled={is_submitting}
              placeholder="เช่น เข้าใจเรื่อง Null Safety ของ Kotlin มากขึ้น หรือรู้วิธีอ่าน Logcat..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y transition"
            />
          </div>

          {error_text && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {error_text}
            </div>
          )}

          {success_text && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700"
            >
              {success_text}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={is_submitting}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium px-4 py-2 text-sm transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={is_submitting}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold px-5 py-2 text-sm shadow-sm transition cursor-pointer"
            >
              {is_submitting ? 'กำลังบันทึก...' : 'บันทึก Debugging Log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
