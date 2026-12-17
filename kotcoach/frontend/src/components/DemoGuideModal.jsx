import { useState } from 'react'

const DEMO_STEPS = [
  {
    badge: 'ขั้นตอนที่ 1 / 5',
    title: 'เริ่มต้นใช้งาน & ตั้งค่าการเรียนรู้ส่วนบุคคล',
    description:
      'สมัครสมาชิกด้วยอีเมล รหัสผ่าน และชั้นปี พร้อมเลือกแนวทางที่อยากให้ KotCoach เน้นเป็นพิเศษ (เช่น Null Safety, UI/XML, หรืออธิบายทีละขั้น) ระบบจะจำสไตล์การสอนให้เหมาะกับคุณ',
    highlights: [
      'เข้าสู่ระบบด้วย Email + Password ได้จากทุกเครื่อง',
      'แก้ไขเป้าหมายการเรียนได้ตลอดเวลาที่ปุ่ม "โปรไฟล์"',
    ],
  },
  {
    badge: 'ขั้นตอนที่ 2 / 5',
    title: 'ตั้งค่า Gemini API Key ส่วนตัว (ไม่บังคับ)',
    description:
      'หากใช้งานพร้อมกันทั้งห้องเรียนแล้วโควตากลางเต็ม สามารถขอรับ Gemini API Key ฟรีจาก Google AI Studio แล้วนำมาเพิ่ม/แก้ไข/ลบ ได้ในหน้า "โปรไฟล์" เพื่อใช้โควตาส่วนตัวทันที',
    highlights: [
      'คีย์ส่วนตัวเก็บในเบราว์เซอร์ของคุณเอง ปลอดภัย',
      'ถ้าไม่ได้ใส่ ระบบจะใช้ Key กลางให้อัตโนมัติ',
    ],
  },
  {
    badge: 'ขั้นตอนที่ 3 / 5',
    title: 'ส่งโค้ด, Error, หรือแนบรูปภาพให้ KotCoach',
    description:
      'กรอก "เรื่องที่กำลังเรียนในคาบนี้" วางโค้ด Kotlin และ Error ทางฝั่งซ้าย หรือจะพิมพ์ถาม/แนบรูปภาพหน้าจอ (📎) ในช่องแชตฝั่งขวาได้ทันที — กล่องซ้าย-ขวาสามารถลากปรับขนาดได้',
    highlights: [
      'รองรับรูปภาพ (.png, .jpg, .webp) และไฟล์โค้ด (.kt, .xml, .txt)',
      'AI จะตอบกลับแบบ Realtime พร้อม 3 หัวข้อ: ถอดรหัส Error, จุดตรวจสอบ, คำถามชวนคิด',
    ],
  },
  {
    badge: 'ขั้นตอนที่ 4 / 5',
    title: 'คำถามด่วน, สอนอีกครั้ง, และจัดการหลายแชต',
    description:
      'ใช้ปุ่มคำถามด่วน (⚡) หรือกด "🔄 ยังไม่เข้าใจ สอนอีกครั้ง" ใต้คำตอบของ AI ได้ทันที แถบซ้ายมือเก็บประวัติทุกแชตไว้ตลอด สามารถเปลี่ยนชื่อ (✏️) หรือลบ (🗑️) ได้เอง',
    highlights: [
      'แชตไม่หายเมื่อรีเฟรชหรือออกจากระบบ',
      'หากส่งไม่สำเร็จ กดปุ่ม "ส่งซ้ำอีกครั้ง" ได้ทันที',
    ],
  },
  {
    badge: 'ขั้นตอนที่ 5 / 5',
    title: 'บันทึกการเรียนรู้ (+10 แต้ม) และทบทวนประวัติ',
    description:
      'เมื่อแก้ Error สำเร็จหรือได้ความรู้ใหม่ กดปุ่ม "บันทึกการเรียนรู้" เพื่อสรุปสิ่งที่ได้เรียนรู้ (รองรับทั้งแบบแก้ Error และสรุปความรู้ทั่วไป) รับ +10 แต้มสะสม และดูย้อนหลังได้ที่ "ประวัติการเรียนรู้"',
    highlights: [
      'สะสมแต้มจากการบันทึกการเรียนรู้ทุกครั้ง',
      'ค้นหาและทบทวนบันทึกเก่าๆ ก่อนสอบได้ง่าย',
    ],
  },
]

/**
 * Interactive 5-step Demo & Walkthrough Modal for KotCoach.
 *
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   onLoadSampleError?: () => void
 * }} props
 * @returns {JSX.Element | null}
 */
export default function DemoGuideModal({ isOpen, onClose, onLoadSampleError }) {
  const [step_index, set_step_index] = useState(0)

  if (!isOpen) return null

  const current = DEMO_STEPS[step_index]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-guide-title"
    >
      <div className="w-full max-w-xl bg-[#FFFFFF] rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col animate-scale-in">
        <div className="px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white flex items-center justify-between">
          <div>
            <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
              {current.badge}
            </span>
            <h2 id="demo-guide-title" className="text-lg font-bold mt-1">
              สาธิตการใช้งาน KotCoach
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4">
          <h3 className="text-base font-bold text-[#1E3A8A]">{current.title}</h3>
          <p className="text-sm text-slate-700 leading-relaxed">{current.description}</p>

          <ul className="space-y-2 rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
            {current.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700">
                <span className="text-[#2563EB] font-bold">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {typeof onLoadSampleError === 'function' && (
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#1E3A8A]">
                <strong>อยากลองใช้งานทันที?</strong> กดปุ่มเพื่อใส่ตัวอย่างโค้ด Kotlin ที่มี Error ลงใน Workspace
              </div>
              <button
                type="button"
                onClick={() => {
                  onLoadSampleError()
                  onClose()
                }}
                className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-3.5 py-1.5 text-xs transition cursor-pointer shrink-0"
              >
                ลองใส่ตัวอย่าง Error
              </button>
            </div>
          )}

          {/* Step Dots */}
          <div className="flex items-center justify-center gap-1.5 pt-1">
            {DEMO_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => set_step_index(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === step_index ? 'w-6 bg-[#2563EB]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
                aria-label={`ขั้นตอนที่ ${idx + 1}`}
              />
            ))}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <button
            type="button"
            onClick={() => set_step_index((prev) => Math.max(0, prev - 1))}
            disabled={step_index === 0}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-medium px-4 py-2 text-xs sm:text-sm transition cursor-pointer"
          >
            ← ก่อนหน้า
          </button>

          {step_index < DEMO_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => set_step_index((prev) => Math.min(DEMO_STEPS.length - 1, prev + 1))}
              className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-5 py-2 text-xs sm:text-sm transition cursor-pointer"
            >
              ถัดไป →
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2 text-xs sm:text-sm transition cursor-pointer"
            >
              เริ่มใช้งานเลย ✓
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
