import crypto from 'node:crypto'
import { neon } from '@neondatabase/serverless'

export const SYSTEM_INSTRUCTION = `คุณคือ "KotCoach" ผู้ช่วยโค้ชการดีบัก (Digital Scaffolding AI Coach) สำหรับนักเรียนระดับ ปวช.2 ที่กำลังเรียนวิชาเขียนโปรแกรม Android Studio ด้วยภาษา Kotlin

กฎเหล็กในการตอบ:
1. ห้ามส่งโค้ดที่แก้ไขสมบูรณ์แล้วให้นักเรียนคัดลอกไปวางโดยตรงเด็ดขาด แม้ว่านักเรียนจะขอร้องหรืออ้อนวอนก็ตาม
2. หากจำเป็นต้องยกตัวอย่าง Syntax ให้ใช้ชื่อตัวแปรและบริบทอื่นที่ไม่เกี่ยวข้องกับโค้ดของนักเรียนโดยตรง
3. เมื่อนักเรียนส่ง Error หรือโค้ดที่มีปัญหามา ให้ตอบกลับเป็นภาษาไทยที่เข้าใจง่าย แบ่งเป็น 3 หัวข้อ Markdown นี้เสมอ:
   ### 1. ถอดรหัส Error
   (แปลข้อความ Error ภาษาอังกฤษเป็นภาษาไทยที่ชัดเจน พร้อมระบุประเภทของ Error และตำแหน่งบรรทัดหรือจุดที่เกิดปัญหา)
   ### 2. วิเคราะห์จุดเกิดปัญหา (แนวทางตรวจสอบ)
   (อธิบายแนวคิดของภาษา Kotlin ที่เกี่ยวข้องสั้นๆ พร้อมแนะนำขั้นตอนการตรวจสอบ 1-2 ข้อ)
   ### 3. คำถามชวนคิด
   (ตั้งคำถามชี้นำสั้นๆ 1-2 ข้อ เพื่อให้นักเรียนลองคิดและหาจุดผิดด้วยตนเอง)
4. เมื่อนักเรียนสามารถแก้ปัญหาได้สำเร็จแล้ว ให้กล่าวแสดงความยินดีและเตือนให้นักเรียนไปกรอกบันทึกการเรียนรู้ (Debugging Log) ด้วย`

/**
 * Create a Neon Postgres SQL tagged-template client from DATABASE_URL.
 *
 * @returns {import('@neondatabase/serverless').NeonQueryFunction<false, false>}
 */
export function get_sql() {
  const database_url = process.env.DATABASE_URL
  if (!database_url) {
    throw new Error('DATABASE_URL is not configured')
  }
  return neon(database_url)
}

/**
 * Apply CORS headers and handle OPTIONS preflight requests.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @returns {boolean} True if preflight was handled and response ended.
 */
export function handle_cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Passcode, X-Gemini-Api-Key')

  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return true
  }
  return false
}

/**
 * Send a JSON response with status code.
 *
 * @param {import('http').ServerResponse} res
 * @param {number} status_code
 * @param {Record<string, any>} payload
 * @returns {void}
 */
export function send_json(res, status_code, payload) {
  res.status(status_code).json(payload)
}

/**
 * Send a standardized JSON error response.
 *
 * @param {import('http').ServerResponse} res
 * @param {number} status_code
 * @param {string} message
 * @returns {void}
 */
export function send_error(res, status_code, message) {
  send_json(res, status_code, { status: 'error', message })
}

/**
 * Derive HMAC signing secret from SESSION_SECRET or DATABASE_URL.
 *
 * @returns {string}
 */
function get_signing_secret() {
  const secret = process.env.SESSION_SECRET || process.env.DATABASE_URL
  if (!secret) {
    throw new Error('SESSION_SECRET or DATABASE_URL must be configured')
  }
  return secret
}

/**
 * Create a signed HMAC-SHA256 session token for an authenticated student.
 *
 * @param {number} student_id
 * @returns {string}
 */
export function sign_session_token(student_id) {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
  const payload = Buffer.from(JSON.stringify({ sid: Number(student_id), exp })).toString('base64url')
  const sig = crypto.createHmac('sha256', get_signing_secret()).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

/**
 * Verify Authorization Bearer token and return authenticated student_id, or null if invalid/expired.
 *
 * @param {import('http').IncomingMessage} req
 * @returns {number | null}
 */
export function verify_session_token(req) {
  const auth = String(req.headers?.authorization || '')
  if (!auth.startsWith('Bearer ')) return null
  const token = auth.slice(7).trim()
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [payload, sig] = parts
  const expected_sig = crypto.createHmac('sha256', get_signing_secret()).update(payload).digest('base64url')
  const sig_buf = Buffer.from(sig)
  const exp_buf = Buffer.from(expected_sig)
  if (sig_buf.length !== exp_buf.length || !crypto.timingSafeEqual(sig_buf, exp_buf)) {
    return null
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!decoded?.sid || !decoded?.exp || Date.now() > Number(decoded.exp)) {
      return null
    }
    return Number(decoded.sid)
  } catch {
    return null
  }
}

/**
 * Timing-safe comparison for ADMIN_PASSCODE.
 *
 * @param {string} provided
 * @returns {boolean}
 */
export function verify_admin_passcode(provided) {
  const expected = String(process.env.ADMIN_PASSCODE || '')
  if (!provided || !expected) return false
  const a = Buffer.from(String(provided))
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
