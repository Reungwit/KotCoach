import { useEffect, useState } from 'react'
import { ExternalLink, KeyRound, Settings, Sparkles, Trash2 } from 'lucide-react'
import { updateStudentProfile } from '../services/api'

const LEARNING_FOCUS_PRESETS = [
  'อธิบายทีละขั้นตอนแบบละเอียดสำหรับผู้เริ่มต้น',
  'เน้นเรื่อง Null Safety และพื้นฐาน Kotlin',
  'เน้นเรื่อง UI / XML Layout และการเชื่อม View ใน Android Studio',
  'เน้นเรื่อง Loop, Array และ Logic การคำนวณ',
]

/**
 * Chatbot Settings & First-Time Setup Modal.
 * Allows students to configure their personal Gemini API Key (optional) and personalized learning focus.
 *
 * @param {{
 *   isOpen: boolean,
 *   isFirstTime?: boolean,
 *   onClose: () => void,
 *   student: Record<string, any>,
 *   onUpdated: (updatedStudent: Record<string, any>) => void
 * }} props
 * @returns {JSX.Element | null}
 */
export default function ChatbotSettingsModal({
  isOpen,
  isFirstTime = false,
  onClose,
  student,
  onUpdated,
}) {
  const [use_personal_key, set_use_personal_key] = useState(false)
  const [api_key_input, set_api_key_input] = useState('')
  const [show_key, set_show_key] = useState(false)
  const [selected_presets, set_selected_presets] = useState([])
  const [custom_focus, set_custom_focus] = useState('')
  const [is_saving, set_is_saving] = useState(false)
  const [error_text, set_error_text] = useState('')
  const [success_text, set_success_text] = useState('')

  useEffect(() => {
    if (!isOpen || !student?.id) return

    const existing_key = localStorage.getItem(`kotcoach_gemini_key_${student.id}`) || ''
    set_use_personal_key(Boolean(existing_key))
    set_api_key_input(existing_key)
    set_show_key(false)

    const raw_focus = String(student.learning_focus || '').trim()
    if (raw_focus) {
      const parts = raw_focus.split(' | ').map((p) => p.trim()).filter(Boolean)
      const presets = parts.filter((p) => LEARNING_FOCUS_PRESETS.includes(p))
      const custom = parts.filter((p) => !LEARNING_FOCUS_PRESETS.includes(p)).join(' | ')
      set_selected_presets(presets)
      set_custom_focus(custom)
    } else {
      set_selected_presets([])
      set_custom_focus('')
    }

    set_error_text('')
    set_success_text('')
  }, [isOpen, student?.id, student?.learning_focus])

  if (!isOpen || !student) return null

  function toggle_preset(preset) {
    set_selected_presets((prev) =>
      prev.includes(preset) ? prev.filter((item) => item !== preset) : [...prev, preset]
    )
  }

  function handle_delete_key() {
    localStorage.removeItem(`kotcoach_gemini_key_${student.id}`)
    set_api_key_input('')
    set_use_personal_key(false)
    onUpdated({ ...student })
    set_success_text('ลบ Key ส่วนตัวแล้ว (ระบบจะใช้ Key กลาง)')
  }

  async function handle_save(event) {
    event.preventDefault()
    set_error_text('')
    set_success_text('')

    if (use_personal_key && !api_key_input.trim()) {
      set_error_text('กรุณากรอก Gemini API Key ของคุณ หรือเลือกใช้ Key กลางของระบบ')
      return
    }

    if (use_personal_key && api_key_input.trim()) {
      localStorage.setItem(`kotcoach_gemini_key_${student.id}`, api_key_input.trim())
    } else {
      localStorage.removeItem(`kotcoach_gemini_key_${student.id}`)
    }

    const focus_parts = [...selected_presets]
    if (custom_focus.trim()) {
      focus_parts.push(custom_focus.trim())
    }
    const learning_focus = focus_parts.join(' | ')

    set_is_saving(true)
    try {
      const res = await updateStudentProfile({
        student_id: Number(student.id),
        full_name: student.full_name,
        year_level: student.year_level || 'ปวช.2',
        learning_focus,
      })

      localStorage.setItem(`kotcoach_setup_done_${student.id}`, '1')
      if (res?.student) {
        onUpdated(res.student)
      } else {
        onUpdated({ ...student, learning_focus })
      }
      set_success_text('บันทึกการตั้งค่า Chatbot เรียบร้อยแล้ว!')
      setTimeout(() => {
        onClose()
      }, 900)
    } catch (err) {
      set_error_text(err.message || 'บันทึกการตั้งค่าไม่สำเร็จ')
    } finally {
      set_is_saving(false)
    }
  }

  function handle_skip() {
    localStorage.setItem(`kotcoach_setup_done_${student.id}`, '1')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chatbot-settings-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-scale-in">
        <div className="px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5" />
            <div>
              <h2 id="chatbot-settings-title" className="text-lg font-bold">
                {isFirstTime ? 'ตั้งค่าเริ่มต้นสำหรับ KotCoach' : 'ตั้งค่า Chatbot'}
              </h2>
              <p className="text-xs text-blue-100">
                ปรับแต่งโควตา API Key และแนวทางการสอนส่วนบุคคลให้เหมาะกับคุณ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handle_skip}
            disabled={is_saving}
            className="rounded-lg p-1.5 text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handle_save} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: API Key Choice */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
              <KeyRound className="w-4 h-4 text-[#2563EB]" />
              <span>1. ต้องการใช้ Gemini API Key ของตัวเองหรือไม่?</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => set_use_personal_key(false)}
                className={`text-left rounded-xl border p-3.5 transition cursor-pointer ${
                  !use_personal_key
                    ? 'border-[#2563EB] bg-blue-50/70 ring-2 ring-[#2563EB]/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-[#1E3A8A]">ใช้ Key กลางของระบบ (แนะนำสำหรับเริ่มต้น)</div>
                <p className="text-[11px] text-slate-600 mt-1">
                  ใช้งานได้ทันทีโดยไม่ต้องสมัคร Key เอง
                </p>
              </button>

              <button
                type="button"
                onClick={() => set_use_personal_key(true)}
                className={`text-left rounded-xl border p-3.5 transition cursor-pointer ${
                  use_personal_key
                    ? 'border-[#2563EB] bg-blue-50/70 ring-2 ring-[#2563EB]/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-[#1E3A8A]">กรอก API Key ของตัวเอง</div>
                <p className="text-[11px] text-slate-600 mt-1">
                  แยกโควตาส่วนตัว ไม่ต้องแย่งกับเพื่อนในห้อง
                </p>
              </button>
            </div>

            {use_personal_key && (
              <div className="rounded-xl bg-[#F8FAFC] border border-blue-200 p-4 space-y-2.5 animate-fade-in">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={show_key ? 'text' : 'password'}
                      value={api_key_input}
                      onChange={(e) => set_api_key_input(e.target.value)}
                      placeholder="วาง Gemini API Key ที่ขึ้นต้นด้วย AIza..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 pr-14 font-mono text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => set_show_key((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-[#2563EB] cursor-pointer"
                    >
                      {show_key ? 'ซ่อน' : 'แสดง'}
                    </button>
                  </div>

                  {localStorage.getItem(`kotcoach_gemini_key_${student.id}`) && (
                    <button
                      type="button"
                      onClick={handle_delete_key}
                      title="ลบ Key ส่วนตัว"
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold px-3 py-2 text-xs transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบ</span>
                    </button>
                  )}
                </div>

                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                >
                  <span>ขอรับ Gemini API Key ฟรีที่ Google AI Studio</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {/* Section 2: Personalized Learning Focus */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              <span>2. การเรียนรู้ส่วนบุคคล: อยากให้ KotCoach เน้นหรือชำนาญด้านใดเป็นพิเศษ?</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {LEARNING_FOCUS_PRESETS.map((preset) => {
                const active = selected_presets.includes(preset)
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => toggle_preset(preset)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-[#2563EB]'
                    }`}
                  >
                    {preset}
                  </button>
                )
              })}
            </div>

            <textarea
              rows={2}
              value={custom_focus}
              onChange={(e) => set_custom_focus(e.target.value)}
              disabled={is_saving}
              placeholder="หรือพิมพ์ความต้องการเพิ่มเติมเอง (เช่น อยากเข้าใจเรื่อง RecyclerView, การต่อ API, หรือให้อธิบายสั้นๆ กระชับ)..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y transition"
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
              onClick={handle_skip}
              disabled={is_saving}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium px-4 py-2 text-sm transition cursor-pointer"
            >
              {isFirstTime ? 'ข้ามไปก่อน' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              disabled={is_saving}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 text-white font-semibold px-5 py-2 text-sm shadow-sm transition cursor-pointer"
            >
              {is_saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
