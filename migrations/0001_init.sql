-- Formel-Lingo: Benutzer, Sitzungen, Kurse → Pfade → Übungen, Fortschritt

CREATE TABLE users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  username    TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pw_hash     TEXT NOT NULL,            -- pbkdf2$<iterationen>$<salt>$<hash>
  role        TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,         -- SHA-256 des Cookie-Tokens
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL          -- ms seit Epoch
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE courses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  position    INTEGER NOT NULL DEFAULT 0,
  published   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE units (                    -- «Pfad» innerhalb eines Kurses
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  symbol      TEXT NOT NULL DEFAULT '', -- LaTeX
  position    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_units_course ON units(course_id);

CREATE TABLE exercises (                -- ein Gesetz / eine Formel
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  unit_id      INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL DEFAULT 0,
  name         TEXT NOT NULL,
  lhs          TEXT NOT NULL,           -- LaTeX, linke Seite
  op           TEXT NOT NULL DEFAULT '=',
  rhs          TEXT NOT NULL,           -- LaTeX, richtige rechte Seite
  distractors  TEXT NOT NULL,           -- JSON-Array mit 2–3 falschen rechten Seiten (LaTeX)
  tip          TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_exercises_unit ON exercises(unit_id);

CREATE TABLE progress (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id  INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  box          INTEGER NOT NULL DEFAULT 0 CHECK (box BETWEEN 0 AND 5),
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (user_id, exercise_id)
);

CREATE TABLE user_stats (
  user_id   INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  xp        INTEGER NOT NULL DEFAULT 0,
  streak    INTEGER NOT NULL DEFAULT 0,
  last_day  TEXT NOT NULL DEFAULT '',   -- letzter Tag mit bestandener Lektion (YYYY-MM-DD)
  day       TEXT NOT NULL DEFAULT '',   -- Tag, auf den sich dxp bezieht
  dxp       INTEGER NOT NULL DEFAULT 0  -- XP des Tages
);
