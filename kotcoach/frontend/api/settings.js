import { get_sql, handle_cors, send_error, send_json, verify_admin_passcode } from './_db.js'

/**
 * Vercel Serverless Function: Public GET /api/settings and Admin POST /api/settings.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  const sql = get_sql()

  try {
    if (req.method === 'GET') {
      const rows = await sql`
        SELECT value FROM app_settings WHERE key = 'active_topic' LIMIT 1
      `
      return send_json(res, 200, {
        status: 'success',
        active_topic: rows[0]?.value || '',
      })
    }

    if (req.method === 'POST') {
      const provided = String(req.headers['x-admin-passcode'] || '').trim()
      if (!verify_admin_passcode(provided)) {
        return send_error(res, 401, 'Unauthorized: invalid admin passcode')
      }

      const body = req.body || {}
      const active_topic = String(body.active_topic || '').trim()
      if (!active_topic) {
        return send_error(res, 400, 'active_topic is required')
      }

      await sql`
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('active_topic', ${active_topic}, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = NOW()
      `

      return send_json(res, 200, {
        status: 'success',
        active_topic,
      })
    }

    return send_error(res, 405, 'Method not allowed')
  } catch (err) {
    console.error('[ERROR] settings.js failed:', err)
    return send_error(res, 500, 'Internal server error')
  }
}
