CREATE TABLE practice_recordings (
 attempt_id TEXT NOT NULL REFERENCES practice_attempts(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL,section_id TEXT NOT NULL,question_id TEXT NOT NULL,
 object_key TEXT NOT NULL,mime_type TEXT NOT NULL,size INTEGER NOT NULL,updated_at TEXT NOT NULL,
 PRIMARY KEY(attempt_id,section_id,question_id)
);
CREATE INDEX practice_recordings_owner ON practice_recordings(user_id,attempt_id);
