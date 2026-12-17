import { get_sql, handle_cors, send_error, verify_admin_passcode } from './_db.js'

/**
 * Escape a single CSV cell value and neutralize spreadsheet formula injection (=, +, -, @).
 *
 * @param {unknown} val
 * @returns {string}
 */
function csv_cell(val) {
  let str = val === null || val === undefined ? '' : String(val)
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`
  }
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
    const passcode = String(req.query?.passcode || '').trim()

    if (!verify_admin_passcode(passcode)) {
      return send_error(res, 401, 'Unauthorized: invalid admin passcode')
    }

    const type = String(req.query?.type || 'logs').trim()
    if (type !== 'logs' && type !== 'chats') {
      return send_error(res, 400, 'Invalid type parameter. Expected "logs" or "chats".')
    }

    const sql = get_sql()
    const start_date = String(req.query?.start_date || '').trim() || null
    const end_date = String(req.query?.end_date || '').trim() || null
    const activity_name = String(req.query?.activity_name || '').trim()
    const activity_like = activity_name ? `%${activity_name}%` : null
    const year_level = String(req.query?.year_level || '').trim() || null
    const search = String(req.query?.search || '').trim()
    const search_like = search ? `%${search}%` : null

    const date_stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    let filename = ''
    let headers = []
    let columns = []
    let rows = []

    if (type === 'logs') {
      filename = `kotcoach_logs_${date_stamp}.csv`
      headers = [
        'log_id', 'student_code', 'full_name', 'session_id', 'activity_name',
        'error_message', 'root_cause_self', 'solution_used', 'new_learning', 'confidence_rating', 'created_at',
      ]
      columns = [
        'id', 'student_code', 'full_name', 'session_id', 'activity_name',
        'error_message', 'root_cause_self', 'solution_used', 'new_learning', 'confidence_rating', 'created_at',
      ]
      rows = await sql`
        SELECT dl.id, s.student_code, s.full_name, dl.session_id, dl.activity_name,
               dl.error_message, dl.root_cause_self, dl.solution_used, dl.new_learning, dl.confidence_rating,
               TO_CHAR(dl.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS created_at
        FROM debugging_logs dl
        INNER JOIN students s ON s.id = dl.student_id
        WHERE (${start_date}::date IS NULL OR (dl.created_at AT TIME ZONE 'Asia/Bangkok')::date >= ${start_date}::date)
          AND (${end_date}::date IS NULL OR (dl.created_at AT TIME ZONE 'Asia/Bangkok')::date <= ${end_date}::date)
          AND (${activity_like}::text IS NULL OR dl.activity_name ILIKE ${activity_like})
          AND (${year_level}::text IS NULL OR s.year_level = ${year_level})
          AND (${search_like}::text IS NULL OR s.full_name ILIKE ${search_like} OR s.student_code ILIKE ${search_like} OR s.email ILIKE ${search_like})
        ORDER BY dl.created_at DESC, dl.id DESC
      `
    } else {
      filename = `kotcoach_chats_${date_stamp}.csv`
      headers = [
        'message_id', 'session_id', 'student_code', 'full_name', 'activity_name',
        'initial_code', 'initial_error', 'error_type', 'is_solved', 'turn_count',
        'sender', 'content', 'model_used', 'created_at',
      ]
      columns = [
        'id', 'session_id', 'student_code', 'full_name', 'activity_name',
        'initial_code', 'initial_error', 'error_type', 'is_solved', 'turn_count',
        'sender', 'content', 'model_used', 'created_at',
      ]
      rows = await sql`
        SELECT cm.id, cm.session_id, s.student_code, s.full_name, cs.activity_name,
               cs.initial_code, cs.initial_error, cs.error_type, cs.is_solved, cs.turn_count,
               cm.sender, cm.content, cm.model_used,
               TO_CHAR(cm.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS created_at
        FROM chat_messages cm
        INNER JOIN chat_sessions cs ON cs.id = cm.session_id
        INNER JOIN students s ON s.id = cs.student_id
        WHERE (${start_date}::date IS NULL OR (cm.created_at AT TIME ZONE 'Asia/Bangkok')::date >= ${start_date}::date)
          AND (${end_date}::date IS NULL OR (cm.created_at AT TIME ZONE 'Asia/Bangkok')::date <= ${end_date}::date)
          AND (${activity_like}::text IS NULL OR cs.activity_name ILIKE ${activity_like})
          AND (${year_level}::text IS NULL OR s.year_level = ${year_level})
          AND (${search_like}::text IS NULL OR s.full_name ILIKE ${search_like} OR s.student_code ILIKE ${search_like} OR s.email ILIKE ${search_like})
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
