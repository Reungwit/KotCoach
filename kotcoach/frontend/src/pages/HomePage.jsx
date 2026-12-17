import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  BookOpen,
  Code2,
  KeyRound,
  MessageSquareCode,
  PlayCircle,
  SearchCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react'
import DemoGuideModal from '../components/DemoGuideModal'

const FEATURES = [
  {
    Icon: SearchCheck,
    title: 'ถอดรหัส Error 3 ขั้นตอน',
    desc: 'แปล Error ภาษาอังกฤษเป็นไทยที่ชัดเจน ชี้จุดตรวจสอบ และตั้งคำถามชวนคิดโดยไม่เฉลยโค้ดตรงๆ',
  },
  {
    Icon: Zap,
    title: 'Realtime Streaming & แนบรูปได้',
    desc: 'AI พิมพ์ตอบกลับแบบเรียลไทม์ พร้อมรองรับการแนบภาพหน้าจอ Android Studio และไฟล์ .kt / .xml',
  },
  {
    Icon: Target,
    title: 'การเรียนรู้ส่วนบุคคล',
    desc: 'ปรับคำอธิบายตามความถนัดและเรื่องที่กำลังเรียนในคาบนี้ของนักศึกษาแต่ละคน',
  },
  {
    Icon: MessageSquareCode,
    title: 'จัดการหลายแชตได้อิสระ',
    desc: 'เก็บประวัติการสนทนาทุกหัวข้อไว้ตลอด เปลี่ยนชื่อ ลบ หรือกลับมาถามซ้ำได้ทุกเมื่อ',
  },
  {
    Icon: Award,
    title: 'บันทึกการเรียนรู้สะสมแต้ม',
    desc: 'สรุปสิ่งที่ได้เรียนรู้ทั้งการแก้ Error และความรู้ทั่วไป รับ +10 แต้มสะสมทุกครั้ง',
  },
  {
    Icon: KeyRound,
    title: 'รองรับ Gemini API Key ส่วนตัว',
    desc: 'เพิ่ม/แก้ไข/ลบ API Key ของตนเองได้ในโปรไฟล์ เพื่อแยกโควตาการใช้งานในห้องเรียน',
  },
]

const STEPS = [
  {
    num: '01',
    title: 'ส่งโค้ด Error หรือแนบรูป',
    desc: 'วางโค้ด Kotlin พร้อม Logcat Error หรือพิมพ์ถามและแนบรูปหน้าจอได้ทันที',
  },
  {
    num: '02',
    title: 'ฝึกคิดแก้ปัญหากับ KotCoach',
    desc: 'อ่านคำอธิบาย 3 หัวข้อ กดคำถามด่วน หรือกด "ยังไม่เข้าใจ สอนอีกครั้ง" ได้ตลอด',
  },
  {
    num: '03',
    title: 'บันทึกการเรียนรู้รับ +10 แต้ม',
    desc: 'สรุปสาเหตุและวิธีแก้ด้วยภาษาของตนเอง เก็บไว้ทบทวนก่อนสอบในหน้าประวัติ',
  },
]

/**
 * Modern EdTech Landing Page for KotCoach following UI/UX Pro Max guidelines.
 *
 * @returns {JSX.Element}
 */
export default function HomePage() {
  const [is_demo_open, set_is_demo_open] = useState(false)
  const is_logged_in = Boolean(localStorage.getItem('kotcoach_student'))

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Floating Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/home" className="flex items-center gap-2.5 select-none">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-white flex items-center justify-center shadow-sm">
              <Code2 className="w-5 h-5" />
            </span>
            <span className="text-2xl font-extrabold tracking-tight">
              <span className="text-[#1E3A8A]">Kot</span>
              <span className="text-[#2563EB]">Coach</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a href="#features" className="hover:text-[#2563EB] transition-colors duration-200">
              จุดเด่นของระบบ
            </a>
            <a href="#how-it-works" className="hover:text-[#2563EB] transition-colors duration-200">
              วิธีใช้งาน
            </a>
            <button
              type="button"
              onClick={() => set_is_demo_open(true)}
              className="hover:text-[#2563EB] transition-colors duration-200 cursor-pointer"
            >
              สาธิตการใช้งาน
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {is_logged_in ? (
              <Link
                to="/workspace"
                className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-4 py-2 text-xs sm:text-sm shadow-sm transition-colors duration-200 cursor-pointer"
              >
                เข้าสู่ Workspace →
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-4 py-2 text-xs sm:text-sm transition-colors duration-200 cursor-pointer"
                >
                  เข้าสู่ระบบ
                </Link>
                <Link
                  to="/login"
                  className="rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-4 py-2 text-xs sm:text-sm shadow-sm transition-colors duration-200 cursor-pointer"
                >
                  เริ่มใช้งานฟรี
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.08),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(30,58,138,0.06),_transparent_50%)] pt-14 pb-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-blue-200 px-3.5 py-1.5 text-xs font-bold text-[#2563EB] shadow-xs">
              <Sparkles className="w-3.5 h-3.5" />
              Digital Scaffolding AI สำหรับ ปวช.2
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#1E3A8A] leading-[1.18] tracking-tight">
              ถอดรหัส Error ภาษา <span className="text-[#2563EB]">Kotlin</span>
              <br />
              และฝึกคิดแก้ปัญหาทีละขั้น
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              โค้ช AI ผู้ช่วยสอนเขียนโปรแกรม Android Studio ที่ไม่เฉลยโค้ดให้ลอกตรงๆ
              แต่ช่วยแปล Error เป็นภาษาไทย ชี้จุดตรวจสอบ และตั้งคำถามชวนคิด
              พร้อมระบบบันทึกการเรียนรู้สะสมแต้ม
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={is_logged_in ? '/workspace' : '/login'}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1E3A8A] text-white font-semibold px-6 py-3 text-sm sm:text-base shadow-md shadow-blue-500/20 transition-colors duration-200 cursor-pointer"
              >
                <span>{is_logged_in ? 'เข้าสู่ Workspace' : 'เริ่มต้นใช้งาน KotCoach'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => set_is_demo_open(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/90 hover:bg-white text-slate-700 font-semibold px-5 py-3 text-sm sm:text-base shadow-xs transition-colors duration-200 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 text-[#2563EB]" />
                <span>ดูสาธิตการใช้งาน</span>
              </button>
            </div>
          </div>

          {/* Glassmorphic Workspace Mockup */}
          <div className="lg:col-span-6 animate-fade-in-up">
            <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-slate-200/90 shadow-xl shadow-slate-200/70 overflow-hidden animate-float-slow">
              <div className="px-4 py-3 bg-slate-900 text-slate-300 flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-slate-400">MainActivity.kt — KotCoach</span>
                </div>
                <span className="rounded-md bg-blue-500/20 text-blue-300 px-2 py-0.5 text-[10px] font-semibold">
                  Realtime AI
                </span>
              </div>

              <div className="p-5 space-y-4 bg-[#F8FAFC]">
                <div className="rounded-xl bg-slate-900 p-4 font-mono text-xs text-slate-100 leading-relaxed">
                  <div className="text-slate-400">// โค้ดของนักศึกษา</div>
                  <div>val name: String? = null</div>
                  <div className="text-red-300">println(name.length) // Compile Error</div>
                </div>

                <div className="rounded-xl bg-white border border-blue-100 p-4 space-y-2.5 shadow-xs">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#2563EB]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>KotCoach AI</span>
                  </div>
                  <div className="text-xs font-bold text-[#1E3A8A]">1. ถอดรหัส Error</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    ตัวแปร <code className="bg-blue-50 px-1.5 py-0.5 rounded text-[#1E3A8A]">name</code> มีชนิดเป็น{' '}
                    <code className="bg-blue-50 px-1.5 py-0.5 rounded text-[#1E3A8A]">String?</code> (Nullable) จึงเรียกใช้{' '}
                    <code className="bg-blue-50 px-1.5 py-0.5 rounded text-[#1E3A8A]">.length</code> โดยตรงไม่ได้
                  </p>
                  <div className="text-xs font-bold text-[#1E3A8A] pt-1">3. คำถามชวนคิด</div>
                  <p className="text-xs text-slate-600">
                    ในภาษา Kotlin เราควรใช้เครื่องหมายใดหน้า <code className="bg-blue-50 px-1.5 py-0.5 rounded">.length</code> เพื่อให้ปลอดภัยเมื่อค่าเป็น null?
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-16 px-4 sm:px-6 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E3A8A]">
              ออกแบบมาเพื่อการเรียนเขียนโปรแกรมโดยเฉพาะ
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600">
              ครบเครื่องทั้งการวิเคราะห์ Error, การฝึกคิดด้วยตนเอง, และการติดตามผลการเรียนรู้
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC]/70 hover:bg-white hover:border-blue-200 hover:shadow-lg p-6 transition-all duration-200"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-[#2563EB] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#1E3A8A]">{title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 px-4 sm:px-6 bg-[#F8FAFC]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E3A8A]">
              เริ่มต้นใช้งานได้ใน 3 ขั้นตอน
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-2xl bg-white border border-slate-200 hover:border-blue-200 hover:shadow-md p-6 shadow-xs space-y-3 transition-all duration-200"
              >
                <span className="inline-block font-mono text-xs font-extrabold text-[#2563EB] bg-blue-50 border border-blue-100 px-3 py-1 rounded-lg">
                  STEP {s.num}
                </span>
                <h3 className="text-base font-bold text-[#1E3A8A]">{s.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-14 px-4 sm:px-6 bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white">
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold">
            พร้อมพัฒนาทักษะการดีบัก Kotlin แล้วหรือยัง?
          </h2>
          <p className="text-sm sm:text-base text-blue-100 max-w-xl mx-auto">
            สมัครสมาชิกฟรีในไม่กี่วินาที แล้วเริ่มฝึกคิดแก้ปัญหาไปกับ KotCoach ได้ทันที
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-blue-50 text-[#1E3A8A] font-bold px-6 py-3 text-sm sm:text-base shadow-md transition-colors duration-200 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>เข้าสู่ระบบ / สมัครสมาชิก</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-slate-200 py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <span className="font-bold text-[#1E3A8A]">KotCoach</span> — Digital Scaffolding AI Coach for Kotlin & Android Studio
          </div>
          <div className="flex items-center gap-5 font-medium">
            <Link to="/login" className="hover:text-[#2563EB] transition-colors duration-200">
              เข้าสู่ระบบนักศึกษา
            </Link>
            <Link to="/admin" className="hover:text-[#2563EB] transition-colors duration-200">
              สำหรับผู้สอน / ผู้ดูแลระบบ
            </Link>
          </div>
        </div>
      </footer>

      <DemoGuideModal isOpen={is_demo_open} onClose={() => set_is_demo_open(false)} />
    </div>
  )
}
