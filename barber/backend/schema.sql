-- ============================================================
--  Joseph's Hair Studio — Esquema de base de datos
--  Motor: MySQL 8+ / MariaDB 10.5+
-- ============================================================

CREATE DATABASE IF NOT EXISTS josephs_hairstudio
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE josephs_hairstudio;

-- ------------------------------------------------------------
-- LOCALES
-- Dos sucursales de la barbería
-- ------------------------------------------------------------
CREATE TABLE locales (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(100) NOT NULL,
  direccion   VARCHAR(200) NOT NULL,
  activo      TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO locales (nombre, direccion) VALUES
  ('Santa Fe',  'Avenida Santa Fe 1607, Funes'),
  ('Yrigoyen',  'Hipólito Yrigoyen 2880, Funes');


-- ------------------------------------------------------------
-- BARBEROS
-- Cada barbero pertenece a uno o más locales (tabla pivot)
-- ------------------------------------------------------------
CREATE TABLE barberos (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(100) NOT NULL,
  activo      TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO barberos (nombre) VALUES
  ('Martín'),
  ('Santi'),
  ('Franco'),
  ('Stefano'),
  ('Pedro');

-- Qué barberos trabajan en qué local
CREATE TABLE barbero_local (
  barbero_id  INT UNSIGNED NOT NULL,
  local_id    INT UNSIGNED NOT NULL,
  PRIMARY KEY (barbero_id, local_id),
  FOREIGN KEY (barbero_id) REFERENCES barberos(id) ON DELETE CASCADE,
  FOREIGN KEY (local_id)   REFERENCES locales(id)  ON DELETE CASCADE
);

-- Por defecto todos trabajan en ambos locales (ajustá según la realidad)
INSERT INTO barbero_local (barbero_id, local_id) VALUES
  (1,1),(1,2),
  (2,1),(2,2),
  (3,1),(3,2),
  (4,1),(4,2),
  (5,1),(5,2);


-- ------------------------------------------------------------
-- HORARIOS
-- Franjas horarias habilitadas por día de semana para cada local
-- dia_semana: 0=Domingo … 6=Sábado (igual que JS Date.getDay())
-- duracion_minutos: duración de cada turno
-- ------------------------------------------------------------
CREATE TABLE horarios (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  local_id            INT UNSIGNED NOT NULL,
  dia_semana          TINYINT UNSIGNED NOT NULL COMMENT '0=Dom 1=Lun 2=Mar 3=Mie 4=Jue 5=Vie 6=Sab',
  hora_inicio         TIME NOT NULL,
  hora_fin            TIME NOT NULL,
  duracion_minutos    INT UNSIGNED NOT NULL DEFAULT 45,
  activo              TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (local_id) REFERENCES locales(id) ON DELETE CASCADE,
  CONSTRAINT chk_horas CHECK (hora_fin > hora_inicio)
);

-- Local 1 — Santa Fe 1607
INSERT INTO horarios (local_id, dia_semana, hora_inicio, hora_fin) VALUES
  (1, 1, '14:15', '20:30'),  -- Lunes tarde
  (1, 2, '09:00', '20:30'),  -- Martes
  (1, 3, '09:00', '20:30'),  -- Miércoles
  (1, 4, '09:00', '20:30'),  -- Jueves
  (1, 5, '09:00', '20:30'),  -- Viernes
  (1, 6, '09:00', '20:30');  -- Sábado

-- Local 2 — Yrigoyen 2880 (mismos horarios)
INSERT INTO horarios (local_id, dia_semana, hora_inicio, hora_fin) VALUES
  (2, 1, '14:15', '20:30'),
  (2, 2, '09:00', '20:30'),
  (2, 3, '09:00', '20:30'),
  (2, 4, '09:00', '20:30'),
  (2, 5, '09:00', '20:30'),
  (2, 6, '09:00', '20:30');


-- ------------------------------------------------------------
-- CLIENTES
-- Datos mínimos del cliente que reserva
-- ------------------------------------------------------------
CREATE TABLE clientes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(100) NOT NULL,
  telefono    VARCHAR(30)  NOT NULL,
  email       VARCHAR(150) NULL,
  creado_en   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_telefono (telefono)
);


-- ------------------------------------------------------------
-- TURNOS
-- Un turno = cliente + barbero + local + fecha/hora
-- estado: pendiente | confirmado | cancelado | completado
-- ------------------------------------------------------------
CREATE TABLE turnos (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cliente_id    INT UNSIGNED NOT NULL,
  barbero_id    INT UNSIGNED NOT NULL,
  local_id      INT UNSIGNED NOT NULL,
  fecha         DATE         NOT NULL,
  hora_inicio   TIME         NOT NULL,
  hora_fin      TIME         NOT NULL,
  estado        ENUM('pendiente','confirmado','cancelado','completado')
                NOT NULL DEFAULT 'pendiente',
  notas         TEXT         NULL,
  creado_en     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (cliente_id) REFERENCES clientes(id),
  FOREIGN KEY (barbero_id) REFERENCES barberos(id),
  FOREIGN KEY (local_id)   REFERENCES locales(id),

  -- Evita que el mismo barbero tenga dos turnos superpuestos
  UNIQUE KEY uq_barbero_turno (barbero_id, fecha, hora_inicio)
);

-- Índices útiles para las consultas más frecuentes
CREATE INDEX idx_turnos_fecha       ON turnos (fecha);
CREATE INDEX idx_turnos_barbero     ON turnos (barbero_id, fecha);
CREATE INDEX idx_turnos_local_fecha ON turnos (local_id, fecha);
CREATE INDEX idx_turnos_estado      ON turnos (estado);
