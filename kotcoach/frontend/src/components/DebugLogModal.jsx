import { useEffect, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { submitDebuggingLog } from '../services/api'

const MAX_LOG_IMAGE_BYTES = 2 * 1024 * 1024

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
  const [confidence_rating, set_confidence_rating] = useState(3)
  const [image_data, set_image_data] = useState('')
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
      set_confidence_rating(3)
      set_image_data('')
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
  function handle_image_select(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      set_error_text('กรุณาเลือกไฟล์รูปภาพเท่านั้น (.png, .jpg, .webp)')
      return
    }
    if (file.size > MAX_LOG_IMAGE_BYTES) {
      set_error_text('รูปภาพมีขนาดใหญ่เกิน 2 MB กรุณาเลือกรูปที่เล็กลง')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const raw_data_url = String(reader.result || '')
      const img = new Image()
      img.onload = () => {
        const max_width = 1024
        let target_w = img.width
        let target_h = img.height
        if (target_w > max_width) {
          target_h = Math.round((target_h * max_width) / target_w)
          target_w = max_width
        }
        const canvas = document.createElement('canvas')
        canvas.width = target_w
        canvas.height = target_h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          set_image_data(raw_data_url)
          set_error_text('')
          return
        }
        ctx.drawImage(img, 0, 0, target_w, target_h)
        const compressed = canvas.toDataURL('image/jpeg', 0.75)
        set_image_data(compressed)
        set_error_text('')
      }
      img.onerror = () => {
        set_error_text('ไม่สามารถอ่านไฟล์รูปภาพได้')
      }
      img.src = raw_data_url
    }
    reader.readAsDataURL(file)
  }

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
      confidence_rating: Number(confidence_rating),
      image_data: image_data || undefined,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debug-log-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-scale-in">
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

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              ระดับความเข้าใจหลังแก้ปัญหานี้ (1 = ยังไม่ค่อยเข้าใจ ... 5 = เข้าใจชัดเจน){' '}
              <span className="text-red-500">*</span>
            </span>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((level) => {
                const active = Number(confidence_rating) === level
                return (
                  <button
                    key={level}
                    type="button"
                    disabled={is_submitting}
                    onClick={() => set_confidence_rating(level)}
                    className={`rounded-xl py-2 text-sm font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-xs'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-[#2563EB]'
                    }`}
                  >
                    {level}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              แนบรูปภาพประกอบ (ไม่บังคับ — เช่น ภาพหน้าจอผลลัพธ์หรือโค้ดที่แก้ผ่านแล้ว)
            </span>
            {image_data ? (
              <div className="relative inline-block rounded-xl border border-slate-200 bg-[#F8FAFC] p-2">
                <img
                  src={image_data}
                  alt="ภาพประกอบการเรียนรู้"
                  className="max-h-44 rounded-lg object-contain"
                />
                <button
                  type="button"
                  onClick={() => set_image_data('')}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-sm cursor-pointer"
                  aria-label="ลบรูปภาพ"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] hover:bg-blue-50/50 hover:border-[#2563EB] px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-[#1E3A8A] transition cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#2563EB]" />
                <span>เลือกรูปภาพ (.png, .jpg, .webp ไม่เกิน 2 MB)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handle_image_select}
                  disabled={is_submitting}
                  className="hidden"
                />
              </label>
            )}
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
