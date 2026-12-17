-- KotCoach Admin & Settings Migration (v3)

CREATE TABLE IF NOT EXISTS app_settings (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (key, value)
VALUES ('active_topic', 'การสร้างตัวแปรและชนิดข้อมูล (Kotlin)')
ON CONFLICT (key) DO NOTHING;
