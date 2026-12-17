import { get_sql, handle_cors, send_error, send_json, verify_admin_passcode } from './_db.js'

/**
 * Vercel Serverless Function: Admin Analytics (GET) and Test Data Cleanup (DELETE).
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
      const start_date = String(req.query?.start_date || '').trim() || null
      const end_date = String(req.query?.end_date || '').trim() || null
      const activity_name = String(req.query?.activity_name || '').trim() || null
      const year_level = String(req.query?.year_level || '').trim() || null
      const search = String(req.query?.search || '').trim()
      const search_like = search ? `%${search}%` : null
      const activity_like = activity_name ? `%${activity_name}%` : null

      const [error_distribution, weekly_trends, struggling_sessions] = await Promise.all([
        sql`
          SELECT COALESCE(cs.error_type, 'Other') AS error_type, COUNT(*)::int AS count
          FROM chat_sessions cs
          INNER JOIN students s ON s.id = cs.student_id
          WHERE (${start_date}::date IS NULL OR (cs.created_at AT TIME ZONE 'Asia/Bangkok')::date >= ${start_date}::date)
            AND (${end_date}::date IS NULL OR (cs.created_at AT TIME ZONE 'Asia/Bangkok')::date <= ${end_date}::date)
            AND (${activity_like}::text IS NULL OR cs.activity_name ILIKE ${activity_like})
            AND (${year_level}::text IS NULL OR s.year_level = ${year_level})
            AND (${search_like}::text IS NULL OR s.full_name ILIKE ${search_like} OR s.student_code ILIKE ${search_like} OR s.email ILIKE ${search_like})
          GROUP BY COALESCE(cs.error_type, 'Other')
          ORDER BY count DESC
        `,
        sql`
          WITH session_weeks AS (
            SELECT
              DATE_TRUNC('week', cs.created_at AT TIME ZONE 'Asia/Bangkok')::date AS week_start,
              AVG(COALESCE(cs.turn_count, 0))::numeric(10,2) AS avg_turn_count
            FROM chat_sessions cs
            INNER JOIN students s ON s.id = cs.student_id
            WHERE (${start_date}::date IS NULL OR (cs.created_at AT TIME ZONE 'Asia/Bangkok')::date >= ${start_date}::date)
              AND (${end_date}::date IS NULL OR (cs.created_at AT TIME ZONE 'Asia/Bangkok')::date <= ${end_date}::date)
              AND (${activity_like}::text IS NULL OR cs.activity_name ILIKE ${activity_like})
              AND (${year_level}::text IS NULL OR s.year_level = ${year_level})
              AND (${search_like}::text IS NULL OR s.full_name ILIKE ${search_like} OR s.student_code ILIKE ${search_like} OR s.email ILIKE ${search_like})
            GROUP BY week_start
          ),
          log_weeks AS (
            SELECT
              DATE_TRUNC('week', dl.created_at AT TIME ZONE 'Asia/Bangkok')::date AS week_start,
              AVG(COALESCE(dl.confidence_rating, 3))::numeric(10,2) AS avg_confidence_rating
            FROM debugging_logs dl
            INNER JOIN students s ON s.id = dl.student_id
            WHERE (${start_date}::date IS NULL OR (dl.created_at AT TIME ZONE 'Asia/Bangkok')::date >= ${start_date}::date)
              AND (${end_date}::date IS NULL OR (dl.created_at AT TIME ZONE 'Asia/Bangkok')::date <= ${end_date}::date)
              AND (${activity_like}::text IS NULL OR dl.activity_name ILIKE ${activity_like})
              AND (${year_level}::text IS NULL OR s.year_level = ${year_level})
              AND (${search_like}::text IS NULL OR s.full_name ILIKE ${search_like} OR s.student_code ILIKE ${search_like} OR s.email ILIKE ${search_like})
            GROUP BY week_start
          )
          SELECT
            COALESCE(sw.week_start, lw.week_start)::text AS week_start,
            COALESCE(sw.avg_turn_count, 0)::float AS avg_turn_count,
            COALESCE(lw.avg_confidence_rating, 0)::float AS avg_confidence_rating
          FROM session_weeks sw
          FULL OUTER JOIN log_weeks lw ON sw.week_start = lw.week_start
          ORDER BY week_start ASC
        `,
        sql`
          SELECT
            cs.id, cs.student_id, s.student_code, s.full_name, s.year_level,
            cs.activity_name, cs.error_type, cs.turn_count, cs.is_solved,
            TO_CHAR(cs.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS created_at
          FROM chat_sessions cs
          INNER JOIN students s ON s.id = cs.student_id
          WHERE COALESCE(cs.is_solved, FALSE) = FALSE
            AND COALESCE(cs.turn_count, 0) >= 5
            AND (${start_date}::date IS NULL OR (cs.created_at AT TIME ZONE 'Asia/Bangkok')::date >= ${start_date}::date)
            AND (${end_date}::date IS NULL OR (cs.created_at AT TIME ZONE 'Asia/Bangkok')::date <= ${end_date}::date)
            AND (${activity_like}::text IS NULL OR cs.activity_name ILIKE ${activity_like})
            AND (${year_level}::text IS NULL OR s.year_level = ${year_level})
            AND (${search_like}::text IS NULL OR s.full_name ILIKE ${search_like} OR s.student_code ILIKE ${search_like} OR s.email ILIKE ${search_like})
          ORDER BY cs.turn_count DESC, cs.created_at DESC
          LIMIT 50
        `,
      ])

      return send_json(res, 200, {
        status: 'success',
        error_distribution,
        weekly_trends,
        struggling_sessions,
      })
    }

    if (req.method === 'DELETE') {
      const session_id = Number(req.query?.session_id || req.body?.session_id || 0)
      const log_id = Number(req.query?.log_id || req.body?.log_id || 0)

      if (session_id > 0) {
        const deleted = await sql`
          DELETE FROM chat_sessions WHERE id = ${session_id} RETURNING id
        `
        if (deleted.length === 0) {
          return send_error(res, 404, 'Session not found')
        }
        return send_json(res, 200, { status: 'success', deleted_session_id: Number(deleted[0].id) })
      }

      if (log_id > 0) {
        const deleted = await sql`
          DELETE FROM debugging_logs WHERE id = ${log_id} RETURNING id
        `
        if (deleted.length === 0) {
          return send_error(res, 404, 'Log not found')
        }
        return send_json(res, 200, { status: 'success', deleted_log_id: Number(deleted[0].id) })
      }

      return send_error(res, 400, 'session_id or log_id is required')
    }

    return send_error(res, 405, 'Method not allowed')
  } catch (err) {
    console.error('[ERROR] admin_analytics.js failed:', err)
    return send_error(res, 500, err.message || 'Internal server error')
  }
}
