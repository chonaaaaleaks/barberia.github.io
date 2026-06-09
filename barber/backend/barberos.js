const express = require('express');
const router  = express.Router();
const db      = require('../db');

// GET /api/barberos?local_id=1
// Devuelve barberos activos, opcionalmente filtrados por local
router.get('/', async (req, res, next) => {
  try {
    const { local_id } = req.query;

    let sql, params;

    if (local_id) {
      sql = `
        SELECT b.id, b.nombre
        FROM barberos b
        INNER JOIN barbero_local bl ON bl.barbero_id = b.id
        WHERE b.activo = 1
          AND bl.local_id = ?
        ORDER BY b.nombre
      `;
      params = [local_id];
    } else {
      sql    = 'SELECT id, nombre FROM barberos WHERE activo = 1 ORDER BY nombre';
      params = [];
    }

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) { next(err); }
});

module.exports = router;
