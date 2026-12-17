
const path = require('path');
require('dotenv').config({
  path: path.join(__dirname, '.env'),
});

const mysql = require('mysql2');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  allowPublicKeyRetrieval: true,
});

pool.getConnection((err, connection) => {
  if (err) {
    console.error('Gagal konek ke database:', err.message);
    return;
  }

  console.log('Berhasil konek ke database MySQL!');
  connection.release();
});

module.exports = pool;
