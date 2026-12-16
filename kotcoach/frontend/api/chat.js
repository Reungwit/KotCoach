import { SYSTEM_INSTRUCTION, get_sql, handle_cors, send_error, send_json } from './_db.js'

/**
 * Send a single SSE JSON event frame to the HTTP response stream.
 *
 * @param {import('http').ServerResponse} res
 * @param {Record<string, any>} data
 * @returns {void}
 */
function write_sse(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`)
}

/**
 * Vercel Serverless Function: KotCoach AI Chat endpoint with SSE Realtime Streaming & Multimodal Attachments.
 */
export default async function handler(req, res) {
  if (handle_cors(req, res)) return

  if (req.method !== 'POST') {
    return send_error(res, 405, 'Method not allowed')
  }

  const wants_stream = Boolean(req.body?.stream)

  try {
    const api_key = process.env.GEMINI_API_KEY || ''
    const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite'
    const fallback_model = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.8-flash'
    const temperature = Number(process.env.GEMINI_TEMPERATURE || 0.25)

    if (!api_key) {
      return send_error(res, 500, 'GEMINI_API_KEY is not configured')
    }

    const body = req.body || {}
    const student_id = Number(body.student_id || 0)
    let session_id = body.session_id ? Number(body.session_id) : null
    const raw_message = String(body.message || '').trim()
    const attachment = body.attachment && typeof body.attachment === 'object' ? body.attachment : null

    if (student_id <= 0 || (!raw_message && !attachment)) {
      return send_error(res, 400, 'student_id and message (or attachment) are required')
    }

    const sql = get_sql()

    // Fetch student's personalized learning focus
    const student_rows = await sql`
      SELECT learning_focus FROM students WHERE id = ${student_id} LIMIT 1
    `
    const learning_focus = String(student_rows[0]?.learning_focus || '').trim()

    // 1. Resolve or create chat_session
    let current_topic = String(body.activity_name || '').trim()
    if (!session_id || session_id <= 0) {
      const activity_name = current_topic || raw_message.slice(0, 60) || 'สนทนาทั่วไป / ปรึกษา KotCoach'
      current_topic = activity_name
      const initial_code = String(body.initial_code || '')
      const initial_error = String(body.initial_error || '').trim()

      const created = await sql`
        INSERT INTO chat_sessions (student_id, activity_name, initial_code, initial_error)
        VALUES (${student_id}, ${activity_name}, ${initial_code}, ${initial_error})
        RETURNING id
      `
      session_id = Number(created[0].id)
    } else {
      const verified = await sql`
        SELECT id, activity_name FROM chat_sessions WHERE id = ${session_id} AND student_id = ${student_id} LIMIT 1
      `
      if (verified.length === 0) {
        return send_error(res, 404, 'Chat session not found for this student')
      }
      if (!current_topic) {
        current_topic = String(verified[0].activity_name || '').trim()
      }
    }

    // Build persisted user message text
    let persisted_message = raw_message
    if (attachment?.name) {
      const label = attachment.isImage
        ? `[แนบรูปภาพ: ${attachment.name}]`
        : `[แนบไฟล์: ${attachment.name}]\n\`\`\`\n${String(attachment.textContent || '').slice(0, 8000)}\n\`\`\``
      persisted_message = persisted_message ? `${persisted_message}\n\n${label}` : label
    }

    // 2. Insert user message
    await sql`
      INSERT INTO chat_messages (session_id, sender, content, model_used)
      VALUES (${session_id}, 'user', ${persisted_message}, ${null})
    `

    // 3. Fetch latest 10 messages and map to Gemini contents format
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

    // Attach inline image data to the latest user turn if an image was uploaded
    if (attachment?.isImage && attachment.data && attachment.mimeType && contents.length > 0) {
      contents[contents.length - 1].parts.push({
        inlineData: {
          mimeType: String(attachment.mimeType),
          data: String(attachment.data),
        },
      })
    }

    // 4. Prepare System Instruction & Gemini payload
    let system_text = SYSTEM_INSTRUCTION
    if (current_topic) {
      system_text += `\n\nเรื่องที่นักศึกษากำลังเรียนในคาบนี้: ${current_topic}`
    }
    if (learning_focus) {
      system_text += `\n\nความต้องการเรียนรู้เพิ่มเติมของนักศึกษาคนนี้ (กรุณาปรับคำอธิบายและเน้นจุดนี้เป็นพิเศษ):\n${learning_focus}`
    }

    const generation_config = {
      temperature,
      maxOutputTokens: 8192,
    }

    const candidate_models = [model]
    if (fallback_model && fallback_model !== model) {
      candidate_models.push(fallback_model)
    }

    // ── STREAMING MODE (SSE) ──
    if (wants_stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
      res.setHeader('Cache-Control', 'no-cache, no-transform')
      res.setHeader('Connection', 'keep-alive')
      write_sse(res, { type: 'session', session_id, activity_name: current_topic })

      let full_reply = ''
      let used_model = model
      let last_error = 'Gemini API error'

      for (const current_model of candidate_models) {
        const stream_url = `https://generativelanguage.googleapis.com/v1beta/models/${current_model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(api_key)}`
        const gemini_res = await fetch(stream_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system_text }] },
            contents,
            generationConfig: generation_config,
          }),
        })

        if (!gemini_res.ok) {
          let err_msg = `HTTP ${gemini_res.status}`
          try {
            const err_json = await gemini_res.json()
            err_msg = err_json?.error?.message || err_msg
          } catch {
            // ignore
          }
          last_error = `Gemini API error: ${err_msg}`
          if (gemini_res.status === 429 || gemini_res.status === 503) {
            continue
          }
          break
        }

        used_model = current_model
        const reader = gemini_res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        const process_sse_line = (line) => {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) return
          const json_str = trimmed.slice(5).trim()
          if (!json_str || json_str === '[DONE]') return
          try {
            const parsed = JSON.parse(json_str)
            const parts = parsed?.candidates?.[0]?.content?.parts || []
            const chunk_text = parts
              .filter((p) => !p.thought && typeof p.text === 'string')
              .map((p) => p.text)
              .join('')
            if (chunk_text) {
              full_reply += chunk_text
              write_sse(res, { type: 'chunk', text: chunk_text })
            }
          } catch {
            // skip malformed SSE chunk
          }
        }

        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            if (buffer.trim()) {
              buffer.split('\n').forEach(process_sse_line)
            }
            break
          }
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          lines.forEach(process_sse_line)
        }

        if (full_reply.trim()) {
          break
        }
      }

      if (!full_reply.trim()) {
        write_sse(res, { type: 'error', message: last_error })
        res.end()
        return
      }

      await sql`
        INSERT INTO chat_messages (session_id, sender, content, model_used)
        VALUES (${session_id}, 'ai', ${full_reply.trim()}, ${used_model})
      `
      write_sse(res, { type: 'done', session_id })
      res.end()
      return
    }

    // ── NON-STREAMING FALLBACK ──
    let reply_text = ''
    let used_model = model
    let last_error = 'Gemini API error'

    for (const current_model of candidate_models) {
      const gemini_url = `https://generativelanguage.googleapis.com/v1beta/models/${current_model}:generateContent?key=${encodeURIComponent(api_key)}`
      const gemini_res = await fetch(gemini_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system_text }] },
          contents,
          generationConfig: generation_config,
        }),
      })

      const decoded = await gemini_res.json()
      if (gemini_res.ok) {
        const text = String(decoded?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim()
        if (text) {
          reply_text = text
          used_model = current_model
          break
        }
        last_error = 'Gemini API returned an empty response'
        continue
      }

      last_error = `Gemini API error: ${decoded?.error?.message || `HTTP ${gemini_res.status}`}`
      if (gemini_res.status !== 429 && gemini_res.status !== 503) {
        break
      }
    }

    if (!reply_text) {
      return send_error(res, 500, last_error)
    }

    await sql`
      INSERT INTO chat_messages (session_id, sender, content, model_used)
      VALUES (${session_id}, 'ai', ${reply_text}, ${used_model})
    `

    return send_json(res, 200, {
      status: 'success',
      session_id,
      reply: reply_text,
    })
  } catch (err) {
    console.error('[ERROR] chat.js failed:', err)
    if (wants_stream && res.headersSent) {
      write_sse(res, { type: 'error', message: err.message || 'Internal server error' })
      res.end()
      return
    }
    return send_error(res, 500, err.message || 'Internal server error')
  }
}
