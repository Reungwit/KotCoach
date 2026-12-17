-- KotCoach Classroom Research Analytics Migration (v2)

ALTER TABLE chat_sessions
  ADD COLUMN IF NOT EXISTS error_type VARCHAR(100) DEFAULT 'Other',
  ADD COLUMN IF NOT EXISTS is_solved BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS turn_count INTEGER DEFAULT 0;

ALTER TABLE debugging_logs
  ADD COLUMN IF NOT EXISTS confidence_rating SMALLINT DEFAULT 3
  CHECK (confidence_rating BETWEEN 1 AND 5);
