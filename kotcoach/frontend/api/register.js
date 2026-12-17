import bcrypt from 'bcryptjs'
import { get_sql, handle_cors, send_error, send_json, sign_session_token } from './_db.js'

/**
 * Vercel Serverless Function: Register a new student account.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  if (req.method !== 'POST') {
    return send_error(res, 405, 'Method not allowed')
  }

  try {
    const body = req.body || {}
    const student_code = String(body.student_code || '').trim()
    const full_name = String(body.full_name || '').trim()
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')
    const year_level = String(body.year_level || '').trim()
    const learning_focus = String(body.learning_focus || '').trim()

    if (!student_code || !full_name || !email || !password || !year_level) {
      return send_error(res, 400, 'กรุณากรอกรหัสนักศึกษา ชื่อ-นามสกุล อีเมล ชั้นปี และรหัสผ่านให้ครบถ้วน')
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return send_error(res, 400, 'รูปแบบอีเมลไม่ถูกต้อง')
    }

    if (password.length < 6) {
      return send_error(res, 400, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
    }

    const sql = get_sql()
    const existing = await sql`
      SELECT id, student_code, email
      FROM students
      WHERE student_code = ${student_code} OR email = ${email}
      LIMIT 1
    `

    if (existing.length > 0) {
      if (existing[0].email === email) {
        return send_error(res, 409, 'อีเมลนี้ถูกใช้งานแล้ว')
      }
      return send_error(res, 409, 'รหัสนักศึกษานี้ถูกสมัครสมาชิกแล้ว')
    }

    const password_hash = await bcrypt.hash(password, 10)
    const focus_val = learning_focus || null

    const inserted = await sql`
      INSERT INTO students (student_code, full_name, email, password_hash, year_level, points, learning_focus, last_login_at)
      VALUES (${student_code}, ${full_name}, ${email}, ${password_hash}, ${year_level}, 0, ${focus_val}, NOW())
      RETURNING id, student_code, full_name, email, year_level, points, learning_focus, created_at, last_login_at
    `

    const token = sign_session_token(inserted[0].id)
    return send_json(res, 201, {
      status: 'success',
      token,
      student: inserted[0],
    })
  } catch (err) {
    console.error('[ERROR] register.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
