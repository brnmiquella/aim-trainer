const express = require('express');
const router = express.Router();
const db = require('../database');

const VALID_MODES = ['precision', 'reflex', 'moving'];

router.post('/', (req, res) => {
  const { nickname, mode, score, accuracy } = req.body;

  if (!nickname || !mode || score === undefined || accuracy === undefined) {
    return res.status(400).json({ error: 'Campos obrigatórios: nickname, mode, score, accuracy' });
  }
  if (!VALID_MODES.includes(mode)) {
    return res.status(400).json({ error: 'Modo inválido. Use: precision, reflex ou moving' });
  }
  if (typeof score !== 'number' || typeof accuracy !== 'number') {
    return res.status(400).json({ error: 'score e accuracy devem ser números' });
  }
  if (nickname.length > 20) {
    return res.status(400).json({ error: 'Apelido deve ter no máximo 20 caracteres' });
  }

  const stmt = db.prepare(
    'INSERT INTO scores (nickname, mode, score, accuracy) VALUES (?, ?, ?, ?)'
  );
  stmt.run(nickname.trim(), mode, Math.round(score), Math.round(accuracy));

  res.json({ success: true });
});

router.get('/:mode', (req, res) => {
  const { mode } = req.params;

  if (!VALID_MODES.includes(mode)) {
    return res.status(400).json({ error: 'Modo inválido. Use: precision, reflex ou moving' });
  }

  const rows = db.prepare(
    `SELECT nickname, score, accuracy, created_at
     FROM scores
     WHERE mode = ?
     ORDER BY score DESC, accuracy DESC
     LIMIT 10`
  ).all(mode);

  res.json(rows);
});

module.exports = router;
