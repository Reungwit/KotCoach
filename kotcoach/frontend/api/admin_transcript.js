import { get_sql, handle_cors, send_error, send_json, verify_admin_passcode } from './_db.js'

/**
 * Vercel Serverless Function: Admin GET /api/admin_transcript?session_id=...
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  if (req.method !== 'GET') {
    return send_error(res, 405, 'Method not allowed')
  }

  const provided = String(req.headers['x-admin-passcode'] || '').trim()
  if (!verify_admin_passcode(provided)) {
    return send_error(res, 401, 'Unauthorized: invalid admin passcode')
  }

  try {
    const session_id = Number(req.query?.session_id || 0)
    if (session_id <= 0) {
      return send_error(res, 400, 'session_id is required')
    }

    const sql = get_sql()
    const [session_rows, messages] = await Promise.all([
      sql`
        SELECT
          cs.id, cs.student_id, s.student_code, s.full_name, s.year_level,
          cs.activity_name, cs.initial_code, cs.initial_error,
          cs.error_type, cs.is_solved, cs.turn_count,
          TO_CHAR(cs.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS created_at
        FROM chat_sessions cs
        INNER JOIN students s ON s.id = cs.student_id
        WHERE cs.id = ${session_id}
        LIMIT 1
      `,
      sql`
        SELECT
          id, session_id, sender, content, model_used,
          TO_CHAR(created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS created_at
        FROM chat_messages
        WHERE session_id = ${session_id}
        ORDER BY created_at ASC, id ASC
      `,
    ])

    if (session_rows.length === 0) {
      return send_error(res, 404, 'Session not found')
    }

    return send_json(res, 200, {
      status: 'success',
      session: session_rows[0],
      messages,
    })
  } catch (err) {
    console.error('[ERROR] admin_transcript.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
