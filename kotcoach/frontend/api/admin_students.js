import bcrypt from 'bcryptjs'
import { get_sql, handle_cors, send_error, send_json, verify_admin_passcode } from './_db.js'

/**
 * Vercel Serverless Function: Admin Student Management (GET list with stats, PATCH password/points).
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  const provided = String(req.headers['x-admin-passcode'] || '').trim()
  if (!verify_admin_passcode(provided)) {
    return send_error(res, 401, 'Unauthorized: invalid admin passcode')
  }

  const sql = get_sql()

  try {
    if (req.method === 'GET') {
      const students = await sql`
        SELECT
          s.id, s.student_code, s.full_name, s.email, s.year_level, s.points,
          TO_CHAR(s.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS created_at,
          TO_CHAR(s.last_login_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS last_login_at,
          COALESCE(cs_agg.total_sessions, 0)::int AS total_sessions,
          COALESCE(cs_agg.solved_count, 0)::int AS solved_count,
          COALESCE(dl_agg.total_logs, 0)::int AS total_logs
        FROM students s
        LEFT JOIN (
          SELECT
            student_id,
            COUNT(*) AS total_sessions,
            COUNT(*) FILTER (WHERE is_solved = TRUE) AS solved_count
          FROM chat_sessions
          GROUP BY student_id
        ) cs_agg ON cs_agg.student_id = s.id
        LEFT JOIN (
          SELECT student_id, COUNT(*) AS total_logs
          FROM debugging_logs
          GROUP BY student_id
        ) dl_agg ON dl_agg.student_id = s.id
        ORDER BY s.created_at DESC, s.id DESC
      `

      return send_json(res, 200, { status: 'success', students })
    }

    if (req.method === 'PATCH') {
      const body = req.body || {}
      const student_id = Number(body.student_id || 0)
      if (student_id <= 0) {
        return send_error(res, 400, 'student_id is required')
      }

      if (body.new_password !== undefined) {
        const new_password = String(body.new_password || '')
        if (new_password.length < 6) {
          return send_error(res, 400, 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร')
        }
        const password_hash = await bcrypt.hash(new_password, 10)
        const updated = await sql`
          UPDATE students SET password_hash = ${password_hash} WHERE id = ${student_id} RETURNING id
        `
        if (updated.length === 0) {
          return send_error(res, 404, 'Student not found')
        }
        return send_json(res, 200, { status: 'success', message: 'รีเซ็ตรหัสผ่านเรียบร้อยแล้ว' })
      }

      if (body.points !== undefined) {
        const points = Math.max(0, Math.floor(Number(body.points)))
        if (Number.isNaN(points)) {
          return send_error(res, 400, 'points must be a valid number')
        }
        const updated = await sql`
          UPDATE students SET points = ${points} WHERE id = ${student_id} RETURNING id, points
        `
        if (updated.length === 0) {
          return send_error(res, 404, 'Student not found')
        }
        return send_json(res, 200, { status: 'success', points: Number(updated[0].points) })
      }

      return send_error(res, 400, 'Provide new_password or points to update')
    }

    return send_error(res, 405, 'Method not allowed')
  } catch (err) {
    console.error('[ERROR] admin_students.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
