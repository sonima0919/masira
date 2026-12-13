CREATE TABLE book_recordings (
 user_id TEXT NOT NULL,
 exercise_key TEXT NOT NULL,
 book_page INTEGER NOT NULL,
 object_key TEXT NOT NULL,
 mime_type TEXT NOT NULL,
 size INTEGER NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY (user_id, exercise_key),
 FOREIGN KEY (user_id) REFERENCES user_workspaces(user_id) ON DELETE CASCADE
);
CREATE INDEX book_recordings_owner_page ON book_recordings(user_id, book_page);
