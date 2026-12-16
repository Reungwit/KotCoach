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
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Passcode')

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
