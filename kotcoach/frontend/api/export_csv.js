import { get_sql, handle_cors, send_error } from './_db.js'

/**
 * Escape a single CSV cell value.
 *
 * @param {unknown} val
 * @returns {string}
 */
function csv_cell(val) {
  const str = val === null || val === undefined ? '' : String(val)
  return `"${str.replace(/"/g, '""')}"`
}

/**
 * Vercel Serverless Function: Export debugging logs or chat history as UTF-8 BOM CSV.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  if (req.method !== 'GET') {
    return send_error(res, 405, 'Method not allowed')
  }

  try {
    const admin_passcode = process.env.ADMIN_PASSCODE || 'admin1234'
    const passcode = String(req.query?.passcode || '').trim()

    if (!passcode || passcode !== admin_passcode) {
      return send_error(res, 401, 'Unauthorized: invalid admin passcode')
    }

    const type = String(req.query?.type || 'logs').trim()
    if (type !== 'logs' && type !== 'chats') {
      return send_error(res, 400, 'Invalid type parameter. Expected "logs" or "chats".')
    }

    const sql = get_sql()
    const date_stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    let filename = ''
    let headers = []
    let columns = []
    let rows = []

    if (type === 'logs') {
      filename = `kotcoach_logs_${date_stamp}.csv`
      headers = [
        'log_id', 'student_code', 'full_name', 'session_id', 'activity_name',
        'error_message', 'root_cause_self', 'solution_used', 'new_learning', 'created_at',
      ]
      columns = [
        'id', 'student_code', 'full_name', 'session_id', 'activity_name',
        'error_message', 'root_cause_self', 'solution_used', 'new_learning', 'created_at',
      ]
      rows = await sql`
        SELECT dl.id, s.student_code, s.full_name, dl.session_id, dl.activity_name,
               dl.error_message, dl.root_cause_self, dl.solution_used, dl.new_learning, dl.created_at
        FROM debugging_logs dl
        INNER JOIN students s ON s.id = dl.student_id
        ORDER BY dl.created_at DESC, dl.id DESC
      `
    } else {
      filename = `kotcoach_chats_${date_stamp}.csv`
      headers = [
        'message_id', 'session_id', 'student_code', 'full_name', 'activity_name',
        'initial_code', 'initial_error', 'sender', 'content', 'model_used', 'created_at',
      ]
      columns = [
        'id', 'session_id', 'student_code', 'full_name', 'activity_name',
        'initial_code', 'initial_error', 'sender', 'content', 'model_used', 'created_at',
      ]
      rows = await sql`
        SELECT cm.id, cm.session_id, s.student_code, s.full_name, cs.activity_name,
               cs.initial_code, cs.initial_error, cm.sender, cm.content, cm.model_used, cm.created_at
        FROM chat_messages cm
        INNER JOIN chat_sessions cs ON cs.id = cm.session_id
        INNER JOIN students s ON s.id = cs.student_id
        ORDER BY cm.created_at DESC, cm.id DESC
      `
    }

    const csv_lines = [
      headers.map(csv_cell).join(','),
      ...rows.map((row) => columns.map((col) => csv_cell(row[col])).join(',')),
    ]

    res.setHeader('Content-Type', 'text/csv; charset=UTF-8')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.status(200).send('\uFEFF' + csv_lines.join('\r\n'))
  } catch (err) {
    console.error('[ERROR] export_csv.js failed:', err)
    return send_error(res, 500, err.message || 'Internal server error')
  }
}
