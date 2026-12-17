import bcrypt from 'bcryptjs'
import { get_sql, handle_cors, send_error, send_json, sign_session_token } from './_db.js'

/**
 * Vercel Serverless Function: Authenticate student with email and password.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  if (req.method !== 'POST') {
    return send_error(res, 405, 'Method not allowed')
  }

  try {
    const body = req.body || {}
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    if (!email || !password) {
      return send_error(res, 400, 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน')
    }

    const sql = get_sql()
    const rows = await sql`
      SELECT id, student_code, full_name, email, password_hash, year_level, points, learning_focus, created_at, last_login_at
      FROM students
      WHERE email = ${email}
      LIMIT 1
    `

    if (rows.length === 0) {
      return send_error(res, 401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    }

    const student = rows[0]
    const valid = await bcrypt.compare(password, String(student.password_hash || ''))
    if (!valid) {
      return send_error(res, 401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    }

    const updated = await sql`
      UPDATE students
      SET last_login_at = NOW()
      WHERE id = ${student.id}
      RETURNING id, student_code, full_name, email, year_level, points, learning_focus, created_at, last_login_at
    `

    const token = sign_session_token(updated[0].id)
    return send_json(res, 200, {
      status: 'success',
      token,
      student: updated[0],
    })
  } catch (err) {
    console.error('[ERROR] login.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
