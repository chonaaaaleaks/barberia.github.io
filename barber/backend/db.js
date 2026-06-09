const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               process.env.DB_PORT     || 3306,
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'josephs_hairstudio',
  waitForConnections: true,
  connectionLimit:    10,
  timezone:           '-03:00', // Argentina (ART)
});

module.exports = pool;
