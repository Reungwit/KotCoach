import { get_sql, handle_cors, send_error, send_json, verify_admin_passcode, verify_session_token } from './_db.js'

/**
 * Vercel Serverless Function: Create debugging log (+10 points) or fetch admin records.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  const sql = get_sql()

  try {
    if (req.method === 'POST') {
      const auth_student_id = verify_session_token(req)
      if (!auth_student_id) {
        return send_error(res, 401, 'Unauthorized: please login again')
      }
      const body = req.body || {}
      const student_id = auth_student_id
      const session_id = body.session_id ? Number(body.session_id) : null
      const activity_name = String(body.activity_name || '').trim()
      const error_message = String(body.error_message || '').trim() || '-'
      const root_cause_self = String(body.root_cause_self || '').trim()
      const solution_used = String(body.solution_used || '').trim() || '-'
      const new_learning = String(body.new_learning || '').trim()
      const raw_rating = Number(body.confidence_rating ?? 3)
      const confidence_rating = Number.isInteger(raw_rating) && raw_rating >= 1 && raw_rating <= 5 ? raw_rating : 3
      const raw_image = body.image_data ? String(body.image_data).trim() : ''
      const image_data = raw_image.startsWith('data:image/') ? raw_image : null

      if (image_data && image_data.length > 2_900_000) {
        return send_error(res, 400, 'รูปภาพมีขนาดใหญ่เกิน 2 MB กรุณาเลือกรูปที่เล็กลง')
      }

      if (student_id <= 0 || !activity_name || !root_cause_self || !new_learning) {
        return send_error(
          res,
          400,
          'student_id, activity_name, root_cause_self, and new_learning are required'
        )
      }

      const inserted = await sql`
        INSERT INTO debugging_logs
          (student_id, session_id, activity_name, error_message, root_cause_self, solution_used, new_learning, confidence_rating, image_data)
        VALUES
          (${student_id}, ${session_id}, ${activity_name}, ${error_message}, ${root_cause_self}, ${solution_used}, ${new_learning}, ${confidence_rating}, ${image_data})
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
        const auth_student_id = verify_session_token(req)
        if (!auth_student_id || auth_student_id !== student_id_param) {
          return send_error(res, 401, 'Unauthorized: please login again')
        }
        const data = await sql`
          SELECT id, student_id, session_id, activity_name, error_message,
                 root_cause_self, solution_used, new_learning, confidence_rating, image_data, created_at
          FROM debugging_logs
          WHERE student_id = ${auth_student_id}
          ORDER BY created_at DESC, id DESC
        `
        return send_json(res, 200, { status: 'success', data })
      }

      const provided = String(req.headers['x-admin-passcode'] || '').trim()

      if (!verify_admin_passcode(provided)) {
        return send_error(res, 401, 'Unauthorized: invalid admin passcode')
      }

      const type = String(req.query?.type || 'logs').trim()
      if (type === 'logs') {
        const [data] = await Promise.all([
          sql`
            SELECT dl.id, dl.student_id, s.student_code, s.full_name, dl.session_id,
                   dl.activity_name, dl.error_message, dl.root_cause_self,
                   dl.solution_used, dl.new_learning, dl.confidence_rating, dl.image_data, dl.created_at
            FROM debugging_logs dl
            INNER JOIN students s ON s.id = dl.student_id
            ORDER BY dl.created_at DESC, dl.id DESC
          `,
        ])
        return send_json(res, 200, { status: 'success', data })
      }

      if (type === 'chats') {
        const [data] = await Promise.all([
          sql`
            SELECT cm.id, cm.session_id, cs.student_id, s.student_code, s.full_name,
                   cs.activity_name, cs.initial_code, cs.initial_error,
                   cs.error_type, cs.is_solved, cs.turn_count,
                   cm.sender, cm.content, cm.model_used, cm.created_at
            FROM chat_messages cm
            INNER JOIN chat_sessions cs ON cs.id = cm.session_id
            INNER JOIN students s ON s.id = cs.student_id
            ORDER BY cm.created_at DESC, cm.id DESC
          `,
        ])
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
