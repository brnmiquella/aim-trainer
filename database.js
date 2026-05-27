const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const db = new DatabaseSync(path.join(__dirname, 'scores.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS scores (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname   TEXT NOT NULL,
    mode       TEXT NOT NULL CHECK(mode IN ('precision','reflex','moving')),
    score      INTEGER NOT NULL,
    accuracy   INTEGER NOT NULL,
    created_at TEXT DEFAULT (date('now'))
  )
`);

module.exports = db;
