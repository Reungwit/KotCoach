import { get_sql, handle_cors, send_error, send_json, verify_session_token } from './_db.js'

/**
 * Vercel Serverless Function: Get or update student profile.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  const auth_student_id = verify_session_token(req)
  if (!auth_student_id) {
    return send_error(res, 401, 'Unauthorized: please login again')
  }

  const sql = get_sql()

  try {
    if (req.method === 'GET') {
      const student_id = auth_student_id
      if (student_id <= 0) {
        return send_error(res, 400, 'student_id is required')
      }

      const rows = await sql`
        SELECT id, student_code, full_name, email, year_level, points, learning_focus, created_at, last_login_at
        FROM students
        WHERE id = ${student_id}
        LIMIT 1
      `

      if (rows.length === 0) {
        return send_error(res, 404, 'Student not found')
      }

      return send_json(res, 200, { status: 'success', student: rows[0] })
    }

    if (req.method === 'POST') {
      const body = req.body || {}
      const student_id = auth_student_id
      const full_name = String(body.full_name || '').trim()
      const year_level = String(body.year_level || '').trim()
      const learning_focus = String(body.learning_focus || '').trim()

      if (student_id <= 0 || !full_name || !year_level) {
        return send_error(res, 400, 'student_id, full_name, and year_level are required')
      }

      const focus_val = learning_focus || null
      const updated = await sql`
        UPDATE students
        SET full_name = ${full_name},
            year_level = ${year_level},
            learning_focus = ${focus_val}
        WHERE id = ${student_id}
        RETURNING id, student_code, full_name, email, year_level, points, learning_focus, created_at, last_login_at
      `

      if (updated.length === 0) {
        return send_error(res, 404, 'Student not found')
      }

      return send_json(res, 200, { status: 'success', student: updated[0] })
    }

    return send_error(res, 405, 'Method not allowed')
  } catch (err) {
    console.error('[ERROR] profile.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
