-- KotCoach Database Schema for Neon Postgres (PostgreSQL)

-- 1. Students
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  student_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  year_level VARCHAR(50) NOT NULL DEFAULT 'ปวช.2',
  points INTEGER NOT NULL DEFAULT 0,
  learning_focus TEXT NULL,
  last_login_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Chat Sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  activity_name VARCHAR(255) NOT NULL,
  initial_code TEXT NOT NULL,
  initial_error TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_student_id ON chat_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_created_at ON chat_sessions(created_at);

-- 3. Chat Messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  sender VARCHAR(10) NOT NULL CHECK (sender IN ('user', 'ai')),
  content TEXT NOT NULL,
  model_used VARCHAR(50) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created ON chat_messages(session_id, created_at);

-- 4. Debugging Logs
CREATE TABLE IF NOT EXISTS debugging_logs (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  session_id INTEGER NULL REFERENCES chat_sessions(id) ON DELETE SET NULL,
  activity_name VARCHAR(255) NOT NULL,
  error_message TEXT NOT NULL,
  root_cause_self TEXT NOT NULL,
  solution_used TEXT NOT NULL,
  new_learning TEXT NOT NULL,
  image_data TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_debugging_logs_student_id ON debugging_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_debugging_logs_session_id ON debugging_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_debugging_logs_created_at ON debugging_logs(created_at);
