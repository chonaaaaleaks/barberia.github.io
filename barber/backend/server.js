require('dotenv').config();
const express = require('express');
const cors    = require('cors');

const localesRouter  = require('./routes/locales');
const barberosRouter = require('./routes/barberos');
const turnosRouter   = require('./routes/turnos');

const app  = express();
const PORT = process.env.PORT || 3000;

// ---- Middlewares ----
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

// ---- Rutas ----
app.use('/api/locales',  localesRouter);
app.use('/api/barberos', barberosRouter);
app.use('/api/turnos',   turnosRouter);

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// 404
app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Error handler global
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
  console.log(`🚀 API corriendo en http://localhost:${PORT}`);
});
