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

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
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
export function getExportCsvUrl(type, passcode) {
  const params = new URLSearchParams({ type, passcode })
  return `${API_BASE_URL}/export_csv?${params.toString()}`
}
