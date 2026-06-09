# Joseph's Hair Studio — Backend API

API REST en Node.js + Express + MySQL para el sistema de turnos.

---

## Requisitos

- Node.js 18+
- MySQL 8+ o MariaDB 10.5+

---

## Instalación

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Editá .env con tus datos de MySQL

# 3. Crear la base de datos y tablas
mysql -u root -p < schema.sql

# 4. Iniciar el servidor
npm run dev        # desarrollo (con hot-reload)
npm start          # producción
```

---

## Endpoints

### Locales
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/locales` | Lista los dos locales |

### Barberos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/barberos` | Todos los barberos |
| GET | `/api/barberos?local_id=1` | Barberos de un local específico |

### Turnos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/turnos/disponibles?barbero_id=1&local_id=1&fecha=2025-07-10` | Horarios libres |
| POST | `/api/turnos` | Crear un turno nuevo |
| GET | `/api/turnos/:id` | Ver un turno |
| PATCH | `/api/turnos/:id/cancelar` | Cancelar un turno |
| GET | `/api/turnos/barbero/:id?fecha=2025-07-10` | Agenda del barbero |

---

## Ejemplo: reservar un turno

```bash
curl -X POST http://localhost:3000/api/turnos \
  -H "Content-Type: application/json" \
  -d '{
    "nombre_cliente": "Juan Pérez",
    "telefono": "3413001234",
    "email": "juan@email.com",
    "barbero_id": 1,
    "local_id": 1,
    "fecha": "2025-07-10",
    "hora_inicio": "10:00"
  }'
```

Respuesta:
```json
{
  "mensaje": "¡Turno reservado con éxito!",
  "turno": {
    "id": 42,
    "fecha": "2025-07-10",
    "hora_inicio": "10:00",
    "hora_fin": "10:45",
    "estado": "pendiente"
  }
}
```

---

## Estructura de archivos

```
josephs-backend/
├── schema.sql          ← Base de datos completa
├── package.json
├── .env.example        ← Copiá a .env y completá
└── src/
    ├── server.js       ← Entrada principal
    ├── db.js           ← Pool de conexiones MySQL
    └── routes/
        ├── locales.js
        ├── barberos.js
        └── turnos.js   ← Lógica principal de reservas
```
