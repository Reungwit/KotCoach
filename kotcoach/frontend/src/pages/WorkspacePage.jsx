import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Menu,
  Paperclip,
  Pencil,
  PlayCircle,
  RotateCcw,
  Settings,
  Star,
  Trash2,
  Zap,
} from 'lucide-react'
import ChatbotSettingsModal from '../components/ChatbotSettingsModal'
import DebugLogModal from '../components/DebugLogModal'
import DemoGuideModal from '../components/DemoGuideModal'
import ProfileModal from '../components/ProfileModal'
import {
  deleteChatSession,
  fetchActiveTopic,
  fetchSessionMessages,
  fetchStudentSessions,
  markSessionSolved,
  renameChatSession,
  sendChatMessageStream,
} from '../services/api'

const STUDENT_STORAGE_KEY = 'kotcoach_student'
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024 // 2 MB

const QUICK_REPLIES = [
  'ยังไม่เข้าใจ สอนอีกครั้งแบบง่ายๆ หน่อย',
  'ช่วยถอดรหัส Error นี้ให้หน่อย',
  'ขอคำใบ้เพิ่มอีกนิด',
  'อธิบายแนวคิดเรื่องนี้แบบง่ายๆ',
  'ลองแก้แล้วแต่ยังขึ้น Error เดิม',
]

/**
 * Render inline Markdown tokens (bold **text** and inline code `code`) safely.
 *
 * @param {string} text
 * @returns {Array<JSX.Element | string>}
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
 * Render KotCoach's structured Markdown response cleanly.
 *
 * @param {{ content: string, isStreaming?: boolean }} props
 * @returns {JSX.Element}
 */
function MarkdownMessage({ content, isStreaming = false }) {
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

  return (
    <div className="space-y-0.5">
      {elements}
      {isStreaming && (
        <span className="inline-block w-2 h-4 ml-1 bg-[#2563EB] align-middle animate-pulse rounded-xs" />
      )}
    </div>
  )
}

/**
 * Leftmost Multi-Chat Sidebar showing all past sessions for the logged-in student.
 */
function SessionsSidebar({
  sessions,
  active_session_id,
  on_select_session,
  on_rename_session,
  on_delete_session,
  on_new_chat,
  is_loading_sessions,
}) {
  return (
    <aside className="w-64 shrink-0 bg-[#FFFFFF] border-r border-slate-200 flex flex-col h-full">
      <div className="p-3 border-b border-slate-200">
        <button
          type="button"
          onClick={on_new_chat}
          className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold py-2 px-3 text-xs sm:text-sm shadow-xs transition cursor-pointer"
        >
          + แชตใหม่
        </button>
      </div>

      <div className="px-3 pt-3 pb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wide">
        <span>ประวัติแชตทั้งหมด</span>
        <span>{sessions.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
        {is_loading_sessions ? (
          <p className="text-xs text-slate-400 text-center py-6">กำลังโหลด...</p>
        ) : sessions.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6 px-2">
            ยังไม่มีประวัติแชต<br />เริ่มพิมพ์คุยได้เลย
          </p>
        ) : (
          sessions.map((s) => {
            const is_active = Number(active_session_id) === Number(s.id)
            return (
              <div
                key={s.id}
                className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition border ${
                  is_active
                    ? 'bg-blue-50 border-blue-200 text-[#1E3A8A]'
                    : 'bg-transparent border-transparent hover:bg-slate-50 text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => on_select_session(s)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold truncate">{s.activity_name}</div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                    {String(s.created_at || '').slice(0, 16).replace('T', ' ')}
                  </div>
                </button>
                <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 shrink-0">
                  <button
                    type="button"
                    onClick={() => on_rename_session(s)}
                    title="เปลี่ยนชื่อแชต"
                    className="rounded-md p-1 hover:bg-blue-100 text-slate-500 hover:text-[#1E3A8A] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => on_delete_session(s)}
                    title="ลบแชต"
                    className="rounded-md p-1 hover:bg-red-100 text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}

/**
 * Resizable Left Panel: Code & Error input form.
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
  is_marking_solved,
  has_session,
}) {
  const [show_error_tip, set_show_error_tip] = useState(false)
  return (
    <section className="flex flex-col bg-[#FFFFFF] rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <h2 className="text-sm font-bold text-[#1E3A8A]">ส่งโค้ด Kotlin และข้อความ Error</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          วางโค้ดที่มีปัญหาพร้อม Logcat / Compiler Error (ปรับขนาดกล่องได้)
        </p>
      </div>

      <form onSubmit={on_analyze} className="flex-1 flex flex-col gap-3.5 p-4 overflow-y-auto">
        <div>
          <label htmlFor="activity_name" className="block text-xs font-semibold text-slate-700 mb-1.5">
            เรื่องที่กำลังเรียนในคาบนี้
          </label>
          <input
            id="activity_name"
            type="text"
            value={activity_name}
            onChange={(e) => on_activity_change(e.target.value)}
            placeholder="เช่น การใช้ if-else, Loop หรือ Null Safety ใน Android Studio"
            disabled={is_loading}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition"
          />
        </div>

        <div className="flex flex-col">
          <label htmlFor="kotlin_code" className="block text-xs font-semibold text-slate-700 mb-1.5">
            โค้ด Kotlin ที่มีปัญหา
          </label>
          <textarea
            id="kotlin_code"
            rows={7}
            value={kotlin_code}
            onChange={(e) => on_code_change(e.target.value)}
            placeholder="วางโค้ด Kotlin ที่เกิดปัญหาที่นี่..."
            disabled={is_loading}
            spellCheck={false}
            className="w-full min-h-[120px] rounded-xl border border-slate-300 bg-[#F8FAFC] p-3 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y leading-relaxed transition"
          />
        </div>

        <div className="flex flex-col relative">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="error_log" className="block text-xs font-semibold text-slate-700">
              ข้อความ Error จาก Android Studio / Logcat
            </label>
            <button
              type="button"
              onClick={() => set_show_error_tip((prev) => !prev)}
              title="วิธีคัดลอก Error จาก Android Studio"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1E3A8A] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>วิธีคัดลอก Error</span>
            </button>
          </div>
          {show_error_tip && (
            <div className="mb-2 rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-[#1E3A8A] space-y-1 animate-fade-in">
              <div className="font-bold">วิธีคัดลอกเฉพาะข้อความ Error ที่ถูกต้อง:</div>
              <p className="text-slate-700 leading-relaxed">
                ในหน้าต่าง <strong>Build Output</strong> หรือ <strong>Logcat</strong> ของ Android Studio
                ให้เลือกคัดลอกเฉพาะ <strong>บรรทัดสีแดง</strong> ที่มีคำว่า{' '}
                <code className="bg-white px-1 rounded">e:</code>,{' '}
                <code className="bg-white px-1 rounded">Exception</code> หรือ{' '}
                <code className="bg-white px-1 rounded">Unresolved reference</code> (ไม่ต้องก๊อปทั้งหน้าต่าง)
              </p>
            </div>
          )}
          <textarea
            id="error_log"
            rows={5}
            value={error_log}
            onChange={(e) => on_error_change(e.target.value)}
            placeholder="เช่น Unresolved reference: findViewById หรือ NullPointerException..."
            disabled={is_loading}
            spellCheck={false}
            className="w-full min-h-[90px] rounded-xl border border-slate-300 bg-[#F8FAFC] p-3 font-mono text-xs text-red-700 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-y leading-relaxed transition"
          />
        </div>

        <button
          type="submit"
          disabled={is_loading}
          className="mt-auto w-full rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 text-sm shadow-sm transition cursor-pointer"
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
 * Right Panel: Realtime Streaming ChatWindow with File/Image Attachments.
 */
function ChatWindow({
  messages,
  follow_up_text,
  on_follow_up_change,
  on_send_follow_up,
  on_quick_reply,
  on_retry_message,
  attachment,
  on_file_select,
  on_clear_attachment,
  is_loading,
  is_marking_solved,
  has_session,
  error_type,
  turn_count,
  is_solved,
  on_mark_solved,
  chat_error,
}) {
  const bottom_ref = useRef(null)
  const file_input_ref = useRef(null)

  useEffect(() => {
    bottom_ref.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, is_loading])

  return (
    <section className="flex flex-col bg-[#FFFFFF] rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#1E3A8A]">ห้องสนทนากับ KotCoach</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            พิมพ์ถาม แนบรูป Error หรือส่งโค้ดได้ทันที — ตอบกลับแบบ Realtime
          </p>
        </div>
        {has_session && (
          <div className="flex flex-wrap items-center gap-2">
            {error_type && (
              <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {error_type}
              </span>
            )}
            <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
              รอบการสนทนา: {turn_count}
            </span>
            <button
              type="button"
              disabled={is_loading || is_marking_solved}
              onClick={on_mark_solved}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                is_solved
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {is_marking_solved
                  ? 'กำลังบันทึกสถานะ...'
                  : is_solved
                    ? 'แก้ผ่านแล้ว (บันทึกผล)'
                    : 'แก้โค้ดผ่านแล้ว! (บันทึกผล)'}
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]/60">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mb-4">
              <span className="text-xl font-extrabold text-[#2563EB]">KC</span>
            </div>
            <h3 className="text-base font-bold text-[#1E3A8A]">พร้อมช่วยดีบักและสอน Kotlin แล้ว!</h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md leading-relaxed">
              พิมพ์คำถามหรือแนบรูปหน้าจอ Error ด้านล่างได้ทันที หรือวางโค้ด Kotlin ทางด้านซ้าย
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex animate-fade-in-up ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-[#2563EB] text-white rounded-br-sm'
                    : 'bg-[#FFFFFF] border border-slate-200 text-slate-800 rounded-bl-sm'
                }`}
              >
                <div
                  className={`text-[11px] font-semibold mb-1 flex items-center gap-2 ${
                    msg.sender === 'user' ? 'text-blue-100' : 'text-[#2563EB]'
                  }`}
                >
                  <span>{msg.sender === 'user' ? 'คุณ' : 'KotCoach'}</span>
                  {msg.isStreaming && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-normal text-slate-400">
                      <span className="inline-block w-3 h-3 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin" />
                      กำลังตอบ...
                    </span>
                  )}
                </div>
                {msg.sender === 'user' ? (
                  <div>
                    {msg.imagePreview && (
                      <img
                        src={msg.imagePreview}
                        alt="แนบรูปภาพ"
                        className="mb-2 max-h-48 rounded-lg border border-blue-300/50 object-contain bg-white"
                      />
                    )}
                    <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                      {msg.content}
                    </p>
                    {msg.status === 'failed' && (
                      <div className="mt-2 pt-2 border-t border-blue-400/40 flex items-center justify-between gap-2 text-xs">
                        <span className="text-red-100">ส่งไม่สำเร็จ</span>
                        <button
                          type="button"
                          onClick={() => on_retry_message(msg)}
                          disabled={is_loading}
                          className="rounded-lg bg-white text-[#1E3A8A] hover:bg-blue-50 font-semibold px-2.5 py-1 transition cursor-pointer disabled:opacity-50"
                        >
                          ส่งซ้ำอีกครั้ง
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <MarkdownMessage content={msg.content} isStreaming={Boolean(msg.isStreaming)} />
                    {!msg.isStreaming && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          type="button"
                          disabled={is_loading}
                          onClick={() =>
                            on_quick_reply(
                              'ยังไม่เข้าใจคำอธิบายเมื่อสักครู่ ช่วยสอนและอธิบายอีกครั้งด้วยภาษาที่ง่ายขึ้นพร้อมยกตัวอย่างเปรียบเทียบทีละขั้นหน่อยครับ'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1E3A8A] text-xs font-semibold px-2.5 py-1 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>ยังไม่เข้าใจ สอนอีกครั้ง</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {is_loading && !messages.some((m) => m.isStreaming) && (
          <div className="flex justify-start">
            <div className="bg-[#FFFFFF] border border-blue-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs flex items-center gap-3">
              <span className="inline-block w-4 h-4 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin" />
              <span className="text-sm text-slate-600">
                KotCoach กำลังเชื่อมต่อและวิเคราะห์คำตอบ...
              </span>
            </div>
          </div>
        )}

        {chat_error && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {chat_error}
          </div>
        )}

        <div ref={bottom_ref} />
      </div>

      {/* Quick Replies */}
      <div className="px-4 pt-2.5 pb-1.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap gap-1.5">
        {QUICK_REPLIES.map((qr) => (
          <button
            key={qr}
            type="button"
            disabled={is_loading}
            onClick={() => on_quick_reply(qr)}
            className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white hover:bg-blue-50 text-[#1E3A8A] text-xs font-medium px-3 py-1 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Zap className="w-3 h-3 text-[#2563EB]" />
            <span>{qr}</span>
          </button>
        ))}
      </div>

      {/* Attachment Preview Bar */}
      {attachment && (
        <div className="px-4 py-2 bg-blue-50/80 border-t border-blue-100 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {attachment.isImage && attachment.previewUrl && (
              <img
                src={attachment.previewUrl}
                alt={attachment.name}
                className="w-8 h-8 rounded object-cover border border-blue-200"
              />
            )}
            <span className="font-semibold text-[#1E3A8A] truncate">
              📎 {attachment.name}
            </span>
          </div>
          <button
            type="button"
            onClick={on_clear_attachment}
            className="text-slate-500 hover:text-red-600 font-bold px-1.5 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Chat Composer */}
      <form
        onSubmit={on_send_follow_up}
        className="p-3.5 border-t border-slate-100 bg-[#FFFFFF] flex items-end gap-2.5"
      >
        <input
          ref={file_input_ref}
          type="file"
          accept="image/png,image/jpeg,image/webp,.kt,.xml,.txt,.gradle,.java,.json"
          onChange={on_file_select}
          className="hidden"
        />
        <button
          type="button"
          disabled={is_loading}
          onClick={() => file_input_ref.current?.click()}
          title="แนบรูปหน้าจอหรือไฟล์โค้ด (.png, .jpg, .kt, .xml, .txt)"
          className="rounded-xl border border-slate-300 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 p-2.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <textarea
          rows={2}
          value={follow_up_text}
          onChange={(e) => on_follow_up_change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if ((follow_up_text.trim() || attachment) && !is_loading) {
                on_send_follow_up(e)
              }
            }
          }}
          disabled={is_loading}
          placeholder="พิมพ์คำถาม ปรึกษาเรื่อง Kotlin หรือแนบรูป/ไฟล์... (กด Enter เพื่อส่ง)"
          className="flex-1 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none disabled:opacity-60 resize-none transition"
        />
        <button
          type="submit"
          disabled={is_loading || (!follow_up_text.trim() && !attachment)}
          className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 text-sm shadow-sm transition cursor-pointer shrink-0"
        >
          ส่งข้อความ
        </button>
      </form>
    </section>
  )
}

/**
 * Main Split-Screen Workspace Page with Multi-Chat Sidebar, Resizable Panels, Realtime Streaming, and File Attachments.
 */
export default function WorkspacePage({ onOpenLogModal } = {}) {
  const navigate = useNavigate()
  const [student, set_student] = useState(null)
  const [sessions, set_sessions] = useState([])
  const [is_loading_sessions, set_is_loading_sessions] = useState(false)
  const [show_sidebar, set_show_sidebar] = useState(true)

  const [session_id, set_session_id] = useState(null)
  const [session_error_type, set_session_error_type] = useState('Other')
  const [session_turn_count, set_session_turn_count] = useState(0)
  const [session_is_solved, set_session_is_solved] = useState(false)
  const [activity_name, set_activity_name] = useState('')
  const [kotlin_code, set_kotlin_code] = useState('')
  const [error_log, set_error_log] = useState('')
  const [messages, set_messages] = useState([])
  const [follow_up_text, set_follow_up_text] = useState('')
  const [attachment, set_attachment] = useState(null)

  const [is_loading, set_is_loading] = useState(false)
  const [is_marking_solved, set_is_marking_solved] = useState(false)
  const [chat_error, set_chat_error] = useState('')
  const [is_log_modal_open, set_is_log_modal_open] = useState(false)
  const [is_profile_modal_open, set_is_profile_modal_open] = useState(false)
  const [is_demo_open, set_is_demo_open] = useState(false)
  const [is_chatbot_settings_open, set_is_chatbot_settings_open] = useState(false)
  const [is_first_time_setup, set_is_first_time_setup] = useState(false)

  // Resizable split-panel state (percentage width for CodeErrorPanel)
  const [left_panel_pct, set_left_panel_pct] = useState(40)
  const split_container_ref = useRef(null)
  const is_dragging_ref = useRef(false)

  useEffect(() => {
    function handle_mouse_move(e) {
      if (!is_dragging_ref.current || !split_container_ref.current) return
      const rect = split_container_ref.current.getBoundingClientRect()
      const next_pct = ((e.clientX - rect.left) / rect.width) * 100
      set_left_panel_pct(Math.min(65, Math.max(22, next_pct)))
    }
    function handle_mouse_up() {
      is_dragging_ref.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    window.addEventListener('mousemove', handle_mouse_move)
    window.addEventListener('mouseup', handle_mouse_up)
    return () => {
      window.removeEventListener('mousemove', handle_mouse_move)
      window.removeEventListener('mouseup', handle_mouse_up)
    }
  }, [])

  function start_resizing() {
    is_dragging_ref.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  async function refresh_sessions(student_id) {
    set_is_loading_sessions(true)
    try {
      const res = await fetchStudentSessions(student_id)
      set_sessions(Array.isArray(res.sessions) ? res.sessions : [])
    } catch {
      // non-fatal
    } finally {
      set_is_loading_sessions(false)
    }
  }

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
      refresh_sessions(Number(parsed.id))

      if (!localStorage.getItem(`kotcoach_setup_done_${parsed.id}`)) {
        set_is_first_time_setup(true)
        set_is_chatbot_settings_open(true)
      }

      const saved_ws = localStorage.getItem(`kotcoach_workspace_${parsed.id}`)
      let has_saved_activity = false
      if (saved_ws) {
        try {
          const ws = JSON.parse(saved_ws)
          if (ws.session_id) set_session_id(ws.session_id)
          if (ws.activity_name) {
            set_activity_name(ws.activity_name)
            has_saved_activity = true
          }
          if (ws.kotlin_code) set_kotlin_code(ws.kotlin_code)
          if (ws.error_log) set_error_log(ws.error_log)
          if (Array.isArray(ws.messages)) set_messages(ws.messages)
        } catch {
          localStorage.removeItem(`kotcoach_workspace_${parsed.id}`)
        }
      }

      if (!has_saved_activity) {
        fetchActiveTopic()
          .then((res) => {
            if (res?.active_topic) {
              set_activity_name((prev) => prev || res.active_topic)
            }
          })
          .catch(() => {})
      }
    } catch {
      localStorage.removeItem(STUDENT_STORAGE_KEY)
      navigate('/login', { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    if (!student?.id) return
    const key = `kotcoach_workspace_${student.id}`
    if (!session_id && !activity_name && !kotlin_code && !error_log && messages.length === 0) {
      localStorage.removeItem(key)
      return
    }
    const serializable_messages = messages.map(({ isStreaming, imagePreview, ...rest }) => rest)
    localStorage.setItem(
      key,
      JSON.stringify({
        session_id,
        activity_name,
        kotlin_code,
        error_log,
        messages: serializable_messages,
      })
    )
  }, [student?.id, session_id, activity_name, kotlin_code, error_log, messages])

  const latest_user_question = useMemo(() => {
    const user_msgs = messages.filter((m) => m.sender === 'user')
    return user_msgs.length > 0 ? user_msgs[user_msgs.length - 1].content : ''
  }, [messages])

  async function handle_select_session(session_item) {
    if (!student || is_loading) return
    set_chat_error('')
    set_is_loading(true)
    try {
      const res = await fetchSessionMessages(Number(student.id), Number(session_item.id))
      set_session_id(Number(res.session.id))
      set_session_error_type(res.session.error_type || 'Other')
      set_session_turn_count(Number(res.session.turn_count || 0))
      set_session_is_solved(Boolean(res.session.is_solved))
      set_activity_name(res.session.activity_name || '')
      set_kotlin_code(res.session.initial_code || '')
      set_error_log(res.session.initial_error || '')
      set_messages(
        (res.messages || []).map((m) => ({
          id: `db-${m.id}`,
          sender: m.sender,
          content: m.content,
          status: 'sent',
        }))
      )
    } catch (err) {
      set_chat_error(err.message || 'ไม่สามารถโหลดประวัติแชตได้')
    } finally {
      set_is_loading(false)
    }
  }

  function handle_file_select(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (file.size > MAX_ATTACHMENT_BYTES) {
      set_chat_error('ไฟล์มีขนาดใหญ่เกิน 2 MB กรุณาเลือกไฟล์ที่เล็กลง')
      return
    }

    const is_image = file.type.startsWith('image/')
    const reader = new FileReader()
    if (is_image) {
      reader.onload = () => {
        const data_url = String(reader.result || '')
        const base64 = data_url.split(',')[1] || ''
        set_attachment({
          name: file.name,
          mimeType: file.type,
          data: base64,
          previewUrl: data_url,
          isImage: true,
        })
      }
      reader.readAsDataURL(file)
    } else {
      reader.onload = () => {
        set_attachment({
          name: file.name,
          mimeType: file.type || 'text/plain',
          textContent: String(reader.result || ''),
          isImage: false,
        })
      }
      reader.readAsText(file)
    }
  }

  async function execute_stream_request(payload, user_msg_id) {
    const ai_msg_id = `ai-${Date.now()}`
    let ai_inserted = false

    try {
      const result = await sendChatMessageStream(payload, {
        onSession: (info) => {
          if (info.session_id) {
            set_session_id(info.session_id)
            if (student?.id) refresh_sessions(Number(student.id))
          }
        },
        onChunk: (chunk_text) => {
          if (!ai_inserted) {
            ai_inserted = true
            set_messages((prev) => [
              ...prev,
              { id: ai_msg_id, sender: 'ai', content: chunk_text, isStreaming: true },
            ])
          } else {
            set_messages((prev) =>
              prev.map((m) =>
                m.id === ai_msg_id ? { ...m, content: m.content + chunk_text } : m
              )
            )
          }
        },
      })

      if (result.session_id) {
        set_session_id(result.session_id)
        if (student?.id) refresh_sessions(Number(student.id))
      }

      set_messages((prev) =>
        prev.map((m) => (m.id === ai_msg_id ? { ...m, isStreaming: false } : m))
      )
    } catch (err) {
      set_messages((prev) =>
        prev
          .filter((m) => m.id !== ai_msg_id)
          .map((m) => (m.id === user_msg_id ? { ...m, status: 'failed' } : m))
      )
      set_chat_error(err.message || 'ส่งข้อความไม่สำเร็จ กรุณากดส่งซ้ำอีกครั้ง')
    } finally {
      set_is_loading(false)
    }
  }

  async function handle_analyze(event) {
    event.preventDefault()
    set_chat_error('')
    if (!student || is_loading) return

    const trimmed_activity = activity_name.trim()
    const trimmed_code = kotlin_code.trim()
    const trimmed_error = error_log.trim()

    if (!trimmed_activity || !trimmed_code || !trimmed_error) {
      set_chat_error('กรุณากรอกเรื่องที่เรียน โค้ด Kotlin และข้อความ Error ให้ครบถ้วน')
      return
    }

    const formatted_message = [
      `เรื่องที่เรียน: ${trimmed_activity}`,
      '',
      'โค้ด Kotlin:',
      '```kotlin',
      trimmed_code,
      '```',
      '',
      'ข้อความ Error:',
      trimmed_error,
    ].join('\n')

    const payload = {
      student_id: Number(student.id),
      session_id,
      activity_name: trimmed_activity,
      initial_code: trimmed_code,
      initial_error: trimmed_error,
      message: formatted_message,
    }

    const msg_id = `user-${Date.now()}`
    set_session_turn_count((prev) => prev + 1)
    set_messages((prev) => [
      ...prev,
      { id: msg_id, sender: 'user', content: formatted_message, status: 'sent', payload },
    ])
    set_is_loading(true)
    await execute_stream_request(payload, msg_id)
  }

  async function send_text_message(text, current_attachment = null) {
    set_chat_error('')
    const trimmed = text.trim()
    if (!student || (!trimmed && !current_attachment) || is_loading) return

    const payload = {
      student_id: Number(student.id),
      session_id,
      activity_name: activity_name.trim() || undefined,
      initial_code: kotlin_code.trim() || undefined,
      initial_error: error_log.trim() || undefined,
      message: trimmed,
      attachment: current_attachment
        ? {
            name: current_attachment.name,
            mimeType: current_attachment.mimeType,
            data: current_attachment.data,
            textContent: current_attachment.textContent,
            isImage: current_attachment.isImage,
          }
        : undefined,
    }

    const display_text = current_attachment
      ? `${trimmed}${trimmed ? '\n' : ''}[แนบไฟล์: ${current_attachment.name}]`
      : trimmed

    const msg_id = `user-${Date.now()}`
    set_session_turn_count((prev) => prev + 1)
    set_messages((prev) => [
      ...prev,
      {
        id: msg_id,
        sender: 'user',
        content: display_text,
        imagePreview: current_attachment?.previewUrl || null,
        status: 'sent',
        payload,
      },
    ])
    set_is_loading(true)
    await execute_stream_request(payload, msg_id)
  }

  async function handle_send_follow_up(event) {
    event.preventDefault()
    const trimmed = follow_up_text.trim()
    const attached = attachment
    if (!trimmed && !attached) return
    set_follow_up_text('')
    set_attachment(null)
    await send_text_message(trimmed, attached)
  }

  async function handle_retry_message(failed_msg) {
    if (!student || is_loading) return
    set_chat_error('')
    set_is_loading(true)

    set_messages((prev) =>
      prev.map((m) => (m.id === failed_msg.id ? { ...m, status: 'sent' } : m))
    )

    const retry_payload = {
      ...(failed_msg.payload || {
        student_id: Number(student.id),
        message: failed_msg.content,
      }),
      session_id: session_id ?? failed_msg.payload?.session_id ?? null,
    }

    await execute_stream_request(retry_payload, failed_msg.id)
  }

  function handle_new_problem() {
    set_session_id(null)
    set_session_error_type('Other')
    set_session_turn_count(0)
    set_session_is_solved(false)
    set_activity_name('')
    set_kotlin_code('')
    set_error_log('')
    set_messages([])
    set_follow_up_text('')
    set_attachment(null)
    set_chat_error('')
  }

  async function handle_mark_solved() {
    if (!session_id || is_marking_solved) return
    set_is_marking_solved(true)
    try {
      await markSessionSolved(Number(session_id))
      set_session_is_solved(true)
    } catch {
      // still open modal even if network hiccup
    } finally {
      set_is_marking_solved(false)
    }
    handle_open_log()
  }

  function handle_open_log() {
    if (typeof onOpenLogModal === 'function') {
      onOpenLogModal({ session_id, activity_name, error_message: error_log })
    } else {
      set_is_log_modal_open(true)
    }
  }

  async function handle_rename_session(session_item) {
    if (!student) return
    const next_name = window.prompt('เปลี่ยนชื่อแชต:', session_item.activity_name || '')
    if (!next_name || !next_name.trim() || next_name.trim() === session_item.activity_name) return

    try {
      const res = await renameChatSession(Number(student.id), Number(session_item.id), next_name.trim())
      set_sessions((prev) =>
        prev.map((s) => (Number(s.id) === Number(session_item.id) ? res.session : s))
      )
      if (Number(session_id) === Number(session_item.id)) {
        set_activity_name(res.session.activity_name)
      }
    } catch (err) {
      set_chat_error(err.message || 'เปลี่ยนชื่อแชตไม่สำเร็จ')
    }
  }

  async function handle_delete_session(session_item) {
    if (!student) return
    const confirmed = window.confirm(`ต้องการลบแชต "${session_item.activity_name}" ถาวรใช่หรือไม่?`)
    if (!confirmed) return

    try {
      await deleteChatSession(Number(student.id), Number(session_item.id))
      set_sessions((prev) => prev.filter((s) => Number(s.id) !== Number(session_item.id)))
      if (Number(session_id) === Number(session_item.id)) {
        localStorage.removeItem(`kotcoach_workspace_${student.id}`)
        handle_new_problem()
      }
    } catch (err) {
      set_chat_error(err.message || 'ลบแชตไม่สำเร็จ')
    }
  }

  function handle_logout() {
    localStorage.removeItem(STUDENT_STORAGE_KEY)
    localStorage.removeItem('kotcoach_token')
    navigate('/login', { replace: true })
  }

  function handle_profile_updated(updated_student) {
    set_student(updated_student)
    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(updated_student))
  }

  function handle_log_saved(total_points) {
    if (!student) return
    handle_profile_updated({ ...student, points: total_points })
  }

  function handle_load_sample_error() {
    handle_new_problem()
    set_activity_name('การใช้งาน Null Safety ใน Kotlin')
    set_kotlin_code(
      'fun main() {\n    val studentName: String? = null\n    println(studentName.length)\n}'
    )
    set_error_log(
      "Kotlin: Only safe (?.) or non-null asserted (!!.) calls are allowed on a nullable receiver of type String?"
    )
  }

  const has_personal_key = Boolean(
    student?.id && localStorage.getItem(`kotcoach_gemini_key_${student.id}`)
  )

  if (!student) return null

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F8FAFC] lg:overflow-hidden">
      <header className="bg-[#FFFFFF] border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => set_show_sidebar((prev) => !prev)}
            title="แสดง/ซ่อนแถบประวัติแชต"
            className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 p-2 text-slate-700 transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-2xl font-extrabold tracking-tight select-none">
            <span className="text-[#1E3A8A]">Kot</span>
            <span className="text-[#2563EB]">Coach</span>
          </span>
          <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-200 text-sm">
            <span className="font-semibold text-slate-800">{student.full_name}</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
              {student.student_code}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-700">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              <span>{student.points ?? 0} แต้ม</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => {
              set_is_first_time_setup(false)
              set_is_chatbot_settings_open(true)
            }}
            title="ตั้งค่า Chatbot"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-2.5 sm:px-3 py-2 text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#2563EB]" />
            <span className="hidden sm:inline">ตั้งค่า Chatbot</span>
          </button>
          <button
            type="button"
            onClick={() => set_is_demo_open(true)}
            title="สาธิตการใช้งาน"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-2.5 sm:px-3 py-2 text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <PlayCircle className="w-4 h-4 text-[#2563EB]" />
            <span className="hidden sm:inline">สาธิต</span>
          </button>
          <Link
            to="/logs"
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-2.5 sm:px-3 py-2 text-xs sm:text-sm transition-colors"
          >
            <span className="hidden md:inline">ประวัติการเรียนรู้</span>
            <span className="md:hidden">ประวัติ</span>
          </Link>
          <button
            type="button"
            onClick={() => set_is_profile_modal_open(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-[#1E3A8A] font-semibold px-2.5 sm:px-3 py-2 text-xs sm:text-sm transition-colors cursor-pointer"
          >
            {has_personal_key && <KeyRound className="w-3.5 h-3.5 text-emerald-600" />}
            <span>โปรไฟล์</span>
          </button>
          <button
            type="button"
            onClick={handle_open_log}
            className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-3 sm:px-3.5 py-2 text-xs sm:text-sm shadow-sm transition cursor-pointer"
          >
            <span className="hidden sm:inline">บันทึกการเรียนรู้</span>
            <span className="sm:hidden">บันทึก</span>
          </button>
          <button
            type="button"
            onClick={handle_logout}
            className="rounded-xl border border-red-200 bg-red-50/60 hover:bg-red-100/70 text-red-700 font-medium px-2.5 sm:px-3 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            <span className="hidden sm:inline">ออกจากระบบ</span>
            <span className="sm:hidden">ออก</span>
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex relative lg:overflow-hidden">
        {show_sidebar && (
          <>
            <div
              onClick={() => set_show_sidebar(false)}
              className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
            />
            <div className="fixed inset-y-0 left-0 z-40 lg:static lg:z-auto h-full shadow-xl lg:shadow-none">
              <SessionsSidebar
                sessions={sessions}
                active_session_id={session_id}
                on_select_session={(s) => {
                  handle_select_session(s)
                  if (window.innerWidth < 1024) set_show_sidebar(false)
                }}
                on_rename_session={handle_rename_session}
                on_delete_session={handle_delete_session}
                on_new_chat={() => {
                  handle_new_problem()
                  if (window.innerWidth < 1024) set_show_sidebar(false)
                }}
                is_loading_sessions={is_loading_sessions}
              />
            </div>
          </>
        )}

        <main
          ref={split_container_ref}
          className="flex-1 min-w-0 min-h-0 p-3 sm:p-4 flex flex-col lg:flex-row gap-4 lg:gap-0 lg:overflow-hidden"
        >
          <div
            style={{ '--left-pct': `${left_panel_pct}%` }}
            className="min-h-0 lg:basis-[var(--left-pct)] lg:shrink-0 lg:grow-0 lg:pr-1.5"
          >
            <CodeErrorPanel
              activity_name={activity_name}
              on_activity_change={set_activity_name}
              kotlin_code={kotlin_code}
              on_code_change={set_kotlin_code}
              error_log={error_log}
              on_error_change={set_error_log}
              on_analyze={handle_analyze}
              is_loading={is_loading}
              is_marking_solved={is_marking_solved}
              has_session={session_id !== null}
            />
          </div>

          {/* Draggable Vertical Resizer (Desktop) */}
          <div
            onMouseDown={start_resizing}
            title="ลากเพื่อปรับขนาดกล่องซ้าย-ขวา"
            className="hidden lg:flex w-2.5 shrink-0 items-center justify-center cursor-col-resize group"
          >
            <div className="w-1 h-12 rounded-full bg-slate-300 group-hover:bg-[#2563EB] transition" />
          </div>

          <div className="flex-1 min-w-0 min-h-[540px] lg:min-h-0 lg:pl-1.5">
            <ChatWindow
              messages={messages}
              follow_up_text={follow_up_text}
              on_follow_up_change={set_follow_up_text}
              on_send_follow_up={handle_send_follow_up}
              on_quick_reply={(qr) => send_text_message(qr, null)}
              on_retry_message={handle_retry_message}
              attachment={attachment}
              on_file_select={handle_file_select}
              on_clear_attachment={() => set_attachment(null)}
              is_loading={is_loading}
              is_marking_solved={is_marking_solved}
              has_session={session_id !== null}
              error_type={session_error_type}
              turn_count={session_turn_count}
              is_solved={session_is_solved}
              on_mark_solved={handle_mark_solved}
              chat_error={chat_error}
            />
          </div>
        </main>
      </div>

      <DebugLogModal
        isOpen={is_log_modal_open}
        onClose={() => set_is_log_modal_open(false)}
        studentId={Number(student.id)}
        sessionId={session_id}
        initialActivityName={activity_name}
        initialErrorMessage={error_log}
        latestQuestion={latest_user_question}
        onLogSaved={handle_log_saved}
      />

      <ProfileModal
        isOpen={is_profile_modal_open}
        onClose={() => set_is_profile_modal_open(false)}
        student={student}
        onProfileUpdated={handle_profile_updated}
      />

      <DemoGuideModal
        isOpen={is_demo_open}
        onClose={() => set_is_demo_open(false)}
        onLoadSampleError={handle_load_sample_error}
      />

      <ChatbotSettingsModal
        isOpen={is_chatbot_settings_open}
        isFirstTime={is_first_time_setup}
        onClose={() => set_is_chatbot_settings_open(false)}
        student={student}
        onUpdated={handle_profile_updated}
      />
    </div>
  )
}
