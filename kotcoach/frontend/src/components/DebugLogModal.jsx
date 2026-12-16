import { useEffect, useState } from 'react'
import { submitDebuggingLog } from '../services/api'

/**
 * Flexible Learning & Debugging Log Modal.
 * Supports both Error Debugging logs and General AI Q&A Learning reflections.
 *
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   studentId: number,
 *   sessionId: number | null,
 *   initialActivityName?: string,
 *   initialErrorMessage?: string,
 *   latestQuestion?: string,
 *   onLogSaved?: (totalPoints: number) => void
 * }} props
 * @returns {JSX.Element | null}
 */
export default function DebugLogModal({
  isOpen,
  onClose,
  studentId,
  sessionId,
  initialActivityName = '',
  initialErrorMessage = '',
  latestQuestion = '',
  onLogSaved,
}) {
  const [log_mode, set_log_mode] = useState('error') // 'error' | 'general'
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
      const has_error = Boolean(initialErrorMessage && initialErrorMessage.trim())
      set_log_mode(has_error ? 'error' : 'general')
      set_activity_name(initialActivityName)
      set_error_message(initialErrorMessage)
      set_root_cause_self(has_error ? '' : latestQuestion)
      set_solution_used('')
      set_new_learning('')
      set_error_text('')
      set_success_text('')
    }
  }, [isOpen, initialActivityName, initialErrorMessage, latestQuestion])

  if (!isOpen) {
    return null
  }

  /**
   * Validate and submit the learning reflection log to POST /api/logs.
   *
   * @param {React.FormEvent<HTMLFormElement>} event
   * @returns {Promise<void>}
   */
  async function handle_submit(event) {
    event.preventDefault()
    set_error_text('')
    set_success_text('')

    const is_error_mode = log_mode === 'error'
    const payload = {
      student_id: Number(studentId),
      session_id: sessionId ?? null,
      activity_name: activity_name.trim(),
      error_message: is_error_mode ? error_message.trim() : (error_message.trim() || 'บันทึกความรู้ทั่วไปจากการถาม AI'),
      root_cause_self: root_cause_self.trim(),
      solution_used: is_error_mode ? solution_used.trim() : (solution_used.trim() || '-'),
      new_learning: new_learning.trim(),
    }

    if (
      !payload.activity_name ||
      !payload.root_cause_self ||
      !payload.new_learning ||
      (is_error_mode && (!payload.error_message || !payload.solution_used))
    ) {
      set_error_text('กรุณากรอกข้อมูลในช่องที่จำเป็นให้ครบถ้วน')
      return
    }

    set_is_submitting(true)
    try {
      const res = await submitDebuggingLog(payload)
      if (typeof onLogSaved === 'function' && typeof res.total_points === 'number') {
        onLogSaved(res.total_points)
      }
      const earned = res.points_earned ?? 10
      set_success_text(`บันทึกการเรียนรู้เรียบร้อยแล้ว! ได้รับ +${earned} แต้มสะสม`)
      setTimeout(() => {
        onClose()
      }, 1200)
    } catch (err) {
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
              บันทึกการเรียนรู้ (+10 แต้มสะสม)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              เลือกบันทึกได้ทั้งการแก้ Error หรือสรุปความรู้จากสิ่งที่ถาม KotCoach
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
          {/* Log Type Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => set_log_mode('error')}
              className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                log_mode === 'error'
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              แก้ Error (Debugging Log)
            </button>
            <button
              type="button"
              onClick={() => set_log_mode('general')}
              className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                log_mode === 'general'
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              สรุปความรู้จากที่ถาม AI
            </button>
          </div>

          <div className={`grid grid-cols-1 ${log_mode === 'error' ? 'md:grid-cols-2' : ''} gap-4`}>
            <div>
              <label
                htmlFor="modal_activity_name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                เรื่องที่กำลังเรียนในคาบนี้ <span className="text-red-500">*</span>
              </label>
              <input
                id="modal_activity_name"
                type="text"
                value={activity_name}
                onChange={(e) => set_activity_name(e.target.value)}
                disabled={is_submitting}
                placeholder="เช่น การใช้ if-else และ Loop ใน Kotlin"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
              />
            </div>

            {log_mode === 'error' && (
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
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="root_cause_self" className="block text-xs font-semibold text-slate-700">
                {log_mode === 'error'
                  ? 'สาเหตุของปัญหา — อธิบายด้วยภาษาของตนเอง'
                  : 'คำถาม / หัวข้อที่สงสัยและถาม KotCoach'}{' '}
                <span className="text-red-500">*</span>
              </label>
              {latestQuestion && (
                <button
                  type="button"
                  onClick={() => set_root_cause_self(latestQuestion)}
                  className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  ดึงจากคำถามล่าสุดในแชต
                </button>
              )}
            </div>
            <textarea
              id="root_cause_self"
              rows={3}
              value={root_cause_self}
              onChange={(e) => set_root_cause_self(e.target.value)}
              disabled={is_submitting}
              placeholder={
                log_mode === 'error'
                  ? 'อธิบายว่า Error นี้เกิดขึ้นเพราะอะไรในโค้ดของเรา...'
                  : 'สรุปสิ่งที่สงสัยหรือคำถามที่นำไปปรึกษา AI...'
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y transition"
            />
          </div>

          {log_mode === 'error' && (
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
          )}

          <div>
            <label
              htmlFor="new_learning"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              สิ่งที่ได้เรียนรู้ใหม่จากการปรึกษา AI ครั้งนี้ <span className="text-red-500">*</span>
            </label>
            <textarea
              id="new_learning"
              rows={3}
              value={new_learning}
              onChange={(e) => set_new_learning(e.target.value)}
              disabled={is_submitting}
              placeholder="สรุปความรู้ใหม่ แนวคิด Kotlin หรือเทคนิคที่ได้เรียนรู้..."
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
              {is_submitting ? 'กำลังบันทึก...' : 'บันทึกการเรียนรู้'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
