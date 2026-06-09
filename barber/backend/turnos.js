const express   = require('express');
const router    = express.Router();
const { body, query, param, validationResult } = require('express-validator');
const db        = require('../db');

// ─── Helpers ────────────────────────────────────────────────

function validationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(422).json({ errors: errors.array() });
    return true;
  }
  return false;
}

// Genera slots de tiempo entre hora_inicio y hora_fin cada duracion_minutos
function generarSlots(horaInicio, horaFin, duracionMin) {
  const slots = [];
  const [hI, mI] = horaInicio.split(':').map(Number);
  const [hF, mF] = horaFin.split(':').map(Number);
  let minutos = hI * 60 + mI;
  const fin   = hF * 60 + mF;

  while (minutos + duracionMin <= fin) {
    const h  = String(Math.floor(minutos / 60)).padStart(2, '0');
    const m  = String(minutos % 60).padStart(2, '0');
    const h2 = String(Math.floor((minutos + duracionMin) / 60)).padStart(2, '0');
    const m2 = String((minutos + duracionMin) % 60).padStart(2, '0');
    slots.push({ inicio: `${h}:${m}`, fin: `${h2}:${m2}` });
    minutos += duracionMin;
  }
  return slots;
}

// ─── Rutas ──────────────────────────────────────────────────

/**
 * GET /api/turnos/disponibles
 * Devuelve los horarios libres para un barbero en una fecha dada.
 *
 * Query params:
 *   barbero_id  (requerido)
 *   local_id    (requerido)
 *   fecha       (requerido, formato YYYY-MM-DD)
 */
router.get(
  '/disponibles',
  [
    query('barbero_id').isInt({ min: 1 }).withMessage('barbero_id inválido'),
    query('local_id').isInt({ min: 1 }).withMessage('local_id inválido'),
    query('fecha').isDate().withMessage('fecha inválida (usar YYYY-MM-DD)'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    try {
      const { barbero_id, local_id, fecha } = req.query;

      // Día de la semana de la fecha solicitada (0=Dom … 6=Sab)
      const diaSemana = new Date(fecha + 'T00:00:00').getDay();

      // Verificar que ese día tiene horario habilitado en el local
      const [horarios] = await db.query(
        `SELECT hora_inicio, hora_fin, duracion_minutos
         FROM horarios
         WHERE local_id = ? AND dia_semana = ? AND activo = 1
         LIMIT 1`,
        [local_id, diaSemana]
      );

      if (horarios.length === 0) {
        return res.json({ disponibles: [], mensaje: 'El local no abre ese día' });
      }

      const { hora_inicio, hora_fin, duracion_minutos } = horarios[0];

      // Todos los slots posibles del día
      const todosLosSlots = generarSlots(
        hora_inicio.slice(0, 5),
        hora_fin.slice(0, 5),
        duracion_minutos
      );

      // Turnos ya reservados del barbero en esa fecha
      const [ocupados] = await db.query(
        `SELECT hora_inicio
         FROM turnos
         WHERE barbero_id = ? AND fecha = ? AND estado NOT IN ('cancelado')`,
        [barbero_id, fecha]
      );

      const horasOcupadas = new Set(
        ocupados.map(t => t.hora_inicio.slice(0, 5))
      );

      const disponibles = todosLosSlots.filter(
        s => !horasOcupadas.has(s.inicio)
      );

      res.json({ disponibles });
    } catch (err) { next(err); }
  }
);

/**
 * POST /api/turnos
 * Crea un nuevo turno.
 *
 * Body JSON:
 *   nombre_cliente  string  requerido
 *   telefono        string  requerido
 *   email           string  opcional
 *   barbero_id      int     requerido
 *   local_id        int     requerido
 *   fecha           string  YYYY-MM-DD
 *   hora_inicio     string  HH:MM
 */
router.post(
  '/',
  [
    body('nombre_cliente').trim().notEmpty().withMessage('El nombre es requerido'),
    body('telefono').trim().notEmpty().withMessage('El teléfono es requerido'),
    body('email').optional({ nullable: true }).isEmail().withMessage('Email inválido'),
    body('barbero_id').isInt({ min: 1 }).withMessage('barbero_id inválido'),
    body('local_id').isInt({ min: 1 }).withMessage('local_id inválido'),
    body('fecha').isDate().withMessage('Fecha inválida (YYYY-MM-DD)'),
    body('hora_inicio').matches(/^\d{2}:\d{2}$/).withMessage('hora_inicio inválida (HH:MM)'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const { nombre_cliente, telefono, email, barbero_id, local_id, fecha, hora_inicio } = req.body;
      const diaSemana = new Date(fecha + 'T00:00:00').getDay();

      // 1. Verificar horario habilitado
      const [[horario]] = await conn.query(
        `SELECT hora_inicio, hora_fin, duracion_minutos
         FROM horarios
         WHERE local_id = ? AND dia_semana = ? AND activo = 1
         LIMIT 1`,
        [local_id, diaSemana]
      );

      if (!horario) {
        await conn.rollback();
        return res.status(400).json({ error: 'El local no tiene horario habilitado para ese día' });
      }

      // 2. Calcular hora_fin del turno
      const [hh, mm] = hora_inicio.split(':').map(Number);
      const finMin  = hh * 60 + mm + horario.duracion_minutos;
      const hora_fin = `${String(Math.floor(finMin / 60)).padStart(2, '0')}:${String(finMin % 60).padStart(2, '0')}`;

      // Verificar que hora_fin no supera el cierre
      const [hfC, mfC] = horario.hora_fin.slice(0, 5).split(':').map(Number);
      if (finMin > hfC * 60 + mfC) {
        await conn.rollback();
        return res.status(400).json({ error: 'El turno solicitado supera el horario de cierre' });
      }

      // 3. Verificar que el slot esté libre (bloqueo a nivel DB con FOR UPDATE)
      const [[ocupado]] = await conn.query(
        `SELECT id FROM turnos
         WHERE barbero_id = ? AND fecha = ? AND hora_inicio = ?
           AND estado NOT IN ('cancelado')
         FOR UPDATE`,
        [barbero_id, fecha, hora_inicio]
      );

      if (ocupado) {
        await conn.rollback();
        return res.status(409).json({ error: 'Ese horario ya fue reservado, elegí otro' });
      }

      // 4. Upsert cliente (si ya existe por teléfono, lo reutiliza)
      await conn.query(
        `INSERT INTO clientes (nombre, telefono, email)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), email = VALUES(email)`,
        [nombre_cliente, telefono, email || null]
      );

      const [[cliente]] = await conn.query(
        'SELECT id FROM clientes WHERE telefono = ?',
        [telefono]
      );

      // 5. Insertar turno
      const [result] = await conn.query(
        `INSERT INTO turnos (cliente_id, barbero_id, local_id, fecha, hora_inicio, hora_fin)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [cliente.id, barbero_id, local_id, fecha, hora_inicio, hora_fin]
      );

      await conn.commit();

      res.status(201).json({
        mensaje: '¡Turno reservado con éxito!',
        turno: {
          id:          result.insertId,
          fecha,
          hora_inicio,
          hora_fin,
          estado:      'pendiente',
        },
      });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

/**
 * GET /api/turnos/:id
 * Consulta un turno por ID (útil para confirmación).
 */
router.get(
  '/:id',
  [param('id').isInt({ min: 1 })],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;
    try {
      const [[turno]] = await db.query(
        `SELECT t.id, t.fecha, t.hora_inicio, t.hora_fin, t.estado,
                c.nombre AS cliente, c.telefono,
                b.nombre AS barbero,
                l.nombre AS local
         FROM turnos t
         JOIN clientes c ON c.id = t.cliente_id
         JOIN barberos b ON b.id = t.barbero_id
         JOIN locales  l ON l.id = t.local_id
         WHERE t.id = ?`,
        [req.params.id]
      );

      if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });
      res.json(turno);
    } catch (err) { next(err); }
  }
);

/**
 * PATCH /api/turnos/:id/cancelar
 * Cancela un turno existente.
 */
router.patch(
  '/:id/cancelar',
  [param('id').isInt({ min: 1 })],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;
    try {
      const [result] = await db.query(
        `UPDATE turnos SET estado = 'cancelado'
         WHERE id = ? AND estado NOT IN ('cancelado', 'completado')`,
        [req.params.id]
      );

      if (result.affectedRows === 0) {
        return res.status(400).json({ error: 'No se puede cancelar ese turno' });
      }

      res.json({ mensaje: 'Turno cancelado correctamente' });
    } catch (err) { next(err); }
  }
);

/**
 * GET /api/turnos/barbero/:barbero_id?fecha=YYYY-MM-DD
 * Lista los turnos de un barbero en una fecha (vista para el equipo).
 */
router.get(
  '/barbero/:barbero_id',
  [
    param('barbero_id').isInt({ min: 1 }),
    query('fecha').isDate().withMessage('fecha inválida'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;
    try {
      const [turnos] = await db.query(
        `SELECT t.id, t.hora_inicio, t.hora_fin, t.estado,
                c.nombre AS cliente, c.telefono,
                l.nombre AS local
         FROM turnos t
         JOIN clientes c ON c.id = t.cliente_id
         JOIN locales  l ON l.id = t.local_id
         WHERE t.barbero_id = ? AND t.fecha = ?
           AND t.estado NOT IN ('cancelado')
         ORDER BY t.hora_inicio`,
        [req.params.barbero_id, req.query.fecha]
      );
      res.json(turnos);
    } catch (err) { next(err); }
  }
);

module.exports = router;
