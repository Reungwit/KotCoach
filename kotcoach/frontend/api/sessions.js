import { get_sql, handle_cors, send_error, send_json, verify_session_token } from './_db.js'

/**
 * Vercel Serverless Function: List, load, rename (PATCH), and delete (DELETE) chat sessions.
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
      const session_id = Number(req.query?.session_id || 0)

      if (student_id <= 0) {
        return send_error(res, 400, 'student_id is required')
      }

      if (session_id > 0) {
        const session_rows = await sql`
          SELECT id, student_id, activity_name, initial_code, initial_error, created_at
          FROM chat_sessions
          WHERE id = ${session_id} AND student_id = ${student_id}
          LIMIT 1
        `

        if (session_rows.length === 0) {
          return send_error(res, 404, 'Chat session not found')
        }

        const messages = await sql`
          SELECT id, session_id, sender, content, model_used, created_at
          FROM chat_messages
          WHERE session_id = ${session_id}
          ORDER BY created_at ASC, id ASC
        `

        return send_json(res, 200, {
          status: 'success',
          session: session_rows[0],
          messages,
        })
      }

      const sessions = await sql`
        SELECT id, activity_name, initial_code, initial_error, created_at
        FROM chat_sessions
        WHERE student_id = ${student_id}
        ORDER BY created_at DESC, id DESC
        LIMIT 100
      `

      return send_json(res, 200, {
        status: 'success',
        sessions,
      })
    }

    if (req.method === 'PATCH') {
      const body = req.body || {}
      const student_id = auth_student_id
      const session_id = Number(body.session_id || 0)
      const activity_name = String(body.activity_name || '').trim()

      if (student_id <= 0 || session_id <= 0 || !activity_name) {
        return send_error(res, 400, 'student_id, session_id, and activity_name are required')
      }

      const updated = await sql`
        UPDATE chat_sessions
        SET activity_name = ${activity_name}
        WHERE id = ${session_id} AND student_id = ${student_id}
        RETURNING id, activity_name, initial_code, initial_error, created_at
      `

      if (updated.length === 0) {
        return send_error(res, 404, 'Chat session not found')
      }

      return send_json(res, 200, {
        status: 'success',
        session: updated[0],
      })
    }

    if (req.method === 'DELETE') {
      const student_id = auth_student_id
      const session_id = Number(req.query?.session_id || req.body?.session_id || 0)

      if (student_id <= 0 || session_id <= 0) {
        return send_error(res, 400, 'student_id and session_id are required')
      }

      const deleted = await sql`
        DELETE FROM chat_sessions
        WHERE id = ${session_id} AND student_id = ${student_id}
        RETURNING id
      `

      if (deleted.length === 0) {
        return send_error(res, 404, 'Chat session not found')
      }

      return send_json(res, 200, {
        status: 'success',
        deleted_id: Number(deleted[0].id),
      })
    }

    return send_error(res, 405, 'Method not allowed')
  } catch (err) {
    console.error('[ERROR] sessions.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
