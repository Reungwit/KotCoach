import { get_sql, handle_cors, send_error, send_json } from './_db.js'

/**
 * Vercel Serverless Function: Create debugging log (+10 points) or fetch admin records.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  const sql = get_sql()

  try {
    if (req.method === 'POST') {
      const body = req.body || {}
      const student_id = Number(body.student_id || 0)
      const session_id = body.session_id ? Number(body.session_id) : null
      const activity_name = String(body.activity_name || '').trim()
      const error_message = String(body.error_message || '').trim() || '-'
      const root_cause_self = String(body.root_cause_self || '').trim()
      const solution_used = String(body.solution_used || '').trim() || '-'
      const new_learning = String(body.new_learning || '').trim()

      if (student_id <= 0 || !activity_name || !root_cause_self || !new_learning) {
        return send_error(
          res,
          400,
          'student_id, activity_name, root_cause_self, and new_learning are required'
        )
      }

      const inserted = await sql`
        INSERT INTO debugging_logs
          (student_id, session_id, activity_name, error_message, root_cause_self, solution_used, new_learning)
        VALUES
          (${student_id}, ${session_id}, ${activity_name}, ${error_message}, ${root_cause_self}, ${solution_used}, ${new_learning})
        RETURNING id
      `

      const points_earned = 10
      const updated = await sql`
        UPDATE students
        SET points = points + ${points_earned}
        WHERE id = ${student_id}
        RETURNING points
      `

      return send_json(res, 200, {
        status: 'success',
        id: Number(inserted[0].id),
        points_earned,
        total_points: Number(updated[0]?.points || 0),
      })
    }

    if (req.method === 'GET') {
      const student_id_param = Number(req.query?.student_id || 0)
      if (student_id_param > 0) {
        const data = await sql`
          SELECT id, student_id, session_id, activity_name, error_message,
                 root_cause_self, solution_used, new_learning, created_at
          FROM debugging_logs
          WHERE student_id = ${student_id_param}
          ORDER BY created_at DESC, id DESC
        `
        return send_json(res, 200, { status: 'success', data })
      }

      const admin_passcode = process.env.ADMIN_PASSCODE || 'admin1234'
      const provided = String(req.headers['x-admin-passcode'] || '').trim()

      if (!provided || provided !== admin_passcode) {
        return send_error(res, 401, 'Unauthorized: invalid admin passcode')
      }

      const type = String(req.query?.type || 'logs').trim()
      if (type === 'logs') {
        const data = await sql`
          SELECT dl.id, dl.student_id, s.student_code, s.full_name, dl.session_id,
                 dl.activity_name, dl.error_message, dl.root_cause_self,
                 dl.solution_used, dl.new_learning, dl.created_at
          FROM debugging_logs dl
          INNER JOIN students s ON s.id = dl.student_id
          ORDER BY dl.created_at DESC, dl.id DESC
        `
        return send_json(res, 200, { status: 'success', data })
      }

      if (type === 'chats') {
        const data = await sql`
          SELECT cm.id, cm.session_id, cs.student_id, s.student_code, s.full_name,
                 cs.activity_name, cs.initial_code, cs.initial_error,
                 cm.sender, cm.content, cm.model_used, cm.created_at
          FROM chat_messages cm
          INNER JOIN chat_sessions cs ON cs.id = cm.session_id
          INNER JOIN students s ON s.id = cs.student_id
          ORDER BY cm.created_at DESC, cm.id DESC
        `
        return send_json(res, 200, { status: 'success', data })
      }

      return send_error(res, 400, 'Invalid type parameter. Expected "logs" or "chats".')
    }

    return send_error(res, 405, 'Method not allowed')
  } catch (err) {
    console.error('[ERROR] logs.js failed:', err)
    return send_error(res, 500, err.message || 'Internal server error')
  }
}
