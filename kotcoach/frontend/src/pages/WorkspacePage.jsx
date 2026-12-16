import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DebugLogModal from '../components/DebugLogModal'
import ProfileModal from '../components/ProfileModal'
import { sendChatMessage } from '../services/api'

const STUDENT_STORAGE_KEY = 'kotcoach_student'

/**
 * Render inline Markdown tokens (bold **text** and inline code `code`) safely as React elements.
 *
 * @param {string} text - Plain line of Markdown text.
 * @returns {Array<JSX.Element | string>} Rendered inline nodes.
 */
function render_inline_markdown(text) {
  const token_regex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  const parts = text.split(token_regex)

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={index}
          className="rounded bg-blue-50 border border-blue-100 px-1.5 py-0.5 font-mono text-xs text-[#1E3A8A]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return part
  })
}

/**
 * Render KotCoach's structured Markdown response (headings, fenced code blocks, lists, paragraphs).
 *
 * @param {{ content: string }} props - Markdown content to render.
 * @returns {JSX.Element} Formatted Markdown block.
 */
function MarkdownMessage({ content }) {
  const lines = content.split('\n')
  const elements = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (line.trim().startsWith('```')) {
      const code_lines = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code_lines.push(lines[i])
        i += 1
      }
      elements.push(
        <pre
          key={`code-${i}`}
          className="my-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100 leading-relaxed"
        >
          <code>{code_lines.join('\n')}</code>
        </pre>
      )
      i += 1
      continue
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h3
          key={`h3-${i}`}
          className="mt-3 mb-1.5 text-sm font-bold text-[#1E3A8A] border-b border-blue-100 pb-1 first:mt-0"
        >
          {render_inline_markdown(line.slice(4))}
        </h3>
      )
      i += 1
      continue
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="mt-3 mb-1.5 text-base font-bold text-[#1E3A8A] first:mt-0">
          {render_inline_markdown(line.slice(3))}
        </h2>
      )
      i += 1
      continue
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const list_items = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        list_items.push(lines[i].replace(/^\s*[-*]\s+/, ''))
        i += 1
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc pl-5 space-y-1 text-sm text-slate-700">
          {list_items.map((item, idx) => (
            <li key={idx}>{render_inline_markdown(item)}</li>
          ))}
        </ul>
      )
      continue
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const ordered_items = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        ordered_items.push(lines[i].replace(/^\s*\d+\.\s+/, ''))
        i += 1
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-1.5 list-decimal pl-5 space-y-1 text-sm text-slate-700">
          {ordered_items.map((item, idx) => (
            <li key={idx}>{render_inline_markdown(item)}</li>
          ))}
        </ol>
      )
      continue
    }

    if (line.trim() === '') {
      i += 1
      continue
    }

    elements.push(
      <p key={`p-${i}`} className="my-1.5 text-sm text-slate-700 leading-relaxed">
        {render_inline_markdown(line)}
      </p>
    )
    i += 1
  }

  return <div className="space-y-0.5">{elements}</div>
}

/**
 * Left Panel: Code & Error input form for submitting Kotlin problems to KotCoach.
 *
 * @param {{
 *   activity_name: string,
 *   on_activity_change: (val: string) => void,
 *   kotlin_code: string,
 *   on_code_change: (val: string) => void,
 *   error_log: string,
 *   on_error_change: (val: string) => void,
 *   on_analyze: (e: React.FormEvent<HTMLFormElement>) => void,
 *   is_loading: boolean,
 *   has_session: boolean
 * }} props - Controlled form state and submit handler.
 * @returns {JSX.Element} CodeErrorPanel component.
 */
function CodeErrorPanel({
  activity_name,
  on_activity_change,
  kotlin_code,
  on_code_change,
  error_log,
  on_error_change,
  on_analyze,
  is_loading,
  has_session,
}) {
  return (
    <section className="flex flex-col bg-[#FFFFFF] rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <h2 className="text-sm font-bold text-[#1E3A8A]">
          ส่งโค้ด Kotlin และข้อความ Error
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          วางโค้ดที่มีปัญหาพร้อม Logcat / Compiler Error เพื่อให้ KotCoach ช่วยวิเคราะห์
        </p>
      </div>

      <form onSubmit={on_analyze} className="flex-1 flex flex-col gap-4 p-5 overflow-y-auto">
        <div>
          <label
            htmlFor="activity_name"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            ชื่อใบงาน / โจทย์ PBL
          </label>
          <input
            id="activity_name"
            type="text"
            value={activity_name}
            onChange={(e) => on_activity_change(e.target.value)}
            placeholder="เช่น ใบงานที่ 3: การสร้างแอปคำนวณเกรดด้วย Android Studio"
            disabled={is_loading}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
          />
        </div>

        <div className="flex-1 flex flex-col min-h-[160px]">
          <label
            htmlFor="kotlin_code"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            โค้ด Kotlin ที่มีปัญหา
          </label>
          <textarea
            id="kotlin_code"
            value={kotlin_code}
            onChange={(e) => on_code_change(e.target.value)}
            placeholder="วางโค้ด Kotlin ที่เกิดปัญหาที่นี่..."
            disabled={is_loading}
            spellCheck={false}
            className="flex-1 w-full rounded-xl border border-slate-300 bg-[#F8FAFC] p-3.5 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-none leading-relaxed transition"
          />
        </div>

        <div className="flex-1 flex flex-col min-h-[120px]">
          <label
            htmlFor="error_log"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            ข้อความ Error จาก Android Studio / Logcat
          </label>
          <textarea
            id="error_log"
            value={error_log}
            onChange={(e) => on_error_change(e.target.value)}
            placeholder="เช่น Unresolved reference: findViewById หรือ NullPointerException..."
            disabled={is_loading}
            spellCheck={false}
            className="flex-1 w-full rounded-xl border border-slate-300 bg-[#F8FAFC] p-3.5 font-mono text-xs text-red-700 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-none leading-relaxed transition"
          />
        </div>

        <button
          type="submit"
          disabled={is_loading}
          className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 text-sm shadow-sm transition cursor-pointer"
        >
          {is_loading
            ? 'กำลังส่งให้ KotCoach วิเคราะห์...'
            : has_session
              ? 'ส่งโค้ด/Error นี้วิเคราะห์ต่อ'
              : 'ส่งให้ KotCoach วิเคราะห์'}
        </button>
      </form>
    </section>
  )
}

/**
 * Right Panel: Scrollable chat conversation with KotCoach and follow-up input box.
 *
 * @param {{
 *   messages: Array<{ id: string, sender: 'user' | 'ai', content: string }>,
 *   follow_up_text: string,
 *   on_follow_up_change: (val: string) => void,
 *   on_send_follow_up: (e: React.FormEvent<HTMLFormElement>) => void,
 *   is_loading: boolean,
 *   has_session: boolean,
 *   chat_error: string
 * }} props - Chat state and handlers.
 * @returns {JSX.Element} ChatWindow component.
 */
function ChatWindow({
  messages,
  follow_up_text,
  on_follow_up_change,
  on_send_follow_up,
  is_loading,
  has_session,
  chat_error,
}) {
  const bottom_ref = useRef(null)

  useEffect(() => {
    bottom_ref.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, is_loading])

  return (
    <section className="flex flex-col bg-[#FFFFFF] rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#1E3A8A]">ห้องสนทนากับ KotCoach</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            AI Coach จะช่วยถอดรหัส Error ชี้จุดตรวจสอบ และตั้งคำถามชวนคิดทีละขั้น
          </p>
        </div>
        {has_session && (
          <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-medium text-[#2563EB]">
            กำลังสนทนา
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]/60">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mb-4">
              <span className="text-xl font-extrabold text-[#2563EB]">KC</span>
            </div>
            <h3 className="text-base font-bold text-[#1E3A8A]">
              พร้อมช่วยดีบักโค้ด Kotlin แล้ว!
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md leading-relaxed">
              กรอกชื่อใบงาน วางโค้ด Kotlin และข้อความ Error จาก Android Studio ทางด้านซ้าย
              แล้วกด <strong className="text-slate-700">ส่งให้ KotCoach วิเคราะห์</strong>
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-[#2563EB] text-white rounded-br-sm'
                    : 'bg-[#FFFFFF] border border-slate-200 text-slate-800 rounded-bl-sm'
                }`}
              >
                <div
                  className={`text-[11px] font-semibold mb-1 ${
                    msg.sender === 'user' ? 'text-blue-100' : 'text-[#2563EB]'
                  }`}
                >
                  {msg.sender === 'user' ? 'คุณ' : 'KotCoach'}
                </div>
                {msg.sender === 'user' ? (
                  <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                    {msg.content}
                  </p>
                ) : (
                  <MarkdownMessage content={msg.content} />
                )}
              </div>
            </div>
          ))
        )}

        {is_loading && (
          <div className="flex justify-start">
            <div className="bg-[#FFFFFF] border border-blue-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs flex items-center gap-3">
              <span className="inline-block w-4 h-4 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin" />
              <span className="text-sm text-slate-600">
                KotCoach กำลังวิเคราะห์ Error และเตรียมคำแนะนำ...
              </span>
            </div>
          </div>
        )}

        {chat_error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {chat_error}
          </div>
        )}

        <div ref={bottom_ref} />
      </div>

      <form
        onSubmit={on_send_follow_up}
        className="p-4 border-t border-slate-200 bg-[#FFFFFF] flex items-end gap-3"
      >
        <textarea
          rows={2}
          value={follow_up_text}
          onChange={(e) => on_follow_up_change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (has_session && follow_up_text.trim() && !is_loading) {
                on_send_follow_up(e)
              }
            }
          }}
          disabled={!has_session || is_loading}
          placeholder={
            has_session
              ? 'ถามคำถามเพิ่มเติม หรือวางโค้ดที่ลองแก้ไขแล้ว... (กด Enter เพื่อส่ง)'
              : 'กรุณาส่งโค้ดและ Error ทางด้านซ้ายก่อนเริ่มสนทนา'
          }
          className="flex-1 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60 resize-none transition"
        />
        <button
          type="submit"
          disabled={!has_session || is_loading || !follow_up_text.trim()}
          className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 text-sm shadow-sm transition cursor-pointer shrink-0"
        >
          ส่งข้อความ
        </button>
      </form>
    </section>
  )
}

/**
 * Main Split-Screen Workspace Page for KotCoach.
 *
 * @param {{ onOpenLogModal?: (context: { session_id: number | null, activity_name: string, error_message: string }) => void }} [props]
 * @returns {JSX.Element | null} Workspace UI.
 */
export default function WorkspacePage({ onOpenLogModal } = {}) {
  const navigate = useNavigate()
  const [student, set_student] = useState(null)
  const [session_id, set_session_id] = useState(null)
  const [activity_name, set_activity_name] = useState('')
  const [kotlin_code, set_kotlin_code] = useState('')
  const [error_log, set_error_log] = useState('')
  const [messages, set_messages] = useState([])
  const [follow_up_text, set_follow_up_text] = useState('')
  const [is_loading, set_is_loading] = useState(false)
  const [chat_error, set_chat_error] = useState('')
  const [is_log_modal_open, set_is_log_modal_open] = useState(false)
  const [is_profile_modal_open, set_is_profile_modal_open] = useState(false)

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
    } catch {
      localStorage.removeItem(STUDENT_STORAGE_KEY)
      navigate('/login', { replace: true })
    }
  }, [navigate])

  /**
   * Format and submit initial Kotlin code + error to KotCoach.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Form submit event.
   * @returns {Promise<void>}
   */
  async function handle_analyze(event) {
    event.preventDefault()
    console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_analyze started`)
    set_chat_error('')

    if (!student) return

    const trimmed_activity = activity_name.trim()
    const trimmed_code = kotlin_code.trim()
    const trimmed_error = error_log.trim()

    if (!trimmed_activity || !trimmed_code || !trimmed_error) {
      set_chat_error('กรุณากรอกชื่อใบงาน โค้ด Kotlin และข้อความ Error ให้ครบถ้วน')
      return
    }

    const formatted_message = [
      `ใบงาน: ${trimmed_activity}`,
      '',
      'โค้ด Kotlin:',
      '```kotlin',
      trimmed_code,
      '```',
      '',
      'ข้อความ Error:',
      trimmed_error,
    ].join('\n')

    const optimistic_msg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      content: formatted_message,
    }
    set_messages((prev) => [...prev, optimistic_msg])
    set_is_loading(true)

    try {
      const response = await sendChatMessage({
        student_id: Number(student.id),
        session_id,
        activity_name: trimmed_activity,
        initial_code: trimmed_code,
        initial_error: trimmed_error,
        message: formatted_message,
      })

      set_session_id(response.session_id)
      set_messages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          content: response.reply,
        },
      ])
      console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_analyze completed`)
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] WorkspacePage handle_analyze failed:`, err)
      set_chat_error(err.message || 'ไม่สามารถเชื่อมต่อ KotCoach ได้ กรุณาลองใหม่')
    } finally {
      set_is_loading(false)
    }
  }

  /**
   * Send a follow-up question or revised code attempt in the active session.
   *
   * @param {React.FormEvent} event - Form submit or Enter key event.
   * @returns {Promise<void>}
   */
  async function handle_send_follow_up(event) {
    event.preventDefault()
    console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_send_follow_up started`)
    set_chat_error('')

    const trimmed = follow_up_text.trim()
    if (!student || !session_id || !trimmed) return

    set_messages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        sender: 'user',
        content: trimmed,
      },
    ])
    set_follow_up_text('')
    set_is_loading(true)

    try {
      const response = await sendChatMessage({
        student_id: Number(student.id),
        session_id,
        message: trimmed,
      })

      set_messages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          content: response.reply,
        },
      ])
      console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_send_follow_up completed`)
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] WorkspacePage handle_send_follow_up failed:`, err)
      set_chat_error(err.message || 'ส่งข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
    } finally {
      set_is_loading(false)
    }
  }

  /**
   * Reset current workspace state to start a new Kotlin debugging problem.
   *
   * @returns {void}
   */
  function handle_new_problem() {
    console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_new_problem`)
    set_session_id(null)
    set_activity_name('')
    set_kotlin_code('')
    set_error_log('')
    set_messages([])
    set_follow_up_text('')
    set_chat_error('')
  }

  /**
   * Trigger Debugging Log modal callback or navigate to log route.
   *
   * @returns {void}
   */
  function handle_open_log() {
    console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_open_log`)
    if (typeof onOpenLogModal === 'function') {
      onOpenLogModal({
        session_id,
        activity_name,
        error_message: error_log,
      })
    } else {
      set_is_log_modal_open(true)
    }
  }

  /**
   * Clear student session from localStorage and return to LoginPage.
   *
   * @returns {void}
   */
  function handle_logout() {
    console.info(`[${new Date().toISOString()}] [INFO] WorkspacePage handle_logout`)
    localStorage.removeItem(STUDENT_STORAGE_KEY)
    navigate('/login', { replace: true })
  }

  /**
   * Update student state and localStorage when points or profile change.
   *
   * @param {Record<string, any>} updated_student - Updated student object.
   * @returns {void}
   */
  function handle_profile_updated(updated_student) {
    set_student(updated_student)
    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(updated_student))
  }

  /**
   * Update accumulated points after saving a debugging log.
   *
   * @param {number} total_points - New total points from backend.
   * @returns {void}
   */
  function handle_log_saved(total_points) {
    if (!student) return
    handle_profile_updated({ ...student, points: total_points })
  }

  if (!student) {
    return null
  }

  return (
    <div className="h-screen flex flex-col bg-[#F8FAFC] overflow-hidden">
      <header className="bg-[#FFFFFF] border-b border-slate-200 px-6 py-3 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4">
          <span className="text-2xl font-extrabold tracking-tight select-none">
            <span className="text-[#1E3A8A]">Kot</span>
            <span className="text-[#2563EB]">Coach</span>
          </span>
          <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-slate-200 text-sm">
            <span className="font-semibold text-slate-800">{student.full_name}</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
              {student.student_code}
            </span>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-700">
              ★ {student.points ?? 0} แต้ม
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => set_is_profile_modal_open(true)}
            className="rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1E3A8A] font-semibold px-3.5 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            โปรไฟล์
          </button>
          <button
            type="button"
            onClick={handle_open_log}
            className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-4 py-2 text-xs sm:text-sm shadow-sm transition cursor-pointer"
          >
            บันทึก Debugging Log
          </button>
          <button
            type="button"
            onClick={handle_new_problem}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium px-3.5 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            เริ่มโจทย์ใหม่
          </button>
          <button
            type="button"
            onClick={handle_logout}
            className="rounded-xl border border-red-200 bg-red-50/60 hover:bg-red-100/70 text-red-700 font-medium px-3.5 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            ออกจากระบบ
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <div className="lg:col-span-5 min-h-0">
          <CodeErrorPanel
            activity_name={activity_name}
            on_activity_change={set_activity_name}
            kotlin_code={kotlin_code}
            on_code_change={set_kotlin_code}
            error_log={error_log}
            on_error_change={set_error_log}
            on_analyze={handle_analyze}
            is_loading={is_loading}
            has_session={session_id !== null}
          />
        </div>
        <div className="lg:col-span-7 min-h-0">
          <ChatWindow
            messages={messages}
            follow_up_text={follow_up_text}
            on_follow_up_change={set_follow_up_text}
            on_send_follow_up={handle_send_follow_up}
            is_loading={is_loading}
            has_session={session_id !== null}
            chat_error={chat_error}
          />
        </div>
      </main>
      <DebugLogModal
        isOpen={is_log_modal_open}
        onClose={() => set_is_log_modal_open(false)}
        studentId={Number(student.id)}
        sessionId={session_id}
        initialActivityName={activity_name}
        initialErrorMessage={error_log}
        onLogSaved={handle_log_saved}
      />

      <ProfileModal
        isOpen={is_profile_modal_open}
        onClose={() => set_is_profile_modal_open(false)}
        student={student}
        onProfileUpdated={handle_profile_updated}
      />
    </div>
  )
}
