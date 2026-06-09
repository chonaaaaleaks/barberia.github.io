const express = require('express');
const router  = express.Router();
const db      = require('../db');

// GET /api/locales
// Devuelve todos los locales activos
router.get('/', async (_req, res, next) => {
  try {
    const [rows] = await db.query(
      'SELECT id, nombre, direccion FROM locales WHERE activo = 1 ORDER BY id'
    );
    res.json(rows);
  } catch (err) { next(err); }
});

module.exports = router;
