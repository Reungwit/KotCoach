import { SYSTEM_INSTRUCTION, get_sql, handle_cors, send_error, send_json } from './_db.js'

/**
 * Vercel Serverless Function: KotCoach AI Chat endpoint using Gemini REST API.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  if (req.method !== 'POST') {
    return send_error(res, 405, 'Method not allowed')
  }

  try {
    const api_key = process.env.GEMINI_API_KEY || ''
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
    const temperature = Number(process.env.GEMINI_TEMPERATURE || 0.25)

    if (!api_key) {
      return send_error(res, 500, 'GEMINI_API_KEY is not configured')
    }

    const body = req.body || {}
    const student_id = Number(body.student_id || 0)
    let session_id = body.session_id ? Number(body.session_id) : null
    const message = String(body.message || '').trim()

    if (student_id <= 0 || !message) {
      return send_error(res, 400, 'student_id and message are required')
    }

    const sql = get_sql()

    // Fetch student's personalized learning focus
    const student_rows = await sql`
      SELECT learning_focus FROM students WHERE id = ${student_id} LIMIT 1
    `
    const learning_focus = String(student_rows[0]?.learning_focus || '').trim()

    // 1. Resolve or create chat_session
    if (!session_id || session_id <= 0) {
      const activity_name = String(body.activity_name || '').trim()
      const initial_code = String(body.initial_code || '')
      const initial_error = String(body.initial_error || '').trim()

      if (!activity_name || !initial_code || !initial_error) {
        return send_error(res, 400, 'activity_name, initial_code, and initial_error are required when starting a new session')
      }

      const created = await sql`
        INSERT INTO chat_sessions (student_id, activity_name, initial_code, initial_error)
        VALUES (${student_id}, ${activity_name}, ${initial_code}, ${initial_error})
        RETURNING id
      `
      session_id = Number(created[0].id)
    } else {
      const verified = await sql`
        SELECT id FROM chat_sessions WHERE id = ${session_id} AND student_id = ${student_id} LIMIT 1
      `
      if (verified.length === 0) {
        return send_error(res, 404, 'Chat session not found for this student')
      }
    }

    // 2. Insert user message
    await sql`
      INSERT INTO chat_messages (session_id, sender, content, model_used)
      VALUES (${session_id}, 'user', ${message}, ${null})
    `

    // 3. Fetch latest 10 messages and reverse to chronological order
    const history_rows = await sql`
      SELECT sender, content
      FROM chat_messages
      WHERE session_id = ${session_id}
      ORDER BY created_at DESC, id DESC
      LIMIT 10
    `
    const contents = history_rows.reverse().map((row) => ({
      role: row.sender === 'user' ? 'user' : 'model',
      parts: [{ text: String(row.content) }],
    }))

    // 4. Call Gemini REST API
    let system_text = SYSTEM_INSTRUCTION
    if (learning_focus) {
      system_text += `\n\nความต้องการเรียนรู้เพิ่มเติมของนักศึกษาคนนี้ (กรุณาปรับคำอธิบายและเน้นจุดนี้เป็นพิเศษ):\n${learning_focus}`
    }

    const gemini_url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(api_key)}`
    const gemini_res = await fetch(gemini_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system_text }] },
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens: 700,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    })

    const decoded = await gemini_res.json()
    if (!gemini_res.ok) {
      const api_err = decoded?.error?.message || `HTTP ${gemini_res.status}`
      return send_error(res, 500, `Gemini API error: ${api_err}`)
    }

    const reply_text = String(decoded?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim()
    if (!reply_text) {
      return send_error(res, 500, 'Gemini API returned an empty response')
    }

    // 5. Save AI reply
    await sql`
      INSERT INTO chat_messages (session_id, sender, content, model_used)
      VALUES (${session_id}, 'ai', ${reply_text}, ${model})
    `

    return send_json(res, 200, {
      status: 'success',
      session_id,
      reply: reply_text,
    })
  } catch (err) {
    console.error('[ERROR] chat.js failed:', err)
    return send_error(res, 500, err.message || 'Internal server error')
  }
}
