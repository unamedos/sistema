import mysql from 'mysql2/promise';

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || '',
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 10000
};

let pool;
try {
  pool = mysql.createPool(config);
} catch (err) {
  // Log early failure (e.g., invalid config)
  console.error('Failed to create MySQL pool with config', { host: config.host, port: config.port, user: config.user });
  console.error(err);
  throw err;
}

export default pool;