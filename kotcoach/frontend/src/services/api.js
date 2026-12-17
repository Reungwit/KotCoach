const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

/**
 * Execute a JSON HTTP request against the KotCoach PHP API.
 *
 * @param {string} endpoint - Relative PHP endpoint filename (e.g., 'chat.php').
 * @param {RequestInit} [options={}] - Fetch options (method, headers, body).
 * @returns {Promise<Record<string, any>>} Parsed JSON response body.
 * @throws {Error} When network request fails or server returns a non-OK status.
 */
async function request_json(endpoint, options = {}) {
  const url = `${API_BASE_URL}/${endpoint}`
  console.info(`[${new Date().toISOString()}] [INFO] request_json started:`, {
    endpoint,
    method: options.method || 'GET',
  })

  const token = localStorage.getItem('kotcoach_token') || ''
  const auth_headers = token ? { Authorization: `Bearer ${token}` } : {}

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...auth_headers,
      ...(options.headers || {}),
    },
  })

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok || (data && data.status === 'error')) {
    if (response.status === 401 && endpoint !== 'login' && !options.headers?.['X-Admin-Passcode']) {
      localStorage.removeItem('kotcoach_token')
    }
    const message = (data && data.message) || `เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ (HTTP ${response.status})`
    console.error(`[${new Date().toISOString()}] [ERROR] request_json failed:`, {
      endpoint,
      status: response.status,
      message,
    })
    throw new Error(message)
  }

  console.info(`[${new Date().toISOString()}] [INFO] request_json completed:`, { endpoint })
  return data
}

/**
 * Authenticate a student using email and password via login.php.
 *
 * @param {{ email: string, password: string }} payload - Student credentials.
 * @returns {Promise<Record<string, any>>} Login response containing student profile.
 */
export async function loginStudent({ email, password }) {
  console.info(`[${new Date().toISOString()}] [INFO] loginStudent started:`, { email })
  const result = await request_json('login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  console.info(`[${new Date().toISOString()}] [INFO] loginStudent completed`)
  return result
}

/**
 * Register a new student account via register.php.
 *
 * @param {{
 *   student_code: string,
 *   full_name: string,
 *   email: string,
 *   password: string,
 *   year_level: string,
 *   learning_focus?: string
 * }} payload - Registration payload.
 * @returns {Promise<Record<string, any>>} Created student profile.
 */
export async function registerStudent(payload) {
  console.info(`[${new Date().toISOString()}] [INFO] registerStudent started:`, {
    student_code: payload.student_code,
    email: payload.email,
  })
  const result = await request_json('register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  console.info(`[${new Date().toISOString()}] [INFO] registerStudent completed`)
  return result
}

/**
 * Fetch the latest student profile from profile.php.
 *
 * @param {number} student_id - Student ID.
 * @returns {Promise<{ status: string, student: Record<string, any> }>} Student profile.
 */
export async function fetchStudentProfile(student_id) {
  console.info(`[${new Date().toISOString()}] [INFO] fetchStudentProfile started:`, { student_id })
  const params = new URLSearchParams({ student_id: String(student_id) })
  const result = await request_json(`profile?${params.toString()}`, {
    method: 'GET',
  })
  console.info(`[${new Date().toISOString()}] [INFO] fetchStudentProfile completed`)
  return result
}

/**
 * Update editable student profile fields via POST profile.php.
 *
 * @param {{
 *   student_id: number,
 *   full_name: string,
 *   year_level: string,
 *   learning_focus?: string
 * }} payload - Updated profile fields.
 * @returns {Promise<{ status: string, student: Record<string, any> }>} Updated profile.
 */
export async function updateStudentProfile(payload) {
  console.info(`[${new Date().toISOString()}] [INFO] updateStudentProfile started:`, {
    student_id: payload.student_id,
  })
  const result = await request_json('profile', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  console.info(`[${new Date().toISOString()}] [INFO] updateStudentProfile completed`)
  return result
}

/**
 * Send an initial code+error submission or follow-up message to KotCoach AI via chat.php.
 *
 * @param {{
 *   student_id: number,
 *   session_id?: number | null,
 *   activity_name?: string,
 *   initial_code?: string,
 *   initial_error?: string,
 *   message: string
 * }} payload - Chat request payload.
 * @returns {Promise<{ status: string, session_id: number, reply: string }>} AI reply and session ID.
 */
export async function sendChatMessage(payload) {
  console.info(`[${new Date().toISOString()}] [INFO] sendChatMessage started:`, {
    student_id: payload.student_id,
    session_id: payload.session_id ?? null,
  })
  const result = await request_json('chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  console.info(`[${new Date().toISOString()}] [INFO] sendChatMessage completed:`, {
    session_id: result.session_id,
  })
  return result
}

/**
 * Send a chat message (with optional attachment) and receive realtime SSE chunks from Gemini.
 *
 * @param {Record<string, any>} payload - Chat request payload.
 * @param {{ onSession?: (info: { session_id: number, activity_name?: string }) => void, onChunk?: (text: string) => void }} callbacks
 * @returns {Promise<{ session_id: number | null, reply: string }>}
 */
export async function sendChatMessageStream(payload, { onSession, onChunk } = {}) {
  const url = `${API_BASE_URL}/chat`
  const personal_key = payload?.student_id
    ? (localStorage.getItem(`kotcoach_gemini_key_${payload.student_id}`) || '').trim()
    : ''
  const token = localStorage.getItem('kotcoach_token') || ''
  const headers = { 'Content-Type': 'application/json' }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  if (personal_key) {
    headers['X-Gemini-Api-Key'] = personal_key
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...payload, stream: true }),
  })

  if (!response.ok) {
    let err_msg = `เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ (HTTP ${response.status})`
    try {
      const err_json = await response.json()
      err_msg = err_json.message || err_msg
    } catch {
      // ignore
    }
    throw new Error(err_msg)
  }

  const content_type = response.headers.get('content-type') || ''
  if (!content_type.includes('text/event-stream') || !response.body) {
    const json = await response.json()
    if (json.status === 'error') throw new Error(json.message || 'Chat failed')
    if (onSession && json.session_id) onSession({ session_id: json.session_id })
    if (onChunk && json.reply) onChunk(json.reply)
    return { session_id: json.session_id, reply: json.reply }
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let resolved_session_id = payload.session_id ?? null
  let full_reply = ''

  const process_line = (line) => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) return
    const json_str = trimmed.slice(5).trim()
    if (!json_str) return

    const event = JSON.parse(json_str)
    if (event.type === 'session') {
      resolved_session_id = event.session_id
      if (onSession) onSession(event)
    } else if (event.type === 'chunk' && event.text) {
      full_reply += event.text
      if (onChunk) onChunk(event.text)
    } else if (event.type === 'error') {
      throw new Error(event.message || 'Gemini API error')
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      if (buffer.trim()) {
        buffer.split('\n').forEach(process_line)
      }
      break
    }
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    lines.forEach(process_line)
  }

  return { session_id: resolved_session_id, reply: full_reply }
}

/**
 * Fetch all chat sessions belonging to a student.
 *
 * @param {number} student_id - Student ID.
 * @returns {Promise<{ status: string, sessions: Array<Record<string, any>> }>}
 */
export async function fetchStudentSessions(student_id) {
  const params = new URLSearchParams({ student_id: String(student_id) })
  return request_json(`sessions?${params.toString()}`, { method: 'GET' })
}

/**
 * Fetch messages and metadata for a specific chat session.
 *
 * @param {number} student_id - Student ID.
 * @param {number} session_id - Session ID.
 * @returns {Promise<{ status: string, session: Record<string, any>, messages: Array<Record<string, any>> }>}
 */
export async function fetchSessionMessages(student_id, session_id) {
  const params = new URLSearchParams({
    student_id: String(student_id),
    session_id: String(session_id),
  })
  return request_json(`sessions?${params.toString()}`, { method: 'GET' })
}

/**
 * Mark an active chat session as solved.
 *
 * @param {number} session_id
 * @returns {Promise<{ status: string, session_id: number, is_solved: boolean }>}
 */
export async function markSessionSolved(session_id) {
  return request_json('chat', {
    method: 'POST',
    body: JSON.stringify({ action: 'mark_solved', session_id }),
  })
}

/**
 * Rename an existing chat session.
 *
 * @param {number} student_id
 * @param {number} session_id
 * @param {string} activity_name
 * @returns {Promise<{ status: string, session: Record<string, any> }>}
 */
export async function renameChatSession(student_id, session_id, activity_name) {
  return request_json('sessions', {
    method: 'PATCH',
    body: JSON.stringify({ student_id, session_id, activity_name }),
  })
}

/**
 * Delete a chat session permanently.
 *
 * @param {number} student_id
 * @param {number} session_id
 * @returns {Promise<{ status: string, deleted_id: number }>}
 */
export async function deleteChatSession(student_id, session_id) {
  const params = new URLSearchParams({
    student_id: String(student_id),
    session_id: String(session_id),
  })
  return request_json(`sessions?${params.toString()}`, { method: 'DELETE' })
}

/**
 * Submit a student's Debugging Log reflection via POST logs.php.
 *
 * @param {{
 *   student_id: number,
 *   session_id?: number | null,
 *   activity_name: string,
 *   error_message: string,
 *   root_cause_self: string,
 *   solution_used: string,
 *   new_learning: string
 * }} payload - Debugging log reflection fields.
 * @returns {Promise<{ status: string, id: number }>} Inserted log ID.
 */
export async function submitDebuggingLog(payload) {
  console.info(`[${new Date().toISOString()}] [INFO] submitDebuggingLog started:`, {
    student_id: payload.student_id,
  })
  const result = await request_json('logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  console.info(`[${new Date().toISOString()}] [INFO] submitDebuggingLog completed:`, {
    id: result.id,
  })
  return result
}

/**
 * Fetch all debugging logs belonging to a specific student.
 *
 * @param {number} student_id - Student ID.
 * @returns {Promise<{ status: string, data: Array<Record<string, any>> }>} Student's debugging logs.
 */
export async function fetchStudentLogs(student_id) {
  console.info(`[${new Date().toISOString()}] [INFO] fetchStudentLogs started:`, { student_id })
  const params = new URLSearchParams({ student_id: String(student_id) })
  const result = await request_json(`logs?${params.toString()}`, {
    method: 'GET',
  })
  console.info(`[${new Date().toISOString()}] [INFO] fetchStudentLogs completed:`, {
    count: Array.isArray(result.data) ? result.data.length : 0,
  })
  return result
}

/**
 * Fetch debugging logs or chat history for the admin dashboard via GET logs.php.
 *
 * @param {'logs' | 'chats'} type - Record type to query.
 * @param {string} passcode - Admin passcode sent in X-Admin-Passcode header.
 * @returns {Promise<{ status: string, data: Array<Record<string, any>> }>} Joined records.
 */
export async function fetchAdminRecords(type, passcode) {
  console.info(`[${new Date().toISOString()}] [INFO] fetchAdminRecords started:`, { type })
  const params = new URLSearchParams({ type })
  const result = await request_json(`logs?${params.toString()}`, {
    method: 'GET',
    headers: {
      'X-Admin-Passcode': passcode,
    },
  })
  console.info(`[${new Date().toISOString()}] [INFO] fetchAdminRecords completed:`, {
    type,
    count: Array.isArray(result.data) ? result.data.length : 0,
  })
  return result
}

/**
 * Build the direct download URL for exporting CSV data via export_csv.php.
 *
 * @param {'logs' | 'chats'} type - Export dataset type.
 * @param {string} passcode - Admin passcode for authorization.
 * @returns {string} Fully qualified CSV export URL.
 */
export function getExportCsvUrl(type, passcode, filters = {}) {
  const params = new URLSearchParams({ type, passcode })
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      params.set(k, String(v).trim())
    }
  })
  return `${API_BASE_URL}/export_csv?${params.toString()}`
}

/**
 * Fetch admin research analytics (error distribution, weekly trends, struggling sessions).
 *
 * @param {string} passcode
 * @param {Record<string, string>} [filters={}]
 * @returns {Promise<Record<string, any>>}
 */
export async function fetchAdminAnalytics(passcode, filters = {}) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      params.set(k, String(v).trim())
    }
  })
  const qs = params.toString()
  return request_json(`admin_analytics${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: { 'X-Admin-Passcode': passcode },
  })
}

/**
 * Fetch full chronological chat transcript for a specific session (Admin).
 *
 * @param {string} passcode
 * @param {number} session_id
 * @returns {Promise<{ status: string, session: Record<string, any>, messages: Array<Record<string, any>> }>}
 */
export async function fetchAdminTranscript(passcode, session_id) {
  const params = new URLSearchParams({ session_id: String(session_id) })
  return request_json(`admin_transcript?${params.toString()}`, {
    method: 'GET',
    headers: { 'X-Admin-Passcode': passcode },
  })
}

/**
 * Fetch global active_topic setting (Public).
 *
 * @returns {Promise<{ status: string, active_topic: string }>}
 */
export async function fetchActiveTopic() {
  return request_json('settings', { method: 'GET' })
}

/**
 * Update global active_topic setting (Admin).
 *
 * @param {string} passcode
 * @param {string} active_topic
 * @returns {Promise<{ status: string, active_topic: string }>}
 */
export async function updateActiveTopic(passcode, active_topic) {
  return request_json('settings', {
    method: 'POST',
    headers: { 'X-Admin-Passcode': passcode },
    body: JSON.stringify({ active_topic }),
  })
}

/**
 * Delete a test session or debugging log (Admin).
 *
 * @param {string} passcode
 * @param {{ session_id?: number, log_id?: number }} target
 * @returns {Promise<Record<string, any>>}
 */
export async function deleteAdminRecord(passcode, target) {
  const params = new URLSearchParams()
  if (target.session_id) params.set('session_id', String(target.session_id))
  if (target.log_id) params.set('log_id', String(target.log_id))
  return request_json(`admin_analytics?${params.toString()}`, {
    method: 'DELETE',
    headers: { 'X-Admin-Passcode': passcode },
  })
}

/**
 * Fetch all registered students with usage stats (Admin).
 *
 * @param {string} passcode
 * @returns {Promise<{ status: string, students: Array<Record<string, any>> }>}
 */
export async function fetchAdminStudents(passcode) {
  return request_json('admin_students', {
    method: 'GET',
    headers: { 'X-Admin-Passcode': passcode },
  })
}

/**
 * Reset a student's password or update their points (Admin).
 *
 * @param {string} passcode
 * @param {{ student_id: number, new_password?: string, points?: number }} payload
 * @returns {Promise<Record<string, any>>}
 */
export async function updateAdminStudent(passcode, payload) {
  return request_json('admin_students', {
    method: 'PATCH',
    headers: { 'X-Admin-Passcode': passcode },
    body: JSON.stringify(payload),
  })
}
